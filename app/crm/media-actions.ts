'use server'

import { randomUUID } from 'node:crypto'
import { toResult, UserError } from '@/lib/crm/action-result'
import { imageExtension, validateImageFile } from '@/lib/crm/media'
import { uploadPublicFile } from '@/lib/supabase/storage'

// Protegida por middleware.ts (POST a /crm/...). Devuelve la URL pública para la plantilla.
export async function uploadHeaderImage(formData: FormData) {
  return toResult(async () => {
    const file = formData.get('file')
    if (!(file instanceof File)) throw new UserError('Elegí una imagen.')
    const problem = validateImageFile(file)
    if (problem) throw new UserError(problem)
    const path = `plantillas/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${imageExtension(file.type)}`
    return uploadPublicFile('crm-media', path, file, file.type)
  })
}
