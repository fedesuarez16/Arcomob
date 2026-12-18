// Cliente de la API de WhatsApp de YCloud. SOLO servidor.
// Docs: https://docs.ycloud.com/reference/whatsapp-messaging-examples
import { buildSendComponents } from './media'
import { buildCreatePayload, type TemplateDraft } from './template-draft'
import type { ManagedTemplate, WhatsAppTemplate } from './types'

const API = 'https://api.ycloud.com/v2'

function ycloudConfig() {
  const apiKey = process.env.YCLOUD_API_KEY
  const from = process.env.YCLOUD_FROM_NUMBER
  if (!apiKey || !from) {
    throw new Error('Faltan las variables YCLOUD_API_KEY o YCLOUD_FROM_NUMBER.')
  }
  return { apiKey, from }
}

async function ycloudFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { apiKey } = ycloudConfig()
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'X-API-Key': apiKey, 'Content-Type': 'application/json', ...init.headers },
    cache: 'no-store',
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`YCloud respondió ${res.status}: ${text}`)
  return (text ? JSON.parse(text) : null) as T
}

type SendResult = { wamid: string | null }
type SendResponse = { id?: string; wamid?: string }

export async function sendText(to: string, body: string): Promise<SendResult> {
  const { from } = ycloudConfig()
  const res = await ycloudFetch<SendResponse>('/whatsapp/messages/sendDirectly', {
    method: 'POST',
    body: JSON.stringify({ from, to, type: 'text', text: { body, preview_url: true } }),
  })
  return { wamid: res?.wamid ?? null }
}

export async function sendTemplate(
  to: string,
  template: { name: string; language: string; values: string[]; headerImage?: string | null },
): Promise<SendResult> {
  const { from } = ycloudConfig()
  const components = buildSendComponents(template.values, template.headerImage ?? null)
  const res = await ycloudFetch<SendResponse>('/whatsapp/messages/sendDirectly', {
    method: 'POST',
    body: JSON.stringify({
      from,
      to,
      type: 'template',
      template: { name: template.name, language: { code: template.language }, components },
    }),
  })
  return { wamid: res?.wamid ?? null }
}

type RawTemplate = {
  wabaId?: string
  name: string
  language: string
  category: string
  status: string
  reason?: string
  qualityRating?: string
  updateTime?: string
  createTime?: string
  components?: {
    type: string
    text?: string
    format?: string
    example?: { header_url?: string[] }
    buttons?: { type: string; text?: string; url?: string }[]
  }[]
}

async function fetchAllTemplates(): Promise<RawTemplate[]> {
  const items: RawTemplate[] = []
  for (let page = 1; page <= 10; page++) {
    const res = await ycloudFetch<{ items?: RawTemplate[] }>(`/whatsapp/templates?limit=100&page=${page}`)
    const batch = res?.items ?? []
    items.push(...batch)
    if (batch.length < 100) break
  }
  return items
}

function toTemplate(t: RawTemplate): WhatsAppTemplate {
  const body = t.components?.find((c) => c.type === 'BODY')?.text ?? ''
  const variableCount = new Set(body.match(/\{\{\d+\}\}/g) ?? []).size
  const header = t.components?.find((c) => c.type === 'HEADER')
  const hasImageHeader = header?.format === 'IMAGE'
  return {
    name: t.name,
    language: t.language,
    category: t.category,
    body,
    variableCount,
    hasImageHeader,
    // La URL de ejemplo con la que se creó: sirve como imagen por defecto al usarla.
    headerImageExample: hasImageHeader ? (header?.example?.header_url?.[0] ?? null) : null,
  }
}

export async function listApprovedTemplates(): Promise<WhatsAppTemplate[]> {
  return (await fetchAllTemplates()).filter((t) => t.status === 'APPROVED').map(toTemplate)
}

// Todas las plantillas con su estado de revisión, para la pantalla "Plantillas".
export async function listTemplatesWithStatus(): Promise<ManagedTemplate[]> {
  return (await fetchAllTemplates())
    .filter((t) => t.status !== 'DELETED')
    .map((t) => ({
      ...toTemplate(t),
      status: t.status,
      reason: t.reason && t.reason !== 'NONE' ? t.reason : null,
      header: t.components?.find((c) => c.type === 'HEADER' && c.format === 'TEXT')?.text ?? null,
      footer: t.components?.find((c) => c.type === 'FOOTER')?.text ?? null,
      buttons: (t.components?.find((c) => c.type === 'BUTTONS')?.buttons ?? []).map((b) => b.text ?? '').filter(Boolean),
      updatedAt: t.updateTime ?? t.createTime ?? null,
    }))
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
}

// La cuenta de WhatsApp Business (WABA) a la que se suben las plantillas.
// YCLOUD_WABA_ID si está; si no, se toma de las plantillas existentes.
async function resolveWabaId(): Promise<string> {
  if (process.env.YCLOUD_WABA_ID) return process.env.YCLOUD_WABA_ID
  const any = (await fetchAllTemplates()).find((t) => t.wabaId)
  if (!any?.wabaId) throw new Error('Falta la variable YCLOUD_WABA_ID (ID de la cuenta de WhatsApp Business).')
  return any.wabaId
}

// Crea la plantilla y la manda a revisión de Meta. Devuelve el estado inicial (normalmente PENDING).
export async function createTemplate(draft: TemplateDraft): Promise<{ status: string; reason: string | null }> {
  const payload = buildCreatePayload(draft, await resolveWabaId())
  const res = await ycloudFetch<RawTemplate>('/whatsapp/templates', { method: 'POST', body: JSON.stringify(payload) })
  return { status: res?.status ?? 'PENDING', reason: res?.reason && res.reason !== 'NONE' ? res.reason : null }
}

export async function deleteTemplate(name: string, language: string): Promise<void> {
  const wabaId = await resolveWabaId()
  await ycloudFetch(`/whatsapp/templates/${encodeURIComponent(wabaId)}/${encodeURIComponent(name)}/${encodeURIComponent(language)}`, {
    method: 'DELETE',
  })
}
