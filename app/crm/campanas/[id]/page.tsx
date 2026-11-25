import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getCampaign, getCampaignSends } from '@/lib/crm/repository'
import { resolveRange } from '@/lib/crm/dates'
import { WEEKDAY_LABELS } from '@/lib/crm/types'
import { ArrowLeftIcon } from '../../icons'
import { loadTemplates } from '../../templates'
import DateRangeFilter from '../../DateRangeFilter'
import { Badge, ErrorBox, cardClass, percent } from '../../ui'
import { CAMPAIGN_STATUS_STYLE } from '../status'
import CampaignActions from './CampaignActions'
import CampaignCharts from './CampaignCharts'
import LaunchChecklist from './LaunchChecklist'
import ContactsPanel from './ContactsPanel'
import ScheduleForm from './ScheduleForm'
import SequenceEditor from './SequenceEditor'

export const dynamic = 'force-dynamic'

const TABS = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'secuencia', label: 'Secuencia' },
  { id: 'contactos', label: 'Contactos' },
  { id: 'programacion', label: 'Programación' },
] as const
type TabId = (typeof TABS)[number]['id']

export default async function CampaignPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { tab?: string; rango?: string; desde?: string; hasta?: string }
}) {
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound()

  let data: Awaited<ReturnType<typeof getCampaign>> = null
  try {
    data = await getCampaign(params.id)
  } catch (e) {
    console.error('CRM: no se pudo cargar la campaña', e)
    return <ErrorBox message="No se pudo cargar la campaña." />
  }
  if (!data) notFound()

  const { campaign, steps, contacts, stats } = data
  // Un borrador abre en la secuencia (lo primero que hay que armar); una campaña en marcha, en el resumen.
  const defaultTab: TabId = campaign.status === 'borrador' ? 'secuencia' : 'resumen'
  const tab: TabId = TABS.some((t) => t.id === searchParams.tab) ? (searchParams.tab as TabId) : defaultTab
  const pendingContacts = contacts.filter((c) => c.status === 'pendiente' || c.status === 'en_curso').length
  const range = resolveRange(searchParams)
  const sends = tab === 'resumen' ? await getCampaignSends(campaign.id, range).catch(() => []) : []
  const { templates, templatesError } = tab === 'secuencia' ? await loadTemplates() : { templates: [], templatesError: null }
  const total = stats?.total ?? 0

  return (
    <>
      <Link href="/crm/campanas" className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-neutral-900">
        <ArrowLeftIcon className="h-4 w-4" />
        Campañas
      </Link>

      <div className="mb-6 mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{campaign.name}</h1>
            <Badge className={`capitalize ${CAMPAIGN_STATUS_STYLE[campaign.status]}`}>
              {campaign.status === 'activa' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
              {campaign.status}
            </Badge>
          </div>
          <p className="mt-1.5 text-sm text-neutral-500">
            {steps.length} {steps.length === 1 ? 'paso' : 'pasos'} · hasta {campaign.daily_limit} mensajes por día ·{' '}
            {campaign.send_days.map((d) => WEEKDAY_LABELS[d]).join(', ')} de {campaign.window_start.slice(0, 5)} a{' '}
            {campaign.window_end.slice(0, 5)}
          </p>
        </div>
        <CampaignActions campaign={campaign} ready={steps.length > 0 && pendingContacts > 0} />
      </div>

      {campaign.status === 'borrador' && (
        <LaunchChecklist campaign={campaign} stepsCount={steps.length} pendingContacts={pendingContacts} currentTab={tab} />
      )}

      <nav className="mb-6 inline-flex gap-1 rounded-lg bg-white p-0.5 ring-1 ring-neutral-200">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/crm/campanas/${campaign.id}?tab=${t.id}`}
            className={`rounded-md px-4 py-2 text-sm font-medium transition ${
              tab === t.id ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900'
            }`}
          >
            {t.label}
            {t.id === 'contactos' && (
              <span className="ml-1.5 rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500">{total}</span>
            )}
          </Link>
        ))}
      </nav>

      {tab === 'resumen' && (
        <div className="space-y-6">
          <DateRangeFilter range={range} />
          <CampaignCharts sends={sends} contacts={contacts} stats={stats} range={range} />

          <section className={`${cardClass} p-6`}>
            <h2 className="text-base font-semibold text-neutral-900">Rendimiento por paso</h2>
            <p className="mb-5 text-sm text-neutral-500">Cuántos recibieron cada paso y cuántos respondieron después de ese paso.</p>
            {steps.length === 0 ? (
              <p className="text-sm text-neutral-400">La secuencia está vacía.</p>
            ) : (
              <ol className="space-y-5">
                {steps.map((step, i) => {
                  const reached = contacts.filter((c) => c.current_step > i).length
                  const repliedAfter = contacts.filter((c) => c.status === 'respondio' && c.current_step === i + 1).length
                  return (
                    <li key={step.id} className="flex gap-4">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700 ring-1 ring-inset ring-brand-100">
                        {i + 1}
                      </span>
                      <div className="flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                          <span className="font-mono text-xs text-neutral-700">{step.template_name}</span>
                          <span className="text-neutral-500">
                            <strong className="text-neutral-900">{reached}</strong> enviados ·{' '}
                            <strong className="text-neutral-700">{repliedAfter}</strong> respuestas ({percent(repliedAfter, reached)})
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100">
                          <div className="h-full rounded-full bg-neutral-900" style={{ width: total ? `${(reached / total) * 100}%` : 0 }} />
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>
      )}

      {tab === 'contactos' && <ContactsPanel campaignId={campaign.id} contacts={contacts} stepsCount={steps.length} />}
      {tab === 'secuencia' && (
        <SequenceEditor campaignId={campaign.id} initialSteps={steps} templates={templates} templatesError={templatesError} />
      )}
      {tab === 'programacion' && <ScheduleForm campaign={campaign} />}
    </>
  )
}
