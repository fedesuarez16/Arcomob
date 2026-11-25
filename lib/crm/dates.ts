// Rangos de fechas y agrupado por día/semana para los filtros y gráficos del CRM.
// Todo en días de Argentina (UTC-3 fijo, sin horario de verano). Lógica pura: ver dates.test.ts.

export const RANGE_PRESETS = [
  { id: 'hoy', label: 'Hoy', days: 1 },
  { id: '7d', label: '7 días', days: 7 },
  { id: '30d', label: '30 días', days: 30 },
  { id: '90d', label: '90 días', days: 90 },
  { id: 'todo', label: 'Todo', days: null },
] as const

export type PresetId = (typeof RANGE_PRESETS)[number]['id']

export type DateRange = {
  preset: PresetId | 'custom'
  desde: string | null // YYYY-MM-DD (inclusive), null = desde el principio
  hasta: string // YYYY-MM-DD (inclusive)
  from: Date | null // instante de inicio (medianoche ART)
  to: Date // instante de fin EXCLUSIVO (medianoche ART del día siguiente)
}

const DAY_MS = 24 * 60 * 60 * 1000
const KEY_RE = /^\d{4}-\d{2}-\d{2}$/
const DEFAULT_PRESET: PresetId = '30d'
const WEEKLY_AFTER_DAYS = 92

export function dayKeyAR(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
}

function isValidKey(key: unknown): key is string {
  if (typeof key !== 'string' || !KEY_RE.test(key)) return false
  const d = new Date(`${key}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === key
}

function addDaysKey(key: string, days: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

function startOfDayAR(key: string): Date {
  return new Date(`${key}T00:00:00-03:00`)
}

function mondayOf(key: string): string {
  const weekday = new Date(`${key}T00:00:00Z`).getUTCDay() // 0 = domingo
  return addDaysKey(key, -((weekday + 6) % 7))
}

function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / DAY_MS) + 1
}

export function resolveRange(params: { rango?: string; desde?: string; hasta?: string }, now = new Date()): DateRange {
  const today = dayKeyAR(now)

  if (isValidKey(params.desde) && isValidKey(params.hasta)) {
    const [desde, hasta] = params.desde <= params.hasta ? [params.desde, params.hasta] : [params.hasta, params.desde]
    return { preset: 'custom', desde, hasta, from: startOfDayAR(desde), to: startOfDayAR(addDaysKey(hasta, 1)) }
  }

  const preset = RANGE_PRESETS.find((p) => p.id === params.rango) ?? RANGE_PRESETS.find((p) => p.id === DEFAULT_PRESET)!
  const to = startOfDayAR(addDaysKey(today, 1))
  if (preset.days === null) return { preset: preset.id, desde: null, hasta: today, from: null, to }
  const desde = addDaysKey(today, -(preset.days - 1))
  return { preset: preset.id, desde, hasta: today, from: startOfDayAR(desde), to }
}

// Período anterior de igual duración, para comparar ("+12% vs. los 30 días previos").
export function previousRange(range: DateRange): { from: Date; to: Date } | null {
  if (!range.from) return null
  const span = range.to.getTime() - range.from.getTime()
  return { from: new Date(range.from.getTime() - span), to: range.from }
}

export type Bucket<S extends string> = {
  key: string // YYYY-MM-DD del día (o del lunes de la semana)
  label: string // etiqueta corta para el eje
  fullLabel: string // etiqueta larga para el tooltip
  granularity: 'dia' | 'semana'
  values: Record<S, number>
}

const shortFmt = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const longFmt = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

export function bucketize<S extends string>(
  points: { at: string; series: S }[],
  range: DateRange,
  seriesKeys: readonly S[],
): Bucket<S>[] {
  const pointKeys = points.map((p) => dayKeyAR(new Date(p.at)))
  const firstKey = range.desde ?? pointKeys.reduce((min, k) => (k < min ? k : min), range.hasta)
  const weekly = daysBetween(firstKey, range.hasta) > WEEKLY_AFTER_DAYS
  const bucketOf = (key: string) => (weekly ? mondayOf(key) : key)

  const empty = () => Object.fromEntries(seriesKeys.map((s) => [s, 0])) as Record<S, number>
  const buckets = new Map<string, Bucket<S>>()
  for (let key = bucketOf(firstKey); key <= range.hasta; key = addDaysKey(key, weekly ? 7 : 1)) {
    const date = new Date(`${key}T00:00:00Z`)
    buckets.set(key, {
      key,
      label: shortFmt.format(date),
      fullLabel: weekly ? `Semana del ${shortFmt.format(date)}` : longFmt.format(date),
      granularity: weekly ? 'semana' : 'dia',
      values: empty(),
    })
  }

  points.forEach((p, i) => {
    const bucket = buckets.get(bucketOf(pointKeys[i]))
    if (bucket) bucket.values[p.series] += 1
  })
  return Array.from(buckets.values())
}

// "hace 3 h", "ayer", "hace 5 días": para escanear actividad rápido (la fecha exacta va en el title).
export function timeAgo(iso: string | null, now = new Date()): string {
  if (!iso) return '—'
  const min = Math.floor((now.getTime() - new Date(iso).getTime()) / 60000)
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const hours = Math.floor(min / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'ayer'
  if (days < 30) return `hace ${days} días`
  const months = Math.floor(days / 30)
  if (months < 12) return `hace ${months} ${months === 1 ? 'mes' : 'meses'}`
  const years = Math.floor(days / 365)
  return `hace ${years} ${years === 1 ? 'año' : 'años'}`
}
