import { bucketize, previousRange, resolveRange, type Bucket } from '@/lib/crm/dates'
import {
  activityByHour,
  activityByWeekday,
  funnel,
  leadMetrics,
  messageMetrics,
  responseTimes,
  taskMetrics,
} from '@/lib/crm/metrics'
import { getCampaignsWithStats, getMessagesForMetrics, getTasks } from '@/lib/crm/repository'
import { WEEKDAY_LABELS } from '@/lib/crm/types'
import { countInboundLeads, getLeads } from '@/lib/leads/repository'
import { BarList, CHART_DARK, CHART_GRAY, CHART_RED, ColumnChart, Legend, type Series } from '../charts'
import DateRangeFilter from '../DateRangeFilter'
import { cardClass, ErrorBox, PageTitle, StatCard } from '../ui'

export const dynamic = 'force-dynamic'

const nf = new Intl.NumberFormat('es-AR')
const pct = (value: number | null) => (value === null ? '—' : `${Math.round(value * 100)}%`)

function formatMinutes(min: number | null) {
  if (min === null) return '—'
  if (min < 1) return '< 1 min'
  if (min < 60) return `${Math.round(min)} min`
  if (min < 60 * 24) return `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`
  return `${(min / 60 / 24).toFixed(1)} días`
}

const MESSAGE_SERIES: Series<'in' | 'out'>[] = [
  { key: 'in', label: 'Recibidos', color: CHART_RED },
  { key: 'out', label: 'Enviados', color: CHART_GRAY },
]
const HOUR_SERIES: Series<'in'>[] = [{ key: 'in', label: 'Mensajes de clientes', color: CHART_RED }]

