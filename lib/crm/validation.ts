// Validaciones de entrada para las server actions del CRM. Los server actions son endpoints
// públicos (POST): NUNCA confiar en lo que manda el cliente aunque venga de nuestro form.
import { UserError } from './action-result'
import { isTemplateImageUrl } from './media'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TEMPLATE_NAME_RE = /^[a-z0-9_]{1,512}$/
const LANGUAGE_RE = /^[a-z]{2,3}(_[A-Z]{2})?$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/

export function assertUuid(value: unknown, what = 'ID'): string {
  if (typeof value !== 'string' || !UUID_RE.test(value)) throw new UserError(`${what} inválido.`)
  return value
}

export function cleanText(value: unknown, what: string, max = 4096): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) throw new UserError(`Falta ${what}.`)
  if (text.length > max) throw new UserError(`${what} es demasiado largo.`)
  return text
}

export function optionalText(value: unknown, max = 4096): string | null {
  const text = typeof value === 'string' ? value.trim() : ''
  return text ? text.slice(0, max) : null
}

export function intInRange(value: unknown, what: string, min: number, max: number): number {
  const n = Number(value)
  if (!Number.isInteger(n) || n < min || n > max) throw new UserError(`${what} debe estar entre ${min} y ${max}.`)
  return n
}

export function templateRef(name: unknown, language: unknown) {
  if (typeof name !== 'string' || !TEMPLATE_NAME_RE.test(name)) throw new UserError('Nombre de plantilla inválido.')
  if (typeof language !== 'string' || !LANGUAGE_RE.test(language)) throw new UserError('Idioma de plantilla inválido.')
  return { name, language }
}

export function variablesList(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 10) throw new UserError('Variables inválidas.')
  return value.map((v) => cleanText(v, 'el valor de una variable', 500))
}

export function timeOfDay(value: unknown, what: string): string {
  if (typeof value !== 'string' || !TIME_RE.test(value)) throw new UserError(`${what} inválido.`)
  return value
}

export function weekdays(value: unknown): number[] {
  if (!Array.isArray(value)) throw new UserError('Días inválidos.')
  const days = Array.from(new Set(value.map(Number))).sort()
  if (!days.length || days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    throw new UserError('Elegí al menos un día válido.')
  }
  return days
}

// Imagen de encabezado de la plantilla: null = la plantilla no lleva imagen.
export function optionalImageUrl(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  const url = typeof value === 'string' ? value.trim() : ''
  if (!url || url.length > 2048 || !isTemplateImageUrl(url)) throw new UserError('La imagen del encabezado no es válida.')
  return url
}
