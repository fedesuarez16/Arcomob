import { describe, expect, it } from 'vitest'
import { normalizePhone, parseContactLines } from './contact-import'

describe('normalizePhone', () => {
  it('deja los internacionales con +', () => {
    expect(normalizePhone('+5491144944104')).toBe('+5491144944104')
    expect(normalizePhone('+54 9 11 4494-4104')).toBe('+5491144944104')
    expect(normalizePhone('5491144944104')).toBe('+5491144944104')
  })

  it('completa celulares argentinos de 10 dígitos con +549', () => {
    expect(normalizePhone('11 4494 4104')).toBe('+5491144944104')
    expect(normalizePhone('011 4494-4104')).toBe('+5491144944104')
  })

  it('rechaza números imposibles', () => {
    expect(normalizePhone('12345')).toBeNull()
    expect(normalizePhone('+12345678901234567')).toBeNull()
  })
})

describe('parseContactLines', () => {
  it('separa nombre, teléfono y nota', () => {
    const { contacts, invalid } = parseContactLines(
      'Sol – +5491144944104 – techo 5x3 m + 2 paredes – Presupuesto enviado – Seguimiento\n\nG - +5491171244289',
    )
    expect(invalid).toEqual([])
    expect(contacts).toEqual([
      { phone: '+5491144944104', name: 'Sol', note: 'techo 5x3 m + 2 paredes – Presupuesto enviado – Seguimiento' },
      { phone: '+5491171244289', name: 'G', note: null },
    ])
  })

  it('acepta solo el teléfono y lo que no tiene teléfono va a inválidos', () => {
    const { contacts, invalid } = parseContactLines('+5491171244289\nJuan sin número')
    expect(contacts).toEqual([{ phone: '+5491171244289', name: null, note: null }])
    expect(invalid).toEqual(['Juan sin número'])
  })

  it('no duplica el mismo teléfono', () => {
    const { contacts } = parseContactLines('Ana – +5491171244289\nAna bis – +54 9 11 7124-4289')
    expect(contacts).toHaveLength(1)
    expect(contacts[0].name).toBe('Ana')
  })

  it('no confunde medidas de la nota con el teléfono', () => {
    const { contacts } = parseContactLines('edu – +5491127665624 – 11 m² freijó + 8 clavaderas')
    expect(contacts[0]).toEqual({ phone: '+5491127665624', name: 'edu', note: '11 m² freijó + 8 clavaderas' })
  })
})
