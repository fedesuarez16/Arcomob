// Acceso a datos del CRM (chats, campañas, seguimientos, tareas). SOLO servidor.
import { q, supabaseFetch, supabaseJson, supabaseRpc } from '@/lib/supabase/rest'
import type {
  Campaign,
  CampaignContact,
  CampaignStats,
  CampaignStep,
  Conversation,
  FollowupRule,
  Message,
  MessageSender,
  Task,
} from './types'
import type { MetricMessage } from './metrics'

const MINIMAL = { Prefer: 'return=minimal' }
const REPRESENTATION = { Prefer: 'return=representation' }

// ─── Mensajes ──────────────────────────────────────────────────────────────────

export function logMessage(args: {
  phone: string
  direction: 'in' | 'out'
  sender: MessageSender
  body: string
  wamid?: string | null
  messageType?: string
  status?: 'enviado' | 'fallido'
  error?: string | null
  campaignId?: string | null
  followupRuleId?: string | null
}) {
  return supabaseRpc<string | null>('log_message', {
    p_phone: args.phone,
    p_direction: args.direction,
    p_sender: args.sender,
    p_body: args.body,
    p_wamid: args.wamid ?? null,
    p_message_type: args.messageType ?? 'text',
    p_status: args.status ?? null,
    p_error: args.error ?? null,
    p_campaign_id: args.campaignId ?? null,
    p_followup_rule_id: args.followupRuleId ?? null,
  })
}

// Apaga el bot de n8n para este número: el agente consulta `conversation_flags` antes de
// responder y, si hay fila, no contesta. Se usa cuando interviene un humano.
export async function pauseBot(phone: string) {
  await supabaseFetch('conversation_flags?on_conflict=phone_number', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ phone_number: phone, reason: 'humano', source: 'crm' }),
  })
}

export function getConversations(): Promise<Conversation[]> {
  return supabaseJson<Conversation[]>('crm_conversations?select=*&order=last_at.desc&limit=300')
}

export function getMessages(leadId: string): Promise<Message[]> {
  return supabaseJson<Message[]>(`messages?select=*&lead_id=eq.${q(leadId)}&order=created_at.asc&limit=1000`)
}

// Para el dashboard: solo las columnas que usan las métricas, paginado (PostgREST corta en 1000 filas).
export async function getMessagesForMetrics(range: { from: Date | null; to: Date }): Promise<MetricMessage[]> {
  const from = range.from ? `&created_at=gte.${q(range.from.toISOString())}` : ''
  const base = `messages?select=lead_id,direction,sender,status,created_at&phone_number=not.like.test-*${from}&created_at=lt.${q(range.to.toISOString())}&order=created_at.asc,id.asc`
  const rows: MetricMessage[] = []
  for (let offset = 0; offset < 50000; offset += 1000) {
    const page = await supabaseJson<MetricMessage[]>(`${base}&limit=1000&offset=${offset}`)
    rows.push(...page)
    if (page.length < 1000) break
  }
  return rows
}

export async function countCampaignSentSince(campaignId: string, since: Date): Promise<number> {
  const res = await supabaseFetch(
    `messages?select=id&campaign_id=eq.${q(campaignId)}&created_at=gte.${q(since.toISOString())}&limit=1`,
    { headers: { Prefer: 'count=exact' } },
  )
  return Number(res.headers.get('content-range')?.split('/')[1] ?? 0)
}

// ─── Campañas ──────────────────────────────────────────────────────────────────

export async function getCampaignsWithStats(): Promise<(Campaign & { stats: CampaignStats | null })[]> {
  const [campaigns, stats] = await Promise.all([
    supabaseJson<Campaign[]>('campaigns?select=*&order=created_at.desc'),
    supabaseJson<CampaignStats[]>('campaign_stats?select=*'),
  ])
  const byId = new Map(stats.map((s) => [s.campaign_id, s]))
  return campaigns.map((c) => ({ ...c, stats: byId.get(c.id) ?? null }))
}

