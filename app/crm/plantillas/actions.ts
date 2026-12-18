'use server'

import { revalidatePath } from 'next/cache'
import { toResult, UserError } from '@/lib/crm/action-result'
import { TEMPLATE_CATEGORIES, validateDraft, type TemplateDraft } from '@/lib/crm/template-draft'
import { createTemplate, deleteTemplate } from '@/lib/crm/ycloud'

// YCloud/Meta devuelven el motivo del rechazo en el cuerpo del error: lo mostramos tal cual (sin datos sensibles).
function ycloudReason(e: unknown): string | null {
  const msg = e instanceof Error ? e.message : ''
  const json = msg.slice(msg.indexOf('{'))
  try {
    const parsed = JSON.parse(json) as { error?: { message?: string; whatsappApiError?: { error_user_msg?: string; message?: string } } }
    return parsed.error?.whatsappApiError?.error_user_msg ?? parsed.error?.whatsappApiError?.message ?? parsed.error?.message ?? null
  } catch {
    return null
  }
}

function sanitize(input: TemplateDraft): TemplateDraft {
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
  return {
    name: str(input?.name, 512),
    category: (TEMPLATE_CATEGORIES as readonly string[]).includes(input?.category) ? input.category : 'MARKETING',
    language: str(input?.language, 10),
    header: str(input?.header, 200),
    body: str(input?.body, 2000),
    footer: str(input?.footer, 200),
    headerImage: str(input?.headerImage, 2048),
    buttons: Array.isArray(input?.buttons)
      ? input.buttons.slice(0, 5).map((b) => ({ text: str(b?.text, 100), url: str(b?.url, 2048) }))
      : [],
    examples: Array.isArray(input?.examples) ? input.examples.slice(0, 20).map((e) => str(e, 200)) : [],
  }
}

export async function submitTemplate(input: TemplateDraft) {
  return toResult(async () => {
    const draft = sanitize(input)
    const errors = validateDraft(draft)
    if (errors.length) throw new UserError(errors[0])
    try {
      const result = await createTemplate(draft)
      revalidatePath('/crm/plantillas')
      return result
    } catch (e) {
      const reason = ycloudReason(e)
      if (reason) throw new UserError(`Meta/YCloud no la aceptó: ${reason}`)
      throw e
    }
  })
}

export async function deleteTemplateAction(name: string, language: string) {
  return toResult(async () => {
    if (!/^[a-z0-9_]{1,512}$/.test(name) || !/^[a-z]{2}(_[A-Z]{2})?$/.test(language)) throw new UserError('Plantilla inválida.')
    try {
      await deleteTemplate(name, language)
    } catch (e) {
      const reason = ycloudReason(e)
      if (reason) throw new UserError(`No se pudo borrar: ${reason}`)
      throw e
    }
    revalidatePath('/crm/plantillas')
    return null
  })
}
