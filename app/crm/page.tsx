import { createdWithin, sortByActivity } from '@/lib/leads/activity'
import { countInboundLeads, getLeadsWithActivity } from '@/lib/leads/repository'
import type { Lead } from '@/lib/leads/types'
import { previousRange, resolveRange } from '@/lib/crm/dates'
import DateRangeFilter from './DateRangeFilter'
import LeadsCharts from './LeadsCharts'
import LeadsTable from './LeadsTable'
import { ErrorBox, PageTitle } from './ui'

export const dynamic = 'force-dynamic'

export default async function CrmPage({
  searchParams,
}: {
  searchParams: { rango?: string; desde?: string; hasta?: string }
}) {
  const range = resolveRange(searchParams)
  const prev = previousRange(range)
  let leads: Lead[] = []
  let previousInbound: number | null = null
  let error: string | null = null

  try {
    ;[leads, previousInbound] = await Promise.all([getLeadsWithActivity(range), prev ? countInboundLeads(prev) : Promise.resolve(null)])
  } catch (e) {
    console.error('CRM: no se pudieron cargar los leads', e)
    error = 'No se pudieron cargar los leads. Revisá la conexión con Supabase.'
  }

  // Los gráficos miden los que ENTRARON en el período; la tabla muestra también a los que volvieron a escribir.
  const created = leads.filter((l) => createdWithin(l, range))
  const byActivity = sortByActivity(leads)

  return (
    <>
      <PageTitle title="Leads" subtitle="Contactos que entraron por WhatsApp, calificados por el agente.">
        <DateRangeFilter range={range} />
      </PageTitle>

      {error ? (
        <ErrorBox message={error} />
      ) : (
        <div className="space-y-6">
          <LeadsCharts leads={created} range={range} previousInbound={previousInbound} />
          <LeadsTable key={`${range.desde}-${range.hasta}`} leads={byActivity} />
        </div>
      )}
    </>
  )
}
