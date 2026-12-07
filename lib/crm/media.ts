// Imágenes de encabezado para plantillas de WhatsApp. Lógica pura (cliente y servidor).
// Reglas de Meta/YCloud: JPG o PNG, hasta 5 MB, URL pública que termine en .jpg/.jpeg/.png.

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png' }
export const IMAGE_ACCEPT = Object.keys(IMAGE_TYPES).join(',')

export function validateImageFile(file: { type: string; size: number }): string | null {
  if (!IMAGE_TYPES[file.type]) return 'La imagen tiene que ser JPG o PNG.'
  if (file.size <= 0) return 'El archivo está vacío.'
  if (file.size > MAX_IMAGE_BYTES) return 'La imagen no puede pesar más de 5 MB.'
  return null
}

export function imageExtension(type: string): string {
  return IMAGE_TYPES[type] ?? 'jpg'
}

export function isTemplateImageUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && /\.(jpe?g|png)$/i.test(url.pathname)
  } catch {
    return false
  }
}

type SendComponent =
  | { type: 'header'; parameters: { type: 'image'; image: { link: string } }[] }
  | { type: 'body'; parameters: { type: 'text'; text: string }[] }

// Componentes del mensaje de plantilla: la imagen se manda en CADA envío (Meta no la guarda).
export function buildSendComponents(values: string[], headerImage: string | null): SendComponent[] | undefined {
  const components: SendComponent[] = []
  if (headerImage) components.push({ type: 'header', parameters: [{ type: 'image', image: { link: headerImage } }] })
  if (values.length) components.push({ type: 'body', parameters: values.map((text) => ({ type: 'text', text })) })
  return components.length ? components : undefined
}
