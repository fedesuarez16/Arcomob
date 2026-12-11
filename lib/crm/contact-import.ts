// Importar contactos pegando texto, una línea por contacto: "Nombre – teléfono – nota".
// Lógica pura (cliente y servidor). El teléfono se normaliza a E.164 como lo guarda el bot (+549…).

export type ImportedContact = { phone: string; name: string | null; note: string | null }

export function normalizePhone(raw: string): string | null {
  const hasPlus = raw.trim().startsWith('+')
  let digits = raw.replace(/\D/g, '')
  if (!hasPlus) {
    if (digits.startsWith('0')) digits = digits.replace(/^0+/, '')
    // Celular argentino sin código de país (11 4494 4104): se completa con 549.
    if (digits.length === 10) digits = `549${digits}`
  }
  if (digits.length < 11 || digits.length > 15) return null
  return `+${digits}`
}

const PHONE_CANDIDATE = /\+?\d[\d\s().-]{6,}\d/g
const EDGE_SEPARATORS = /^[\s–—\-|,;:·]+|[\s–—\-|,;:·]+$/g

const clean = (text: string) => {
  const value = text.replace(EDGE_SEPARATORS, '').trim()
  return value || null
}

export function parseContactLines(text: string): { contacts: ImportedContact[]; invalid: string[] } {
  const contacts: ImportedContact[] = []
  const invalid: string[] = []
  const seen = new Set<string>()

  for (const line of text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const match = Array.from(line.matchAll(PHONE_CANDIDATE)).find((m) => normalizePhone(m[0]))
    if (!match || match.index === undefined) {
      invalid.push(line)
      continue
    }
    const phone = normalizePhone(match[0]) as string
    if (seen.has(phone)) continue
    seen.add(phone)
    contacts.push({
      phone,
      name: clean(line.slice(0, match.index)),
      note: clean(line.slice(match.index + match[0].length)),
    })
  }
  return { contacts, invalid }
}
