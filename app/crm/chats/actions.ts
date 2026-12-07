'use server'

import { revalidatePath } from 'next/cache'
import { getLead } from '@/lib/leads/repository'
import { toResult, UserError } from '@/lib/crm/action-result'
import { logMessage, pauseBot } from '@/lib/crm/repository'
import { canSendFreeText, renderPreview } from '@/lib/crm/schedule'
import { assertUuid, cleanText, optionalImageUrl, optionalText, templateRef, variablesList } from '@/lib/crm/validation'
import { sendTemplate, sendText } from '@/lib/crm/ycloud'

// Protegidas por middleware.ts: los server actions hacen POST a /crm/...

async function sendAndLog(phone: string, body: string, messageType: string, send: () => Promise<{ wamid: string | null }>) {
  try {
    const { wamid } = await send()
    await logMessage({ phone, direction: 'out', sender: 'humano', body, wamid, messageType })
    // Intervino un humano: el bot no responde más en este chat. Si falla, el mensaje ya salió igual.
    await pauseBot(phone).catch((err) => console.error('No se pudo pausar el bot', err))
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    // Queda registrado como fallido en el chat, con el detalle de YCloud.
    await logMessage({ phone, direction: 'out', sender: 'humano', body, messageType, status: 'fallido', error }).catch(() => {})
    revalidatePath('/crm/chats')
    throw new UserError('WhatsApp rechazó el mensaje. Mirá el detalle en el chat.')
  }
  revalidatePath('/crm/chats')
  return null
}

async function requireLead(leadId: string) {
  const lead = await getLead(assertUuid(leadId, 'Lead'))
  if (!lead) throw new UserError('El lead no existe.')
  return lead
}

export async function sendManualText(leadId: string, text: string) {
  return toResult(async () => {
    const lead = await requireLead(leadId)
    if (!canSendFreeText(lead.last_inbound_at, new Date())) {
      throw new UserError('Pasaron más de 24 hs desde el último mensaje del cliente: usá una plantilla.')
    }
    const body = cleanText(text, 'el mensaje')
    return sendAndLog(lead.phone_number, body, 'text', () => sendText(lead.phone_number, body))
  })
}

export async function sendManualTemplate(
  leadId: string,
  template: { name: string; language: string; values: string[]; preview: string; headerImage: string | null },
) {
  return toResult(async () => {
    const lead = await requireLead(leadId)
    const ref = templateRef(template.name, template.language)
    const values = variablesList(template.values)
    const headerImage = optionalImageUrl(template.headerImage)
    const body = renderPreview(optionalText(template.preview) ?? `[Plantilla ${ref.name}]`, values)
    return sendAndLog(lead.phone_number, body, 'template', () => sendTemplate(lead.phone_number, { ...ref, values, headerImage }))
  })
}
