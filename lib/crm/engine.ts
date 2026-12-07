// Motor de envíos del CRM: campañas (secuencias tipo Instantly) y seguimientos automáticos.
// Lo dispara /api/cron/crm cada ~10 minutos. Cada corrida manda POCO (MAX_PER_RUN) para
// repartir los envíos en el día, igual que Instantly: ráfagas grandes queman el número.
import {
  claimContact,
  countCampaignSentSince,
  getActiveCampaigns,
  getDueContacts,
  getFollowupCandidates,
  getFollowupRules,
  hasOpenContacts,
  logMessage,
  updateCampaign,
  updateCampaignContact,
} from './repository'
import { addDays, isWithinWindow, renderPreview, renderVariables, startOfDayInZone } from './schedule'
import { supabaseJson, q } from '@/lib/supabase/rest'
import type { Campaign, CampaignStep } from './types'
import { sendTemplate } from './ycloud'

const MAX_PER_RUN = 15
const LOCK_MINUTES = 15

export type RunReport = { campaign: string; sent: number; failed: number; skipped?: string }[]

export async function runCampaigns(now = new Date()): Promise<RunReport> {
  const report: RunReport = []
  for (const campaign of await getActiveCampaigns()) {
    report.push(await runCampaign(campaign, now))
  }
  return report
}

async function runCampaign(campaign: Campaign, now: Date) {
  const result = { campaign: campaign.name, sent: 0, failed: 0 } as RunReport[number]
  if (!isWithinWindow(now, campaign)) return { ...result, skipped: 'fuera de horario' }

  const sentToday = await countCampaignSentSince(campaign.id, startOfDayInZone(now, campaign.timezone))
  const budget = Math.min(MAX_PER_RUN, campaign.daily_limit - sentToday)
  if (budget <= 0) return { ...result, skipped: 'límite diario alcanzado' }

  const steps = await supabaseJson<CampaignStep[]>(
    `campaign_steps?select=*&campaign_id=eq.${q(campaign.id)}&order=position.asc`,
  )
  if (!steps.length) return { ...result, skipped: 'sin pasos' }

  for (const contact of await getDueContacts(campaign.id, now, budget)) {
    const step = steps[contact.current_step]
    if (!step) {
      await updateCampaignContact(contact.id, { status: 'completado', next_send_at: null })
      continue
    }
    if (!contact.lead || contact.lead.opted_out) {
      await updateCampaignContact(contact.id, { status: 'baja', next_send_at: null })
      continue
    }
    if (!(await claimContact(contact, new Date(now.getTime() + LOCK_MINUTES * 60_000)))) continue

    const values = renderVariables(step.variables, contact.lead)
    const body = renderPreview(step.preview ?? `[Plantilla ${step.template_name}]`, values)
    try {
      const { wamid } = await sendTemplate(contact.lead.phone_number, {
        name: step.template_name,
        language: step.template_language,
        values,
        headerImage: step.header_image_url,
      })
      await logMessage({
        phone: contact.lead.phone_number,
        direction: 'out',
        sender: 'campana',
        body,
        wamid,
        messageType: 'template',
        campaignId: campaign.id,
      })
      const next = steps[contact.current_step + 1]
      await updateCampaignContact(contact.id, {
        current_step: contact.current_step + 1,
        last_sent_at: now.toISOString(),
        status: next ? 'en_curso' : 'completado',
        next_send_at: next ? addDays(now, next.wait_days).toISOString() : null,
        error: null,
      })
      result.sent++
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e)
      await logMessage({
        phone: contact.lead.phone_number,
        direction: 'out',
        sender: 'campana',
        body,
        messageType: 'template',
        status: 'fallido',
        error,
        campaignId: campaign.id,
      })
      await updateCampaignContact(contact.id, { status: 'fallido', next_send_at: null, error })
      result.failed++
    }
  }

  if (!(await hasOpenContacts(campaign.id))) {
    await updateCampaign(campaign.id, { status: 'finalizada' })
  }
  return result
}

export async function runFollowups(now = new Date()): Promise<RunReport> {
  const report: RunReport = []
  // De menor a mayor espera: si la de 24 hs le escribe, la de 72 hs ya no lo toma en esta corrida.
  for (const rule of (await getFollowupRules()).filter((r) => r.active)) {
    const result = { campaign: `Seguimiento: ${rule.name}`, sent: 0, failed: 0 } as RunReport[number]
    if (!isWithinWindow(now, rule)) {
      report.push({ ...result, skipped: 'fuera de horario' })
      continue
    }
    for (const lead of await getFollowupCandidates(rule.id, MAX_PER_RUN)) {
      const values = renderVariables(rule.variables, lead)
      const body = renderPreview(rule.preview ?? `[Plantilla ${rule.template_name}]`, values)
      try {
        const { wamid } = await sendTemplate(lead.phone_number, {
          name: rule.template_name,
          language: rule.template_language,
          values,
          headerImage: rule.header_image_url,
        })
        await logMessage({
          phone: lead.phone_number,
          direction: 'out',
          sender: 'seguimiento',
          body,
          wamid,
          messageType: 'template',
          followupRuleId: rule.id,
        })
        result.sent++
      } catch (e) {
        // Se registra con la regla: así no se reintenta en loop hasta que el cliente vuelva a escribir.
        await logMessage({
          phone: lead.phone_number,
          direction: 'out',
          sender: 'seguimiento',
          body,
          messageType: 'template',
          status: 'fallido',
          error: e instanceof Error ? e.message : String(e),
          followupRuleId: rule.id,
        })
        result.failed++
      }
    }
    report.push(result)
  }
  return report
}
