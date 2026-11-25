// Cálculo de métricas del dashboard del CRM. Lógica pura (sin red): ver metrics.test.ts.
import type { Lead, LeadCategory, LeadStatus, LeadTemperature } from '@/lib/leads/types'
import type { Message, MessageSender, Task } from './types'

export type MetricLead = Pick<
  Lead,
  'id' | 'qualification' | 'category' | 'status' | 'temperature' | 'opted_out' | 'created_at' | 'last_inbound_at' | 'last_outbound_at'
>
export type MetricMessage = Pick<Message, 'lead_id' | 'direction' | 'sender' | 'status' | 'created_at'>
export type MetricTask = Pick<Task, 'due_at' | 'done_at'>

const ART_OFFSET_MS = 3 * 60 * 60 * 1000 // Argentina: UTC-3 fijo
const ratio = (part: number, total: number) => (total ? part / total : null)
const time = (iso: string) => new Date(iso).getTime()

export function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

// ─── Leads ─────────────────────────────────────────────────────────────────────

// Nos escribió después de nuestro último mensaje (y no pidió la baja). Misma regla en tabla y dashboard.
export function isAwaitingReply(l: Pick<MetricLead, 'opted_out' | 'last_inbound_at' | 'last_outbound_at'>): boolean {
  if (l.opted_out || !l.last_inbound_at) return false
  return !l.last_outbound_at || time(l.last_outbound_at) < time(l.last_inbound_at)
}

export function leadMetrics(leads: MetricLead[], previousInbound: number | null) {
  const inbound = leads.filter((l) => l.qualification !== 'importado')
  const pedidos = inbound.filter((l) => l.qualification === 'pedido_nuevo').length
  const won = leads.filter((l) => l.status === 'ganado').length
  const lost = leads.filter((l) => l.status === 'perdido').length

  const byTemperature: Record<LeadTemperature, number> = { frio: 0, tibio: 0, caliente: 0 }
  const byCategory: Record<LeadCategory | 'sin', number> = { revestimiento: 0, moldura: 0, ambos: 0, sin: 0 }
  for (const l of leads) {
    byTemperature[l.temperature ?? 'frio'] += 1 // ?? por si la migración todavía no corrió
    byCategory[l.category ?? 'sin'] += 1
  }

  // Nos escribió y todavía no le contestamos (y no pidió la baja).
  const awaitingReply = leads.filter(isAwaitingReply).length

  return {
    total: leads.length,
    inbound: inbound.length,
    imported: leads.length - inbound.length,
    pedidos,
    pedidoRate: ratio(pedidos, inbound.length),
    won,
    lost,
    closeRate: ratio(won, won + lost),
    optedOut: leads.filter((l) => l.opted_out).length,
    awaitingReply,
    inboundDelta: previousInbound ? (inbound.length - previousInbound) / previousInbound : null,
    byTemperature,
    byCategory,
  }
}

// Embudo según el estado ACTUAL: un lead "presupuestado" ya pasó por nuevo y contactado.
// Los perdidos se excluyen porque no sabemos en qué etapa se cayeron.
const FUNNEL_STAGES = ['nuevo', 'contactado', 'presupuestado', 'ganado'] as const satisfies readonly LeadStatus[]

export function funnel(leads: Pick<MetricLead, 'status'>[]) {
  const rank = (s: LeadStatus) => FUNNEL_STAGES.indexOf(s as (typeof FUNNEL_STAGES)[number])
  return FUNNEL_STAGES.map((stage, i) => ({
    stage,
    value: leads.filter((l) => l.status !== 'perdido' && rank(l.status) >= i).length,
  }))
}

// ─── Mensajes ──────────────────────────────────────────────────────────────────

const REPLY_SENDERS: MessageSender[] = ['bot', 'humano']

// Un "turno" arranca con el primer mensaje del cliente y termina con nuestra primera respuesta
// real (bot o humano, no fallida). Campañas y seguimientos no cuentan: no responden, empujan.
export function responseTimes(messages: MetricMessage[]) {
  const byLead = new Map<string, MetricMessage[]>()
  for (const m of messages) {
    if (!m.lead_id) continue
    const list = byLead.get(m.lead_id) ?? []
    list.push(m)
    byLead.set(m.lead_id, list)
  }

  const minutes: number[] = []
  let unanswered = 0
  for (const list of Array.from(byLead.values())) {
    list.sort((a, b) => time(a.created_at) - time(b.created_at))
    let turnStart: number | null = null
    for (const m of list) {
      if (m.direction === 'in') {
        turnStart ??= time(m.created_at)
      } else if (turnStart !== null && REPLY_SENDERS.includes(m.sender) && m.status !== 'fallido') {
        minutes.push((time(m.created_at) - turnStart) / 60000)
        turnStart = null
      }
    }
    if (turnStart !== null) unanswered += 1
  }

  return {
    answered: minutes.length,
    unanswered,
    medianMinutes: median(minutes),
    within5m: minutes.filter((m) => m <= 5).length,
    within1h: minutes.filter((m) => m <= 60).length,
  }
}

export function messageMetrics(messages: MetricMessage[]) {
  const out = messages.filter((m) => m.direction === 'out')
  const failed = out.filter((m) => m.status === 'fallido').length
  const bySender: Record<Exclude<MessageSender, 'cliente'>, number> = { bot: 0, humano: 0, campana: 0, seguimiento: 0 }
  for (const m of out) if (m.sender !== 'cliente') bySender[m.sender] += 1
  const talking = new Set(messages.filter((m) => m.direction === 'in' && m.lead_id).map((m) => m.lead_id))

  return {
    inbound: messages.length - out.length,
    outbound: out.length,
    failed,
    failRate: ratio(failed, out.length),
    bySender,
    activeConversations: talking.size,
  }
}

function artDate(iso: string) {
  return new Date(time(iso) - ART_OFFSET_MS) // leer con getUTC* = hora argentina
}

// Cuándo escriben los clientes (solo entrantes).
export function activityByHour(messages: MetricMessage[]): number[] {
  const hours = Array<number>(24).fill(0)
  for (const m of messages) if (m.direction === 'in') hours[artDate(m.created_at).getUTCHours()] += 1
  return hours
}

export function activityByWeekday(messages: MetricMessage[]): number[] {
  const days = Array<number>(7).fill(0) // 0 = domingo
  for (const m of messages) if (m.direction === 'in') days[artDate(m.created_at).getUTCDay()] += 1
  return days
}

// ─── Tareas ────────────────────────────────────────────────────────────────────

export function taskMetrics(tasks: MetricTask[], now = new Date()) {
  const pending = tasks.filter((t) => !t.done_at)
  return {
    pending: pending.length,
    overdue: pending.filter((t) => time(t.due_at) < now.getTime()).length,
    done: tasks.length - pending.length,
  }
}
