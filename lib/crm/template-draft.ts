// Borrador de plantilla de WhatsApp para mandar a aprobar a Meta vía YCloud.
// Lógica pura (validación + payload): se usa en el formulario (cliente) y en la server action.
// Reglas de Meta: nombre en minúsculas/números/_, variables {{1}}..{{n}} consecutivas con ejemplo,
// el cuerpo no puede empezar ni terminar con variable, encabezado y pie ≤ 60 caracteres.
// El encabezado es texto (`header`) o imagen (`headerImage`, URL pública ya subida), no las dos cosas.
// Botones: solo de link fijo (Meta los guarda en la plantilla; no se mandan en cada envío). Máx. 2, texto ≤ 25.
import { isTemplateImageUrl } from './media'

export const TEMPLATE_CATEGORIES = ['MARKETING', 'UTILITY'] as const
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]

export type TemplateDraft = {
  name: string
  category: TemplateCategory
  language: string
  header: string
  body: string
  footer: string
  headerImage: string
  buttons: TemplateButton[]
  examples: string[]
}

export type TemplateButton = { text: string; url: string }

export const MAX_BUTTONS = 2
export const MAX_BUTTON_TEXT = 25

function isStaticHttpsUrl(value: string): boolean {
  if (/\{\{\d+\}\}/.test(value) || value.length > 2000) return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

const NAME_RE = /^[a-z0-9_]{1,512}$/
const MAX_BODY = 1024
const MAX_SHORT = 60

export function toTemplateName(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 512)
}

export function variableNumbers(text: string): number[] {
  const nums = Array.from(text.matchAll(/\{\{(\d+)\}\}/g), (m) => Number(m[1]))
  return Array.from(new Set(nums)).sort((a, b) => a - b)
}

export function validateDraft(d: TemplateDraft): string[] {
  const errors: string[] = []
  if (!NAME_RE.test(d.name)) errors.push('El nombre solo puede tener minúsculas, números y guiones bajos.')
  if (!(TEMPLATE_CATEGORIES as readonly string[]).includes(d.category)) errors.push('Elegí una categoría.')
  if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(d.language)) errors.push('Idioma inválido.')

  const body = d.body.trim()
  if (!body) {
    errors.push('Escribí el texto del mensaje.')
    return errors
  }
  if (body.length > MAX_BODY) errors.push(`El mensaje no puede superar los ${MAX_BODY} caracteres.`)

  const vars = variableNumbers(body)
  if (vars.some((n, i) => n !== i + 1)) errors.push('Las variables tienen que ser consecutivas: {{1}}, {{2}}, {{3}}…')
  if (/^\{\{\d+\}\}/.test(body) || /\{\{\d+\}\}[.!?…\s]*$/.test(body)) {
    errors.push('El mensaje no puede empezar ni terminar con una variable.')
  }
  if (vars.length && (d.examples.length < vars.length || d.examples.slice(0, vars.length).some((e) => !e.trim()))) {
    errors.push('Completá un ejemplo para cada variable.')
  }

  if (d.header.trim().length > MAX_SHORT) errors.push(`El encabezado no puede superar los ${MAX_SHORT} caracteres.`)
  if (/\{\{\d+\}\}/.test(d.header)) errors.push('El encabezado no puede tener variables.')
  if (d.headerImage.trim()) {
    if (d.header.trim()) errors.push('El encabezado es texto o imagen, no las dos cosas.')
    if (!isTemplateImageUrl(d.headerImage.trim())) errors.push('La imagen tiene que ser un JPG o PNG subido (URL https).')
  }

  if (d.buttons.length > MAX_BUTTONS) errors.push(`Podés poner hasta ${MAX_BUTTONS} botones.`)
  const texts = d.buttons.map((b) => b.text.trim())
  if (texts.some((t) => !t)) errors.push('Cada botón necesita un texto.')
  if (texts.some((t) => t.length > MAX_BUTTON_TEXT)) errors.push(`El texto de un botón no puede superar los ${MAX_BUTTON_TEXT} caracteres.`)
  if (new Set(texts.map((t) => t.toLowerCase())).size < texts.length) errors.push('Los botones no pueden tener el mismo texto.')
  if (d.buttons.some((b) => !isStaticHttpsUrl(b.url.trim()))) errors.push('El link de cada botón tiene que empezar con https://')
  if (d.footer.trim().length > MAX_SHORT) errors.push(`El pie no puede superar los ${MAX_SHORT} caracteres.`)
  if (/\{\{\d+\}\}/.test(d.footer)) errors.push('El pie no puede tener variables.')
  return errors
}

type Component =
  | { type: 'HEADER'; format: 'TEXT'; text: string }
  | { type: 'HEADER'; format: 'IMAGE'; example: { header_url: string[] } }
  | { type: 'BODY'; text: string; example?: { body_text: string[][] } }
  | { type: 'FOOTER'; text: string }
  | { type: 'BUTTONS'; buttons: { type: 'URL'; text: string; url: string }[] }

export function buildCreatePayload(d: TemplateDraft, wabaId: string) {
  const body = d.body.trim()
  const vars = variableNumbers(body)
  const components: Component[] = []
  if (d.headerImage.trim()) {
    components.push({ type: 'HEADER', format: 'IMAGE', example: { header_url: [d.headerImage.trim()] } })
  } else if (d.header.trim()) {
    components.push({ type: 'HEADER', format: 'TEXT', text: d.header.trim() })
  }
  components.push(
    vars.length
      ? { type: 'BODY', text: body, example: { body_text: [d.examples.slice(0, vars.length).map((e) => e.trim())] } }
      : { type: 'BODY', text: body },
  )
  if (d.footer.trim()) components.push({ type: 'FOOTER', text: d.footer.trim() })
  if (d.buttons.length) {
    components.push({
      type: 'BUTTONS',
      buttons: d.buttons.map((b) => ({ type: 'URL', text: b.text.trim(), url: b.url.trim() })),
    })
  }
  return { wabaId, name: d.name, language: d.language, category: d.category, components }
}
