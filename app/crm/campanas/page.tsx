import Link from 'next/link'
import { getCampaignsWithStats } from '@/lib/crm/repository'
import type { Campaign, CampaignStats } from '@/lib/crm/types'
import { MegaphoneIcon } from '../icons'
import { Badge, EmptyState, ErrorBox, PageTitle, cardClass, formatDate, percent, tdClass, thClass } from '../ui'
import NewCampaignButton from './NewCampaignButton'
import { CAMPAIGN_STATUS_STYLE } from './status'

export const dynamic = 'force-dynamic'

export default async function CampaignsPage() {
  let campaigns: (Campaign & { stats: CampaignStats | null })[] = []
  let error: string | null = null
  try {
    campaigns = await getCampaignsWithStats()
  } catch (e) {
    console.error('CRM: no se pudieron cargar las campañas', e)
    error = 'No se pudieron cargar las campañas. ¿Corriste la migración del CRM en Supabase?'
  }

  return (
    <>
      <PageTitle title="Campañas" subtitle="Secuencias de plantillas de WhatsApp. Si el contacto responde, la secuencia se corta sola.">
        <NewCampaignButton />
      </PageTitle>

      {error ? (
        <ErrorBox message={error} />
      ) : campaigns.length === 0 ? (
        <EmptyState title="Todavía no hay campañas">
          <p>Creá una, armá la secuencia con plantillas aprobadas, sumá contactos y lanzala.</p>
          <div className="mt-5">
            <NewCampaignButton label="Crear mi primera campaña" />
          </div>
        </EmptyState>
      ) : (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-neutral-100 text-sm">
              <thead className="bg-neutral-50/80">
                <tr>
                  <th className={thClass}>Campaña</th>
                  <th className={thClass}>Estado</th>
                  <th className={thClass}>Progreso</th>
                  <th className={`${thClass} text-right`}>Contactos</th>
                  <th className={`${thClass} text-right`}>Enviados</th>
                  <th className={`${thClass} text-right`}>Respuestas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {campaigns.map((c) => {
                  const s = c.stats
                  const total = s?.total ?? 0
                  const done = total - (s?.activos ?? 0)
                  return (
                    <tr key={c.id} className="transition-colors hover:bg-neutral-50/70">
                      <td className={tdClass}>
                        <Link href={`/crm/campanas/${c.id}`} className="group flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-500">
                            <MegaphoneIcon className="h-[18px] w-[18px]" />
                          </span>
                          <span>
                            <span className="block font-semibold text-neutral-900 group-hover:text-brand-600">{c.name}</span>
                            <span className="text-xs text-neutral-400">Creada {formatDate(c.created_at)}</span>
                          </span>
                        </Link>
                      </td>
                      <td className={tdClass}>
                        <Badge className={`capitalize ${CAMPAIGN_STATUS_STYLE[c.status]}`}>
                          {c.status === 'activa' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
                          {c.status}
                        </Badge>
                      </td>
                      <td className={`${tdClass} w-56`}>
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100">
                            <div className="h-full rounded-full bg-neutral-900" style={{ width: total ? `${(done / total) * 100}%` : 0 }} />
                          </div>
                          <span className="w-9 text-right text-xs tabular-nums text-neutral-500">{percent(done, total)}</span>
                        </div>
                      </td>
                      <td className={`${tdClass} text-right tabular-nums text-neutral-700`}>{total}</td>
                      <td className={`${tdClass} text-right tabular-nums text-neutral-700`}>{s?.enviados ?? 0}</td>
                      <td className={`${tdClass} text-right tabular-nums`}>
                        <span className="font-semibold text-neutral-900">{s?.respondieron ?? 0}</span>
                        <span className="ml-1.5 text-xs text-neutral-600">{percent(s?.respondieron ?? 0, total)}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