function Panel({
  title,
  subtitle,
  className = '',
  children,
}: {
  title: string
  subtitle?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={`${cardClass} p-6 ${className}`}>
      <p className="text-sm font-medium text-neutral-500">{title}</p>
      {subtitle && <p className="mt-0.5 text-xs text-neutral-400">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

function MiniStat({ label, value, alert = false }: { label: string; value: React.ReactNode; alert?: boolean }) {
  return (
    <div>
      <p className="text-xs text-neutral-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${alert ? 'text-brand-600' : 'text-neutral-900'}`}>{value}</p>
    </div>
  )
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { rango?: string; desde?: string; hasta?: string }
}) {
  const range = resolveRange(searchParams)
  const prev = previousRange(range)

  let data
  try {
    const [leads, previousInbound, messages, tasks, campaigns] = await Promise.all([
      getLeads(range),
      prev ? countInboundLeads(prev) : Promise.resolve(null),
      getMessagesForMetrics(range),
      getTasks(),
      getCampaignsWithStats(),
    ])
    data = { leads, previousInbound, messages, tasks, campaigns }
  } catch (e) {
    console.error('CRM: no se pudo cargar el dashboard', e)
  }

  const header = (
    <PageTitle title="Dashboard" subtitle="Cómo vienen los leads, las conversaciones y las campañas.">
      <DateRangeFilter range={range} />
    </PageTitle>
  )

  if (!data) {
    return (
      <>
        {header}
        <ErrorBox message="No se pudieron cargar las métricas. Revisá la conexión con Supabase." />
      </>
    )
  }

  const { leads, previousInbound, messages, tasks, campaigns } = data
  const L = leadMetrics(leads, previousInbound)
  const M = messageMetrics(messages)
  const R = responseTimes(messages)
  const T = taskMetrics(tasks)
  const stages = funnel(leads)

  const messageBuckets = bucketize(
    messages.map((m) => ({ at: m.created_at, series: m.direction })),
    range,
    ['in', 'out'] as const,
  )
  const granularity = messageBuckets[0]?.granularity === 'semana' ? 'por semana' : 'por día'

  const hourBuckets: Bucket<'in'>[] = activityByHour(messages).map((value, h) => ({
    key: `h${h}`,
    label: `${h}h`,
    fullLabel: `De ${h}:00 a ${h}:59`,
    granularity: 'dia',
    values: { in: value },
  }))
  const weekday = activityByWeekday(messages)
  // Lunes primero, domingo al final.
  const weekdayItems = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ label: WEEKDAY_LABELS[d], value: weekday[d], color: CHART_DARK }))

  const activeCampaigns = campaigns.filter((c) => c.status === 'activa').length
  const enrolled = campaigns.reduce((s, c) => s + Number(c.stats?.total ?? 0), 0)
  const replied = campaigns.reduce((s, c) => s + Number(c.stats?.respondieron ?? 0), 0)
  const campaignSent = campaigns.reduce((s, c) => s + Number(c.stats?.enviados ?? 0), 0)

  return (
    <>
      {header}

      <div className="space-y-4">
        {/* KPIs principales */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Leads que entraron"
            value={nf.format(L.inbound)}
            hint={
              L.inboundDelta === null
                ? `${nf.format(L.imported)} importados aparte`
                : `${L.inboundDelta >= 0 ? '↑' : '↓'} ${Math.abs(Math.round(L.inboundDelta * 100))}% vs. período anterior`
            }
          />
          <StatCard label="Pedidos nuevos" value={nf.format(L.pedidos)} hint={`${pct(L.pedidoRate)} de los que entraron`} />
          <StatCard label="Tasa de cierre" value={pct(L.closeRate)} hint={`${nf.format(L.won)} ganados · ${nf.format(L.lost)} perdidos`} />
          <StatCard label="Esperando respuesta" value={nf.format(L.awaitingReply)} hint="Escribieron y no les contestamos" highlight />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Tiempo de respuesta (mediana)" value={formatMinutes(R.medianMinutes)} hint={`Sobre ${nf.format(R.answered)} respuestas`} />
          <StatCard
            label="Respondidos en menos de 5 min"
            value={pct(R.answered ? R.within5m / R.answered : null)}
            hint={`${pct(R.answered ? R.within1h / R.answered : null)} en menos de 1 hora`}
          />
          <StatCard label="Conversaciones activas" value={nf.format(M.activeConversations)} hint={`${nf.format(M.inbound)} mensajes recibidos`} />
          <StatCard label="Mensajes fallidos" value={pct(M.failRate)} hint={`${nf.format(M.failed)} de ${nf.format(M.outbound)} enviados`} />
        </div>

        {/* Volumen de mensajes + temperatura */}
        <div className="grid gap-4 lg:grid-cols-3">
          <section className={`${cardClass} p-6 lg:col-span-2`}>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <p className="text-sm font-medium text-neutral-500">Mensajes {granularity}</p>
              <Legend series={MESSAGE_SERIES} totals={{ in: M.inbound, out: M.outbound }} />
            </div>
            <ColumnChart
              buckets={messageBuckets}
              series={MESSAGE_SERIES}
              ariaLabel={`Mensajes ${granularity}: ${M.inbound} recibidos y ${M.outbound} enviados.`}
            />
          </section>

          <Panel title="Temperatura de los leads" subtitle="Leads creados en el período">
            <BarList
              items={[
                { label: '🔥 Caliente', value: L.byTemperature.caliente, color: CHART_RED },
                { label: '🌤️ Tibio', value: L.byTemperature.tibio, color: '#f59e0b' },
                { label: '❄️ Frío', value: L.byTemperature.frio, color: '#0ea5e9' },
              ]}
            />
          </Panel>
        </div>

        {/* Embudo, categorías, quién envía */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Embudo de ventas" subtitle="Cuántos llegaron al menos a cada etapa (sin perdidos)">
            <BarList items={stages.map((s) => ({ label: s.stage, value: s.value, color: s.stage === 'ganado' ? CHART_RED : CHART_DARK }))} />
          </Panel>
          <Panel title="Qué buscan" subtitle="Categoría del pedido">
            <BarList
              items={[
                { label: 'Revestimiento', value: L.byCategory.revestimiento },
                { label: 'Moldura', value: L.byCategory.moldura },
                { label: 'Ambos', value: L.byCategory.ambos },
                { label: 'Sin categoría', value: L.byCategory.sin, color: CHART_GRAY },
              ]}
            />
          </Panel>
          <Panel title="Quién envía los mensajes" subtitle="Mensajes salientes del período">
            <BarList
              items={[
                { label: 'Bot', value: M.bySender.bot },
                { label: 'Equipo (humano)', value: M.bySender.humano, color: CHART_RED },
                { label: 'Campañas', value: M.bySender.campana },
                { label: 'Seguimientos', value: M.bySender.seguimiento },
              ]}
            />
          </Panel>
        </div>

        {/* Cuándo escriben */}
        <div className="grid gap-4 lg:grid-cols-3">
          <section className={`${cardClass} p-6 lg:col-span-2`}>
            <p className="text-sm font-medium text-neutral-500">A qué hora escriben los clientes</p>
            <p className="mb-5 mt-0.5 text-xs text-neutral-400">Hora de Argentina</p>
            <ColumnChart buckets={hourBuckets} series={HOUR_SERIES} height={200} ariaLabel="Mensajes de clientes por hora del día." />
          </section>
          <Panel title="Qué día escriben" subtitle="Mensajes de clientes por día de la semana">
            <BarList items={weekdayItems} />
          </Panel>
        </div>

        {/* Campañas, tareas, base */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Campañas" subtitle="Histórico, no depende del período">
            <div className="grid grid-cols-2 gap-5">
              <MiniStat label="Activas" value={nf.format(activeCampaigns)} />
              <MiniStat label="Mensajes enviados" value={nf.format(campaignSent)} />
              <MiniStat label="Contactos inscriptos" value={nf.format(enrolled)} />
              <MiniStat label="Tasa de respuesta" value={pct(enrolled ? replied / enrolled : null)} />
            </div>
          </Panel>
          <Panel title="Tareas" subtitle="Estado actual">
            <div className="grid grid-cols-2 gap-5">
              <MiniStat label="Pendientes" value={nf.format(T.pending)} />
              <MiniStat label="Vencidas" value={nf.format(T.overdue)} alert={T.overdue > 0} />
              <MiniStat label="Completadas" value={nf.format(T.done)} />
            </div>
          </Panel>
          <Panel title="Base de contactos" subtitle="Leads creados en el período">
            <div className="grid grid-cols-2 gap-5">
              <MiniStat label="Total" value={nf.format(L.total)} />
              <MiniStat label="Importados de YCloud" value={nf.format(L.imported)} />
              <MiniStat label="Pidieron la baja" value={nf.format(L.optedOut)} />
              <MiniStat label="Sin respuesta (turnos)" value={nf.format(R.unanswered)} alert={R.unanswered > 0} />
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
