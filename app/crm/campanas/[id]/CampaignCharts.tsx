'use client'

import { useMemo } from 'react'
import { bucketize, type DateRange } from '@/lib/crm/dates'
import type { CampaignContact, CampaignStats } from '@/lib/crm/types'
import { BarList, CHART_DARK, CHART_GRAY, CHART_RED, ColumnChart, Legend, type Series } from '../../charts'
import { cardClass } from '../../ui'
import { CONTACT_STATUS_LABEL } from '../status'

type SendSeries = 'enviado' | 'fallido'
const SEND_SERIES: Series<SendSeries>[] = [
  { key: 'enviado', label: 'Enviados', color: CHART_DARK },
  { key: 'fallido', label: 'Fallidos', color: CHART_GRAY },
]
const REPLY_SERIES: Series<'respuesta'>[] = [{ key: 'respuesta', label: 'Respuestas', color: CHART_RED }]

const nf = new Intl.NumberFormat('es-AR')

export default function CampaignCharts({
  sends,
  contacts,
  stats,
  range,
}: {
  sends: { created_at: string; status: string }[]
  contacts: CampaignContact[]
  stats: CampaignStats | null
  range: DateRange
}) {
  const sendBuckets = useMemo(
    () =>
      bucketize(
        sends.map((m) => ({ at: m.created_at, series: (m.status === 'fallido' ? 'fallido' : 'enviado') as SendSeries })),
        range,
        ['enviado', 'fallido'] as const,
      ),
    [sends, range],
  )

  const replies = useMemo(
    () =>
      contacts.filter(
        (c) =>
          c.replied_at &&
          new Date(c.replied_at) < range.to &&
          (!range.from || new Date(c.replied_at) >= range.from),
      ),
    [contacts, range],
  )
  const replyBuckets = useMemo(
    () => bucketize(replies.map((c) => ({ at: c.replied_at!, series: 'respuesta' as const })), range, ['respuesta'] as const),
    [replies, range],
  )

  const sent = sends.filter((m) => m.status !== 'fallido').length
  const failed = sends.length - sent
  const total = stats?.total ?? 0
  const granularity = sendBuckets[0]?.granularity === 'semana' ? 'por semana' : 'por día'

  const funnel = (['pendiente', 'en_curso', 'respondio', 'completado', 'fallido', 'baja'] as const).map((s) => ({
    label: CONTACT_STATUS_LABEL[s],
    value: contacts.filter((c) => c.status === s).length,
    color: s === 'respondio' ? CHART_RED : s === 'fallido' || s === 'baja' || s === 'pendiente' ? CHART_GRAY : CHART_DARK,
  }))

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className={`${cardClass} p-6 lg:col-span-2`}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-neutral-500">Mensajes enviados {granularity}</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-neutral-900">{nf.format(sent)}</p>
          </div>
          <Legend series={SEND_SERIES} totals={{ enviado: sent, fallido: failed }} />
        </div>
        <ColumnChart buckets={sendBuckets} series={SEND_SERIES} height={200} ariaLabel={`Mensajes enviados ${granularity}: ${sent}.`} />
      </section>

      <section className={`${cardClass} flex flex-col p-6`}>
        <p className="text-sm font-medium text-neutral-500">Contactos por estado</p>
        <p className="mb-5 mt-1 text-4xl font-semibold tracking-tight tabular-nums text-neutral-900">
          {total ? Math.round(((stats?.respondieron ?? 0) / total) * 100) : 0}
          <span className="text-2xl text-neutral-400">%</span>
          <span className="ml-2 text-sm font-medium tracking-normal text-neutral-500">respondió</span>
        </p>
        <BarList items={funnel} />
      </section>

      <section className={`${cardClass} p-6 lg:col-span-3`}>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-neutral-500">Respuestas {granularity}</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-brand-600">{nf.format(replies.length)}</p>
          </div>
          <p className="text-xs text-neutral-400">Primer mensaje del contacto después de recibir la campaña.</p>
        </div>
        <ColumnChart buckets={replyBuckets} series={REPLY_SERIES} height={160} ariaLabel={`Respuestas ${granularity}: ${replies.length}.`} />
      </section>
    </div>
  )
}