export async function getCampaign(id: string) {
  const [campaigns, steps, contacts, stats] = await Promise.all([
    supabaseJson<Campaign[]>(`campaigns?select=*&id=eq.${q(id)}&limit=1`),
    supabaseJson<CampaignStep[]>(`campaign_steps?select=*&campaign_id=eq.${q(id)}&order=position.asc`),
    supabaseJson<CampaignContact[]>(
      `campaign_contacts?select=*,lead:leads(id,phone_number,customer_name,opted_out)&campaign_id=eq.${q(id)}&order=created_at.desc&limit=1000`,
    ),
    supabaseJson<CampaignStats[]>(`campaign_stats?select=*&campaign_id=eq.${q(id)}`),
  ])
  if (!campaigns[0]) return null
  return { campaign: campaigns[0], steps, contacts, stats: stats[0] ?? null }
}

// Envíos de una campaña en un rango (para el gráfico por día). Paginado: PostgREST corta en 1000.
export async function getCampaignSends(campaignId: string, range: { from: Date | null; to: Date }) {
  const from = range.from ? `&created_at=gte.${q(range.from.toISOString())}` : ''
  const rows: { created_at: string; status: Message['status'] }[] = []
  for (let offset = 0; offset < 20000; offset += 1000) {
    const page = await supabaseJson<typeof rows>(
      `messages?select=created_at,status&campaign_id=eq.${q(campaignId)}&direction=eq.out${from}` +
        `&created_at=lt.${q(range.to.toISOString())}&order=created_at.asc&limit=1000&offset=${offset}`,
    )
    rows.push(...page)
    if (page.length < 1000) break
  }
  return rows
}

export function getActiveCampaigns(): Promise<Campaign[]> {
  return supabaseJson<Campaign[]>('campaigns?select=*&status=eq.activa')
}

export async function createCampaign(name: string): Promise<Campaign> {
  const rows = await supabaseJson<Campaign[]>('campaigns', {
    method: 'POST',
    headers: REPRESENTATION,
    body: JSON.stringify({ name }),
  })
  return rows[0]
}

export async function updateCampaign(id: string, patch: Partial<Omit<Campaign, 'id' | 'created_at'>>) {
  await supabaseFetch(`campaigns?id=eq.${q(id)}`, {
    method: 'PATCH',
    headers: MINIMAL,
    body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
  })
}

export async function deleteCampaign(id: string) {
  await supabaseFetch(`campaigns?id=eq.${q(id)}`, { method: 'DELETE', headers: MINIMAL })
}

// Reemplaza la secuencia completa. Solo se permite con la campaña sin enviar (lo valida la action).
export async function replaceSteps(campaignId: string, steps: Omit<CampaignStep, 'id' | 'campaign_id'>[]) {
  await supabaseFetch(`campaign_steps?campaign_id=eq.${q(campaignId)}`, { method: 'DELETE', headers: MINIMAL })
  if (!steps.length) return
  await supabaseFetch('campaign_steps', {
    method: 'POST',
    headers: MINIMAL,
    body: JSON.stringify(steps.map((s) => ({ ...s, campaign_id: campaignId }))),
  })
}

export function enrollLeads(
  campaignId: string,
  filter: { qualification: string | null; status: string | null; category: string | null },
) {
  return supabaseRpc<number>('enroll_leads', {
    p_campaign_id: campaignId,
    p_qualification: filter.qualification,
    p_status: filter.status,
    p_category: filter.category,
  })
}

// Inscribe leads elegidos a mano. Descarta los que pidieron la baja y los de prueba; ignora duplicados.
export async function enrollLeadIds(campaignId: string, leadIds: string[]): Promise<number> {
  if (!leadIds.length) return 0
  const valid = await supabaseJson<{ id: string }[]>(
    `leads?select=id&id=in.(${leadIds.map(q).join(',')})&opted_out=eq.false&phone_number=not.like.test-*`,
  )
  if (!valid.length) return 0
  const inserted = await supabaseJson<unknown[]>('campaign_contacts?on_conflict=campaign_id,lead_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify(valid.map((l) => ({ campaign_id: campaignId, lead_id: l.id }))),
  })
  return inserted.length
}

export async function removeCampaignContact(campaignId: string, contactId: string) {
  await supabaseFetch(`campaign_contacts?id=eq.${q(contactId)}&campaign_id=eq.${q(campaignId)}`, {
    method: 'DELETE',
    headers: MINIMAL,
  })
}

export function getDueContacts(campaignId: string, now: Date, limit: number): Promise<CampaignContact[]> {
  return supabaseJson<CampaignContact[]>(
    `campaign_contacts?select=*,lead:leads(id,phone_number,customer_name,opted_out)` +
      `&campaign_id=eq.${q(campaignId)}&status=in.(pendiente,en_curso)` +
      `&next_send_at=lte.${q(now.toISOString())}&order=next_send_at.asc&limit=${limit}`,
  )
}

