'use client'

import { useMemo } from 'react'
import { bucketize, type DateRange } from '@/lib/crm/dates'
import { LEAD_STATUSES, type Lead, type LeadStatus } from '@/lib/leads/types'
import { BarList, CHART_DARK, CHART_GRAY, CHART_RED, ColumnChart, Legend, type Series } from './charts'
import { cardClass } from './ui'

type InboundSeries = 'pedido_nuevo' | 'otro'

// De abajo hacia arriba: la serie protagonista (rojo) queda anclada al eje, fácil de comparar.
const SERIES: Series<InboundSeries>[] = [
  { key: 'pedido_nuevo', label: 'Pedidos nuevos', color: CHART_RED },
  { key: 'otro', label: 'Otras consultas', color: CHART_GRAY },
]

const STATUS_COLOR: Record<LeadStatus, string> = {
  nuevo: CHART_RED,
  contactado: CHART_DARK,
  presupuestado: CHART_DARK,
  ganado: CHART_DARK,
  perdido: CHART_GRAY,
}

const nf = new Intl.NumberFormat('es-AR')

export default function LeadsCharts({
  leads,
  range,
  previousInbound,
}: {
  leads: Lead[]
  range: DateRange
  previousInbound: number | null
}) {
  // Los importados de YCloud entran todos el mismo día: no son "leads que entraron", se excluyen del gráfico.
  const inbound = useMemo(() => leads.filter((l) => l.qualification !== 'importado'), [leads])

  const buckets = useMemo(
    () =>
      bucketize(
        inbound.map((l) => ({ at: l.created_at, series: l.qualification as InboundSeries })),
        range,
        SERIES.map((s) => s.key),
      ),
    [inbound, range],
  )

  const totals = {
    pedido_nuevo: inbound.filter((l) => l.qualification === 'pedido_nuevo').length,
    otro: inbound.filter((l) => l.qualification === 'otro').length,
  }
  const total = totals.pedido_nuevo + totals.otro
  const delta = previousInbound ? Math.round(((total - previousInbound) / previousInbound) * 100) : null

  const byStatus = LEAD_STATUSES.map((s) => ({
    label: s,
    value: leads.filter((l) => l.status === s).length,
    color: STATUS_COLOR[s],
  }))
  const won = byStatus.find((s) => s.label === 'ganado')!.value
  const granularity = buckets[0]?.granularity === 'semana' ? 'por semana' : 'por día'

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className={`${cardClass} p-6 lg:col-span-2`}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-neutral-500">Leads que entraron {granularity}</p>
            <div className="mt-1 flex items-baseline gap-3">
              <p className="text-4xl font-semibold tracking-tight tabular-nums text-neutral-900">{nf.format(total)}</p>
              {delta !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                    delta >= 0 ? 'bg-neutral-900 text-white' : 'bg-brand-50 text-brand-700'
                  }`}
                  title={`Período anterior: ${nf.format(previousInbound ?? 0)}`}
                >
                  {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}% vs. período anterior
                </span>
              )}
            </div>
          </div>
          <Legend series={[...SERIES]} totals={totals} />
        </div>
        <ColumnChart
          buckets={buckets}
          series={SERIES}
          ariaLabel={`Leads que entraron ${granularity}: ${total} en total, ${totals.pedido_nuevo} pedidos nuevos.`}
        />
      </section>

      <section className={`${cardClass} flex flex-col p-6`}>
        <p className="text-sm font-medium text-neutral-500">Estado de los leads</p>
        <p className="mb-5 mt-1 text-4xl font-semibold tracking-tight tabular-nums text-neutral-900">
          {leads.length ? Math.round((won / leads.length) * 100) : 0}
          <span className="text-2xl text-neutral-400">%</span>
          <span className="ml-2 text-sm font-medium tracking-normal text-neutral-500">ganados</span>
        </p>
        <BarList items={byStatus} />
        <p className="mt-auto pt-5 text-xs text-neutral-400">
          Sobre {nf.format(leads.length)} leads del período, incluidos importados.
        </p>
      </section>
    </div>
  )
}
