import { getLead } from '@/lib/leads/repository'
import { getFollowupRules, getFollowupSentCounts, getTasks } from '@/lib/crm/repository'
import type { FollowupRule, Task } from '@/lib/crm/types'
import { loadTemplates } from '../templates'
import { ErrorBox, PageTitle } from '../ui'
import FollowupRules from './FollowupRules'
import TaskBoard from './TaskBoard'

export const dynamic = 'force-dynamic'

export default async function FollowupsPage({ searchParams }: { searchParams: { lead?: string } }) {
  let tasks: Task[] = []
  let rules: FollowupRule[] = []
  let sentByRule: Record<string, number> = {}
  let error: string | null = null

  try {
    ;[tasks, rules, sentByRule] = await Promise.all([getTasks(), getFollowupRules(), getFollowupSentCounts()])
  } catch (e) {
    console.error('CRM: no se pudieron cargar los seguimientos', e)
    error = 'No se pudieron cargar los seguimientos. ¿Corriste la migración del CRM en Supabase?'
  }
  if (error) return <ErrorBox message={error} />

  const presetLead = /^[0-9a-f-]{36}$/i.test(searchParams.lead ?? '') ? await getLead(searchParams.lead!).catch(() => null) : null
  const { templates, templatesError } = await loadTemplates()

  return (
    <div className="space-y-10">
      <section>
        <PageTitle title="Tareas" subtitle="Recordatorios para vos o el equipo: llamar, mandar presupuesto, visitar obra." />
        <TaskBoard
          tasks={tasks}
          presetLead={presetLead ? { id: presetLead.id, phone_number: presetLead.phone_number, customer_name: presetLead.customer_name } : null}
        />
      </section>

      <section>
        <PageTitle
          title="Seguimientos automáticos"
          subtitle="Le escriben solos a quien dejó de responder. Se cortan en cuanto el cliente contesta."
        />
        <FollowupRules rules={rules} sentByRule={sentByRule} templates={templates} templatesError={templatesError} />
      </section>
    </div>
  )
}
