// Cliente de la API de WhatsApp de YCloud. SOLO servidor.
// Docs: https://docs.ycloud.com/reference/whatsapp-messaging-examples
import type { WhatsAppTemplate } from './types'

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
  template: { name: string; language: string; values: string[] },
): Promise<SendResult> {
  const { from } = ycloudConfig()
  const components = template.values.length
    ? [{ type: 'body', parameters: template.values.map((text) => ({ type: 'text', text })) }]
    : undefined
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
  name: string
  language: string
  category: string
  status: string
  components?: { type: string; text?: string }[]
}

export async function listApprovedTemplates(): Promise<WhatsAppTemplate[]> {
  const res = await ycloudFetch<{ items?: RawTemplate[] }>('/whatsapp/templates?limit=100')
  return (res?.items ?? [])
    .filter((t) => t.status === 'APPROVED')
    .map((t) => {
      const body = t.components?.find((c) => c.type === 'BODY')?.text ?? ''
      const variableCount = new Set(body.match(/\{\{\d+\}\}/g) ?? []).size
      return { name: t.name, language: t.language, category: t.category, body, variableCount }
    })
}
