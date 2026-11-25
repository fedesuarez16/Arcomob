import { describe, expect, it } from 'vitest'
import { createdWithin, lastActivity, sortByActivity } from './activity'

const lead = (id: string, created_at: string, last_message_at: string | null) => ({ id, created_at, last_message_at })

describe('lastActivity', () => {
  it('usa el último mensaje si existe, si no la creación', () => {
    expect(lastActivity(lead('a', '2026-01-01T00:00:00Z', '2026-11-25T13:37:00Z'))).toBe('2026-11-25T13:37:00Z')
    expect(lastActivity(lead('b', '2026-01-01T00:00:00Z', null))).toBe('2026-01-01T00:00:00Z')
  })
})

describe('sortByActivity', () => {
  it('pone arriba al lead viejo que acaba de escribir', () => {
    const sorted = sortByActivity([
      lead('nuevo-sin-charla', '2026-11-20T00:00:00Z', null),
      lead('viejo-que-escribio', '2026-03-01T00:00:00Z', '2026-11-25T13:37:00Z'),
      lead('intermedio', '2026-11-10T00:00:00Z', '2026-11-22T00:00:00Z'),
    ])
    expect(sorted.map((l) => l.id)).toEqual(['viejo-que-escribio', 'intermedio', 'nuevo-sin-charla'])
  })

  it('no muta el array original', () => {
    const input = [lead('a', '2026-01-01T00:00:00Z', null), lead('b', '2026-02-01T00:00:00Z', null)]
    sortByActivity(input)
    expect(input.map((l) => l.id)).toEqual(['a', 'b'])
  })
})

describe('createdWithin', () => {
  const range = { from: new Date('2026-11-01T03:00:00Z'), to: new Date('2026-11-26T03:00:00Z') }

  it('incluye lo creado dentro del rango (to exclusivo)', () => {
    expect(createdWithin(lead('a', '2026-11-01T03:00:00Z', null), range)).toBe(true)
    expect(createdWithin(lead('b', '2026-11-26T03:00:00Z', null), range)).toBe(false)
  })

  it('excluye un lead viejo aunque haya escrito hoy', () => {
    expect(createdWithin(lead('c', '2026-03-01T00:00:00Z', '2026-11-25T13:37:00Z'), range)).toBe(false)
  })

  it('sin "from" (rango todo) solo mira el tope', () => {
    expect(createdWithin(lead('d', '2020-01-01T00:00:00Z', null), { from: null, to: range.to })).toBe(true)
  })
})
