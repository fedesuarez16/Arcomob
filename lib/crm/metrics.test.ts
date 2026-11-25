import { describe, expect, it } from 'vitest'
import {
  activityByHour,
  activityByWeekday,
  funnel,
  leadMetrics,
  median,
  messageMetrics,
  responseTimes,
  taskMetrics,
  type MetricLead,
  type MetricMessage,
} from './metrics'

const lead = (over: Partial<MetricLead> = {}): MetricLead => ({
  id: Math.random().toString(),
  qualification: 'pedido_nuevo',
  category: 'revestimiento',
  status: 'nuevo',
  temperature: 'frio',
  opted_out: false,
  created_at: '2026-11-20T15:00:00Z',
  last_inbound_at: null,
  last_outbound_at: null,
  ...over,
})

const msg = (over: Partial<MetricMessage>): MetricMessage => ({
  lead_id: 'a',
  direction: 'in',
  sender: 'cliente',
  status: 'recibido',
  created_at: '2026-11-20T15:00:00Z',
  ...over,
})

describe('median', () => {
  it('devuelve null sin datos, el del medio si es impar y el promedio de los dos del medio si es par', () => {
    expect(median([])).toBeNull()
    expect(median([5, 1, 3])).toBe(3)
    expect(median([4, 1, 3, 2])).toBe(2.5)
  })
})

describe('leadMetrics', () => {
  it('separa entrantes de importados y calcula tasa de pedidos, cierre y comparación', () => {
    const m = leadMetrics(
      [
        lead({ qualification: 'pedido_nuevo', status: 'ganado', temperature: 'caliente' }),
        lead({ qualification: 'pedido_nuevo', status: 'perdido' }),
        lead({ qualification: 'otro', category: null, temperature: 'tibio' }),
        lead({ qualification: 'importado', category: 'moldura', opted_out: true }),
      ],
      2,
    )
    expect(m.total).toBe(4)
    expect(m.inbound).toBe(3)
    expect(m.imported).toBe(1)
    expect(m.pedidos).toBe(2)
    expect(m.pedidoRate).toBeCloseTo(2 / 3)
    expect(m.won).toBe(1)
    expect(m.lost).toBe(1)
    expect(m.closeRate).toBe(0.5)
    expect(m.optedOut).toBe(1)
    expect(m.inboundDelta).toBe(0.5) // 3 vs 2
    expect(m.byTemperature).toEqual({ frio: 2, tibio: 1, caliente: 1 })
    expect(m.byCategory).toEqual({ revestimiento: 2, moldura: 1, ambos: 0, sin: 1 })
  })

  it('sin período anterior o sin cierres no inventa porcentajes', () => {
    const m = leadMetrics([lead()], null)
    expect(m.inboundDelta).toBeNull()
    expect(m.closeRate).toBeNull()
    expect(leadMetrics([lead()], 0).inboundDelta).toBeNull()
  })

  it('cuenta como esperando respuesta al que escribió después de nuestro último mensaje', () => {
    const m = leadMetrics(
      [
        lead({ last_inbound_at: '2026-11-20T15:00:00Z', last_outbound_at: null }),
        lead({ last_inbound_at: '2026-11-20T15:00:00Z', last_outbound_at: '2026-11-20T14:00:00Z' }),
        lead({ last_inbound_at: '2026-11-20T15:00:00Z', last_outbound_at: '2026-11-20T16:00:00Z' }),
        lead({ last_inbound_at: '2026-11-20T15:00:00Z', opted_out: true }),
        lead({ last_inbound_at: null }),
      ],
      null,
    )
    expect(m.awaitingReply).toBe(2)
  })
})

describe('funnel', () => {
  it('cuenta cuántos llegaron al menos a cada etapa, sin los perdidos', () => {
    const f = funnel([
      lead({ status: 'nuevo' }),
      lead({ status: 'contactado' }),
      lead({ status: 'presupuestado' }),
      lead({ status: 'ganado' }),
      lead({ status: 'perdido' }),
    ])
    expect(f).toEqual([
      { stage: 'nuevo', value: 4 },
      { stage: 'contactado', value: 3 },
      { stage: 'presupuestado', value: 2 },
      { stage: 'ganado', value: 1 },
    ])
  })
})

