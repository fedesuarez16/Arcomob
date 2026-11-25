import { describe, expect, it } from 'vitest'
import { bucketize, dayKeyAR, previousRange, resolveRange, timeAgo } from './dates'

// 2026-11-25 15:00 ART = 18:00 UTC
const NOW = new Date('2026-11-25T18:00:00Z')

describe('dayKeyAR', () => {
  it('usa el día de Argentina, no el de UTC', () => {
    // 2026-11-26 01:00 UTC = 2026-11-25 22:00 ART
    expect(dayKeyAR(new Date('2026-11-26T01:00:00Z'))).toBe('2026-11-25')
  })
})

describe('resolveRange', () => {
  it('por defecto son los últimos 30 días, incluyendo hoy', () => {
    const r = resolveRange({}, NOW)
    expect(r.preset).toBe('30d')
    expect(r.desde).toBe('2026-10-27')
    expect(r.hasta).toBe('2026-11-25')
    expect(r.from?.toISOString()).toBe('2026-10-27T03:00:00.000Z') // medianoche ART
    expect(r.to.toISOString()).toBe('2026-11-26T03:00:00.000Z') // exclusivo: fin del día de hoy
  })

  it('"hoy" es solo el día actual', () => {
    const r = resolveRange({ rango: 'hoy' }, NOW)
    expect([r.desde, r.hasta]).toEqual(['2026-11-25', '2026-11-25'])
  })

  it('"todo" no tiene fecha de inicio', () => {
    const r = resolveRange({ rango: 'todo' }, NOW)
    expect(r.from).toBeNull()
  })

  it('acepta un rango personalizado', () => {
    const r = resolveRange({ desde: '2026-11-01', hasta: '2026-11-10' }, NOW)
    expect(r.preset).toBe('custom')
    expect(r.from?.toISOString()).toBe('2026-11-01T03:00:00.000Z')
    expect(r.to.toISOString()).toBe('2026-11-11T03:00:00.000Z')
  })

  it('da vuelta un rango invertido en lugar de romper', () => {
    const r = resolveRange({ desde: '2026-11-10', hasta: '2026-11-01' }, NOW)
    expect([r.desde, r.hasta]).toEqual(['2026-11-01', '2026-11-10'])
  })

  it('ignora fechas mal formadas y vuelve al default', () => {
    expect(resolveRange({ desde: 'ayer', hasta: '2026-13-45' }, NOW).preset).toBe('30d')
  })
})

describe('previousRange', () => {
  it('es el período inmediatamente anterior de la misma duración', () => {
    const r = resolveRange({ desde: '2026-11-01', hasta: '2026-11-10' }, NOW)
    const prev = previousRange(r)!
    expect(prev.from.toISOString()).toBe('2026-10-22T03:00:00.000Z')
    expect(prev.to.toISOString()).toBe('2026-11-01T03:00:00.000Z')
  })

  it('no existe para "todo"', () => {
    expect(previousRange(resolveRange({ rango: 'todo' }, NOW))).toBeNull()
  })
})

describe('bucketize', () => {
  it('arma un bucket por día, con ceros en los días sin datos', () => {
    const r = resolveRange({ desde: '2026-11-01', hasta: '2026-11-03' }, NOW)
    const buckets = bucketize(
      [
        { at: '2026-11-01T12:00:00Z', series: 'a' },
        { at: '2026-11-01T13:00:00Z', series: 'b' },
        { at: '2026-11-03T02:00:00Z', series: 'a' }, // 2 nov 23:00 ART
      ],
      r,
      ['a', 'b'],
    )
    expect(buckets.map((b) => [b.key, b.values])).toEqual([
      ['2026-11-01', { a: 1, b: 1 }],
      ['2026-11-02', { a: 1, b: 0 }],
      ['2026-11-03', { a: 0, b: 0 }],
    ])
  })

  it('agrupa por semana (desde el lunes) cuando el rango es largo', () => {
    const r = resolveRange({ desde: '2026-01-01', hasta: '2026-11-25' }, NOW)
    const buckets = bucketize([{ at: '2026-11-25T12:00:00Z', series: 'a' }], r, ['a'])
    expect(buckets[0].key).toBe('2025-12-29') // lunes de la semana del 1 de enero
    expect(buckets[buckets.length - 1].key).toBe('2026-11-23')
    expect(buckets[buckets.length - 1].values.a).toBe(1)
    expect(buckets.every((b) => b.granularity === 'semana')).toBe(true)
  })

  it('con "todo" arranca en el primer dato', () => {
    const r = resolveRange({ rango: 'todo' }, NOW)
    const buckets = bucketize([{ at: '2026-11-20T12:00:00Z', series: 'a' }], r, ['a'])
    expect(buckets[0].key).toBe('2026-11-20')
    expect(buckets).toHaveLength(6)
  })
})

describe('timeAgo', () => {
  const now = new Date('2026-11-25T18:00:00Z')
  it('muestra el tiempo relativo en castellano corto', () => {
    expect(timeAgo('2026-11-25T17:59:40Z', now)).toBe('recién')
    expect(timeAgo('2026-11-25T17:45:00Z', now)).toBe('hace 15 min')
    expect(timeAgo('2026-11-25T15:00:00Z', now)).toBe('hace 3 h')
    expect(timeAgo('2026-11-24T18:00:00Z', now)).toBe('ayer')
    expect(timeAgo('2026-11-20T18:00:00Z', now)).toBe('hace 5 días')
    expect(timeAgo('2026-10-20T18:00:00Z', now)).toBe('hace 1 mes')
    expect(timeAgo('2026-06-20T18:00:00Z', now)).toBe('hace 5 meses')
    expect(timeAgo('2025-06-20T18:00:00Z', now)).toBe('hace 1 año')
  })

  it('sin fecha devuelve guion', () => {
    expect(timeAgo(null, now)).toBe('—')
  })
})
