// Lógica pura de programación de envíos. Sin I/O: se testea sola (schedule.test.ts).

export type SendWindow = {
  send_days: number[] // 0 = domingo … 6 = sábado
  window_start: string // 'HH:MM' o 'HH:MM:SS' (time de Postgres)
  window_end: string
  timezone: string
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
const DAY_MS = 24 * 60 * 60 * 1000

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return {
    weekday: WEEKDAYS[get('weekday')],
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    second: Number(get('second')),
  }
}

function toMinutes(time: string) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + (m || 0)
}

export function isWithinWindow(now: Date, window: SendWindow): boolean {
  const local = zonedParts(now, window.timezone)
  if (!window.send_days.includes(local.weekday)) return false
  const minutes = local.hour * 60 + local.minute
  return minutes >= toMinutes(window.window_start) && minutes < toMinutes(window.window_end)
}

// Medianoche del día local en `timeZone`, como instante UTC. Sirve para contar "enviados hoy".
export function startOfDayInZone(now: Date, timeZone: string): Date {
  const p = zonedParts(now, timeZone)
  const localAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  const offsetMs = localAsUtc - Math.floor(now.getTime() / 1000) * 1000
  return new Date(Date.UTC(p.year, p.month - 1, p.day) - offsetMs)
}

// Regla de Meta: texto libre solo dentro de las 24 hs del último mensaje del cliente.
export function canSendFreeText(lastInboundAt: string | null, now: Date): boolean {
  if (!lastInboundAt) return false
  return now.getTime() - new Date(lastInboundAt).getTime() < DAY_MS
}

const NAME_FALLBACK = 'cliente'

export function renderVariables(variables: string[], lead: { customer_name: string | null }): string[] {
  const firstName = lead.customer_name?.trim().split(/\s+/)[0] || NAME_FALLBACK
  return variables.map((v) => v.replaceAll('{nombre}', firstName))
}

export function renderPreview(text: string, values: string[]): string {
  return text.replace(/\{\{(\d+)\}\}/g, (match, n: string) => values[Number(n) - 1] ?? match)
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS)
}
