import Link from 'next/link'
import { WEEKDAY_LABELS, type Campaign } from '@/lib/crm/types'
import { cardClass } from '../../ui'

type Item = { tab: string; title: string; detail: string; done: boolean }

// Guía de armado mientras la campaña es borrador: qué falta y adónde ir para completarlo.
export default function LaunchChecklist({
  campaign,
  stepsCount,
  pendingContacts,
  currentTab,
}: {
  campaign: Campaign
  stepsCount: number
  pendingContacts: number
  currentTab: string
}) {
  const items: Item[] = [
    {
      tab: 'secuencia',
      title: 'Armá la secuencia',
      detail: stepsCount ? `${stepsCount} ${stepsCount === 1 ? 'paso' : 'pasos'}` : 'Elegí las plantillas a enviar',
      done: stepsCount > 0,
    },
    {
      tab: 'contactos',
      title: 'Agregá contactos',
      detail: pendingContacts ? `${pendingContacts.toLocaleString('es-AR')} listos para recibir` : 'Elegí a quién se le envía',
      done: pendingContacts > 0,
    },
    {
      tab: 'programacion',
      title: 'Revisá la programación',
      detail: `${campaign.send_days.map((d) => WEEKDAY_LABELS[d]).join(', ')} · ${campaign.window_start.slice(0, 5)}–${campaign.window_end.slice(0, 5)} · ${campaign.daily_limit}/día`,
      done: true,
    },
  ]
  const doneCount = items.filter((i) => i.done).length

  return (
    <section className={`${cardClass} mb-6 overflow-hidden`}>
      <div className="flex items-center justify-between gap-4 border-b border-neutral-100 px-5 py-3">
        <p className="text-sm font-semibold text-neutral-900">Configurá tu campaña</p>
        <div className="flex items-center gap-3">
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-neutral-100">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(doneCount / items.length) * 100}%` }} />
          </div>
          <span className="text-xs tabular-nums text-neutral-500">
            {doneCount}/{items.length}
          </span>
        </div>
      </div>
      <ol className="grid divide-y divide-neutral-100 md:grid-cols-3 md:divide-x md:divide-y-0">
        {items.map((item, i) => {
          const active = currentTab === item.tab
          return (
            <li key={item.tab}>
              <Link
                href={`/crm/campanas/${campaign.id}?tab=${item.tab}`}
                className={`flex items-start gap-3 px-5 py-4 transition ${active ? 'bg-neutral-50' : 'hover:bg-neutral-50'}`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    item.done ? 'bg-neutral-900 text-white' : active ? 'bg-brand-600 text-white' : 'bg-white text-neutral-400 ring-1 ring-inset ring-neutral-300'
                  }`}
                >
                  {item.done ? '✓' : i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-neutral-900">{item.title}</span>
                  <span className={`block truncate text-xs ${item.done ? 'text-neutral-500' : 'text-brand-600'}`}>{item.detail}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
