import { describe, expect, it } from 'vitest'
import {
  addDays,
  canSendFreeText,
  isWithinWindow,
  renderPreview,
  renderVariables,
  startOfDayInZone,
} from './schedule'

const TZ = 'America/Argentina/Buenos_Aires' // UTC-3, sin horario de verano

const window = (overrides = {}) => ({
  send_days: [1, 2, 3, 4, 5],
  window_start: '09:00:00',
  window_end: '18:00:00',
  timezone: TZ,
  ...overrides,
})

describe('isWithinWindow', () => {
  it('acepta un día hábil dentro del horario (hora local de Argentina)', () => {
    // lunes 2026-11-23 10:00 ART = 13:00 UTC
    expect(isWithinWindow(new Date('2026-11-23T13:00:00Z'), window())).toBe(true)
  })

  it('rechaza antes del inicio aunque en UTC ya sea horario', () => {
    // lunes 08:30 ART = 11:30 UTC
    expect(isWithinWindow(new Date('2026-11-23T11:30:00Z'), window())).toBe(false)
  })

  it('el fin de la ventana es exclusivo', () => {
    // lunes 18:00 ART = 21:00 UTC
    expect(isWithinWindow(new Date('2026-11-23T21:00:00Z'), window())).toBe(false)
  })

  it('rechaza días no habilitados (domingo)', () => {
    // domingo 2026-11-22 12:00 ART
    expect(isWithinWindow(new Date('2026-11-22T15:00:00Z'), window())).toBe(false)
  })

  it('usa el día LOCAL, no el de UTC', () => {
    // sábado 2026-11-28 22:30 ART = domingo 01:30 UTC → es sábado
    const w = window({ send_days: [6], window_start: '20:00', window_end: '23:00' })
    expect(isWithinWindow(new Date('2026-11-29T01:30:00Z'), w)).toBe(true)
  })
})

describe('startOfDayInZone', () => {
  it('devuelve la medianoche local expresada en UTC', () => {
    // 2026-11-24 01:00 ART (04:00 UTC) → medianoche ART = 03:00 UTC
    expect(startOfDayInZone(new Date('2026-11-24T04:00:00Z'), TZ).toISOString()).toBe('2026-11-24T03:00:00.000Z')
  })

  it('a las 23:30 ART sigue siendo el mismo día local', () => {
    // 2026-11-24 23:30 ART = 2026-11-25 02:30 UTC
    expect(startOfDayInZone(new Date('2026-11-25T02:30:00Z'), TZ).toISOString()).toBe('2026-11-24T03:00:00.000Z')
  })
})

describe('canSendFreeText', () => {
  const now = new Date('2026-11-24T12:00:00Z')

  it('permite texto libre dentro de las 24 hs del último mensaje del cliente', () => {
    expect(canSendFreeText('2026-11-23T12:00:01Z', now)).toBe(true)
  })

  it('exige plantilla pasadas las 24 hs', () => {
    expect(canSendFreeText('2026-11-23T11:59:59Z', now)).toBe(false)
  })

  it('exige plantilla si el cliente nunca escribió', () => {
    expect(canSendFreeText(null, now)).toBe(false)
  })
})

describe('renderVariables', () => {
  it('reemplaza {nombre} por el primer nombre del contacto', () => {
    expect(renderVariables(['{nombre}', 'fijo'], { customer_name: 'Juan Pérez' })).toEqual(['Juan', 'fijo'])
  })

  it('usa un fallback si no hay nombre, porque WhatsApp rechaza parámetros vacíos', () => {
    expect(renderVariables(['Hola {nombre}'], { customer_name: null })).toEqual(['Hola cliente'])
    expect(renderVariables(['{nombre}'], { customer_name: '   ' })).toEqual(['cliente'])
  })
})

describe('renderPreview', () => {
  it('completa {{n}} con los valores', () => {
    expect(renderPreview('Hola {{1}}, ¿seguís con {{2}}?', ['Juan', 'el pedido'])).toBe('Hola Juan, ¿seguís con el pedido?')
  })

  it('deja el marcador si falta el valor', () => {
    expect(renderPreview('Hola {{1}} {{2}}', ['Juan'])).toBe('Hola Juan {{2}}')
  })
})

describe('addDays', () => {
  it('suma días sin mutar la fecha original', () => {
    const base = new Date('2026-11-24T12:00:00Z')
    expect(addDays(base, 3).toISOString()).toBe('2026-11-27T12:00:00.000Z')
    expect(base.toISOString()).toBe('2026-11-24T12:00:00.000Z')
  })
})
