import Link from 'next/link'
import { getLists } from '@/lib/crm/lists'
import type { ContactList } from '@/lib/crm/types'
import { ListIcon } from '../icons'
import { EmptyState, ErrorBox, PageTitle, cardClass, formatDate, tdClass, thClass } from '../ui'
import NewListButton from './NewListButton'

export const dynamic = 'force-dynamic'

export default async function ListsPage() {
  let lists: ContactList[] = []
  let error: string | null = null
  try {
    lists = await getLists()
  } catch (e) {
    console.error('CRM: no se pudieron cargar las listas', e)
    error = 'No se pudieron cargar las listas. ¿Corriste la migración de listas en Supabase?'
  }

  return (
    <>
      <PageTitle title="Listas" subtitle="Grupos de contactos armados a mano. Elegí una lista y mandale una plantilla.">
        <NewListButton />
      </PageTitle>

      {error ? (
        <ErrorBox message={error} />
      ) : lists.length === 0 ? (
        <EmptyState title="Todavía no hay listas">
          <p>Creá una lista, pegá los contactos (nombre – teléfono – nota) y mandale una plantilla.</p>
          <div className="mt-5">
            <NewListButton label="Crear mi primera lista" />
          </div>
        </EmptyState>
      ) : (
        <div className={`${cardClass} overflow-hidden`}>
          <table className="min-w-full divide-y divide-neutral-100 text-sm">
            <thead className="bg-neutral-50/80">
              <tr>
                <th className={thClass}>Lista</th>
                <th className={`${thClass} text-right`}>Contactos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {lists.map((l) => (
                <tr key={l.id} className="transition-colors hover:bg-neutral-50/70">
                  <td className={tdClass}>
                    <Link href={`/crm/listas/${l.id}`} className="group flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-500">
                        <ListIcon className="h-[18px] w-[18px]" />
                      </span>
                      <span>
                        <span className="block font-semibold text-neutral-900 group-hover:text-brand-600">{l.name}</span>
                        <span className="text-xs text-neutral-400">Creada {formatDate(l.created_at)}</span>
                      </span>
                    </Link>
                  </td>
                  <td className={`${tdClass} text-right tabular-nums text-neutral-700`}>{l.member_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