// Bloqueo optimista: solo uno de dos procesos simultáneos "toma" el contacto.
export async function claimContact(contact: CampaignContact, lockUntil: Date): Promise<boolean> {
  const rows = await supabaseJson<unknown[]>(
    `campaign_contacts?id=eq.${q(contact.id)}&current_step=eq.${contact.current_step}` +
      `&status=in.(pendiente,en_curso)&next_send_at=lte.${q(new Date().toISOString())}`,
    { method: 'PATCH', headers: REPRESENTATION, body: JSON.stringify({ next_send_at: lockUntil.toISOString() }) },
  )
  return rows.length > 0
}

export async function updateCampaignContact(id: string, patch: Partial<CampaignContact>) {
  await supabaseFetch(`campaign_contacts?id=eq.${q(id)}`, {
    method: 'PATCH',
    headers: MINIMAL,
    body: JSON.stringify(patch),
  })
}

export async function hasOpenContacts(campaignId: string): Promise<boolean> {
  const rows = await supabaseJson<unknown[]>(
    `campaign_contacts?select=id&campaign_id=eq.${q(campaignId)}&status=in.(pendiente,en_curso)&limit=1`,
  )
  return rows.length > 0
}

// ─── Seguimientos automáticos ──────────────────────────────────────────────────

export function getFollowupRules(): Promise<FollowupRule[]> {
  return supabaseJson<FollowupRule[]>('followup_rules?select=*&order=inactivity_hours.asc')
}

export async function getFollowupSentCounts(): Promise<Record<string, number>> {
  const rows = await supabaseJson<{ followup_rule_id: string }[]>(
    'messages?select=followup_rule_id&followup_rule_id=not.is.null&status=eq.enviado&limit=10000',
  )
  return rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.followup_rule_id] = (acc[r.followup_rule_id] ?? 0) + 1
    return acc
  }, {})
}

export async function upsertFollowupRule(rule: Partial<FollowupRule> & { id?: string }) {
  const { id, ...data } = rule
  if (id) {
    await supabaseFetch(`followup_rules?id=eq.${q(id)}`, {
      method: 'PATCH',
      headers: MINIMAL,
      body: JSON.stringify({ ...data, updated_at: new Date().toISOString() }),
    })
  } else {
    await supabaseFetch('followup_rules', { method: 'POST', headers: MINIMAL, body: JSON.stringify(data) })
  }
}

export async function deleteFollowupRule(id: string) {
  await supabaseFetch(`followup_rules?id=eq.${q(id)}`, { method: 'DELETE', headers: MINIMAL })
}

export function getFollowupCandidates(ruleId: string, limit: number) {
  return supabaseRpc<{ lead_id: string; phone_number: string; customer_name: string | null }[]>(
    'followup_candidates',
    { p_rule_id: ruleId, p_limit: limit },
  )
}

// ─── Tareas ────────────────────────────────────────────────────────────────────

export function getTasks(): Promise<Task[]> {
  return supabaseJson<Task[]>(
    'tasks?select=*,lead:leads(id,phone_number,customer_name)&order=done_at.desc.nullsfirst,due_at.asc&limit=500',
  )
}

export async function createTask(task: { lead_id: string | null; title: string; notes: string | null; due_at: string }) {
  await supabaseFetch('tasks', { method: 'POST', headers: MINIMAL, body: JSON.stringify(task) })
}

export async function setTaskDone(id: string, done: boolean) {
  await supabaseFetch(`tasks?id=eq.${q(id)}`, {
    method: 'PATCH',
    headers: MINIMAL,
    body: JSON.stringify({ done_at: done ? new Date().toISOString() : null }),
  })
}

export async function deleteTask(id: string) {
  await supabaseFetch(`tasks?id=eq.${q(id)}`, { method: 'DELETE', headers: MINIMAL })
}

export function searchLeadsForPicker(term: string) {
  const like = q(`*${term.replace(/[*,()]/g, '')}*`)
  return supabaseJson<{ id: string; phone_number: string; customer_name: string | null }[]>(
    `leads?select=id,phone_number,customer_name&phone_number=not.like.test-*` +
      `&or=(customer_name.ilike.${like},phone_number.ilike.${like})&order=last_message_at.desc.nullslast&limit=10`,
  )
}
