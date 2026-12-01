import Link from 'next/link'
import { listTemplatesWithStatus } from '@/lib/crm/ycloud'
import type { ManagedTemplate } from '@/lib/crm/types'
import AutoRefresh from '../chats/AutoRefresh'
import { PlusIcon } from '../icons'
import { ErrorBox, PageTitle, buttonClass } from '../ui'
import TemplatesList from './TemplatesList'

export const dynamic = 'force-dynamic'

export default async function TemplatesPage({ searchParams }: { searchParams: { enviada?: string } }) {
  let templates: ManagedTemplate[] = []
  let error: string | null = null
  try {
    templates = await listTemplatesWithStatus()
  } catch (e) {
    console.error('CRM: no se pudieron cargar las plantillas', e)
    error = 'No se pudieron cargar las plantillas de YCloud. Revisá YCLOUD_API_KEY.'
  }
  const hasPending = templates.some((t) => t.status === 'PENDING' || t.status === 'IN_APPEAL')

  return (
    <>
      <PageTitle title="Plantillas" subtitle="Mensajes aprobados por Meta para escribirle primero a un cliente (campañas y seguimientos).">
        <Link href="/crm/plantillas/nueva" className={buttonClass}>
          <PlusIcon className="h-4 w-4" />
          Nueva plantilla
        </Link>
      </PageTitle>

      {searchParams.enviada && (
        <div className="mb-6 rounded-xl bg-neutral-900 px-5 py-4 text-sm text-white">
          <strong className="font-mono">{searchParams.enviada}</strong> se mandó a revisión de Meta. Esta página se actualiza sola:
          cuando la aprueben vas a poder usarla en tus campañas.
        </div>
      )}

      {error ? <ErrorBox message={error} /> : <TemplatesList templates={templates} />}
      {hasPending && <AutoRefresh seconds={30} />}
    </>
  )
}