describe('responseTimes', () => {
  it('mide desde el primer mensaje del cliente hasta nuestra primera respuesta (bot o humano)', () => {
    const r = responseTimes([
      // lead a: escribe 2 veces, responde el bot a los 2 min
      msg({ lead_id: 'a', created_at: '2026-11-20T15:00:00Z' }),
      msg({ lead_id: 'a', created_at: '2026-11-20T15:01:00Z' }),
      msg({ lead_id: 'a', direction: 'out', sender: 'bot', status: 'enviado', created_at: '2026-11-20T15:02:00Z' }),
      // lead a, segundo turno: responde un humano a las 2 h
      msg({ lead_id: 'a', created_at: '2026-11-20T18:00:00Z' }),
      msg({ lead_id: 'a', direction: 'out', sender: 'humano', status: 'enviado', created_at: '2026-11-20T20:00:00Z' }),
      // lead b: la campaña y los fallidos no cuentan como respuesta → queda sin responder
      msg({ lead_id: 'b', created_at: '2026-11-20T15:00:00Z' }),
      msg({ lead_id: 'b', direction: 'out', sender: 'campana', status: 'enviado', created_at: '2026-11-20T15:05:00Z' }),
      msg({ lead_id: 'b', direction: 'out', sender: 'humano', status: 'fallido', created_at: '2026-11-20T15:06:00Z' }),
      // sin lead: se ignora
      msg({ lead_id: null }),
    ])
    expect(r.answered).toBe(2)
    expect(r.unanswered).toBe(1)
    expect(r.medianMinutes).toBe(61) // mediana de 2 y 120
    expect(r.within5m).toBe(1)
    expect(r.within1h).toBe(1)
  })

  it('acepta mensajes desordenados', () => {
    const r = responseTimes([
      msg({ direction: 'out', sender: 'bot', status: 'enviado', created_at: '2026-11-20T15:10:00Z' }),
      msg({ created_at: '2026-11-20T15:00:00Z' }),
    ])
    expect(r.medianMinutes).toBe(10)
  })
})

describe('messageMetrics', () => {
  it('cuenta entrantes, salientes por emisor y fallidos', () => {
    const m = messageMetrics([
      msg({}),
      msg({}),
      msg({ direction: 'out', sender: 'bot', status: 'enviado' }),
      msg({ direction: 'out', sender: 'humano', status: 'enviado' }),
      msg({ direction: 'out', sender: 'campana', status: 'fallido' }),
      msg({ direction: 'out', sender: 'seguimiento', status: 'enviado' }),
    ])
    expect(m.inbound).toBe(2)
    expect(m.outbound).toBe(4)
    expect(m.failed).toBe(1)
    expect(m.failRate).toBe(0.25)
    expect(m.bySender).toEqual({ bot: 1, humano: 1, campana: 1, seguimiento: 1 })
    expect(m.activeConversations).toBe(1)
  })
})

describe('actividad de clientes (hora argentina)', () => {
  it('agrupa los mensajes entrantes por hora y día de la semana de Argentina', () => {
    // 2026-11-23 es lunes. 02:30 UTC del lunes = 23:30 ART del domingo.
    const ms = [
      msg({ created_at: '2026-11-23T02:30:00Z' }),
      msg({ created_at: '2026-11-23T13:00:00Z' }), // lunes 10:00 ART
      msg({ direction: 'out', sender: 'bot', created_at: '2026-11-23T13:00:00Z' }), // saliente: no cuenta
    ]
    const byHour = activityByHour(ms)
    expect(byHour).toHaveLength(24)
    expect(byHour[23]).toBe(1)
    expect(byHour[10]).toBe(1)
    expect(byHour.reduce((a, b) => a + b, 0)).toBe(2)

    const byDay = activityByWeekday(ms) // 0 = domingo
    expect(byDay[0]).toBe(1)
    expect(byDay[1]).toBe(1)
  })
})

describe('taskMetrics', () => {
  it('separa pendientes, vencidas y hechas', () => {
    const now = new Date('2026-11-25T12:00:00Z')
    const t = taskMetrics(
      [
        { due_at: '2026-11-24T12:00:00Z', done_at: null },
        { due_at: '2026-11-26T12:00:00Z', done_at: null },
        { due_at: '2026-11-20T12:00:00Z', done_at: '2026-11-21T12:00:00Z' },
      ],
      now,
    )
    expect(t).toEqual({ pending: 2, overdue: 1, done: 1 })
  })
})
