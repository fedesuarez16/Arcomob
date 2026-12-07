'use server'

import { revalidatePath } from 'next/cache'
import { toResult, UserError } from '@/lib/crm/action-result'
import {
  createTask,
  deleteFollowupRule,
  deleteTask,
  searchLeadsForPicker,
  setTaskDone,
  upsertFollowupRule,
} from '@/lib/crm/repository'
import { LEAD_STATUSES } from '@/lib/leads/types'
import {
  assertUuid,
  cleanText,
  intInRange,
  optionalText,
  optionalImageUrl,
  templateRef,
  timeOfDay,
  variablesList,
  weekdays,
} from '@/lib/crm/validation'

// Protegidas por middleware.ts: los server actions hacen POST a /crm/...

const refresh = () => revalidatePath('/crm/seguimientos')

// <input type="datetime-local"> manda hora local sin zona. Argentina es UTC-3 fijo (sin horario de verano).
const LOCAL_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

export async function createTaskAction(input: { leadId: string | null; title: string; notes: string; dueAt: string }) {
  return toResult(async () => {
    if (!LOCAL_DATETIME_RE.test(input.dueAt)) throw new UserError('Fecha inválida.')
    await createTask({
      lead_id: input.leadId ? assertUuid(input.leadId, 'Lead') : null,
      title: cleanText(input.title, 'el título', 200),
      notes: optionalText(input.notes, 2000),
      due_at: new Date(`${input.dueAt}:00-03:00`).toISOString(),
    })
    refresh()
    return null
  })
}

export async function toggleTaskAction(id: string, done: boolean) {
  return toResult(async () => {
    await setTaskDone(assertUuid(id, 'Tarea'), Boolean(done))
    refresh()
    return null
  })
}

export async function deleteTaskAction(id: string) {
  return toResult(async () => {
    await deleteTask(assertUuid(id, 'Tarea'))
    refresh()
    return null
  })
}

export async function searchLeadsAction(term: string) {
  return toResult(async () => {
    const clean = typeof term === 'string' ? term.trim().slice(0, 60) : ''
    return clean.length < 2 ? [] : searchLeadsForPicker(clean)
  })
}

export type RuleInput = {
  id?: string
  name: string
  inactivity_hours: number
  template_name: string
  template_language: string
  variables: string[]
  preview: string
  header_image_url: string | null
  lead_statuses: string[]
  only_qualified: boolean
  send_days: number[]
  window_start: string
  window_end: string
}

export async function saveRuleAction(input: RuleInput) {
  return toResult(async () => {
    const ref = templateRef(input.template_name, input.template_language)
    const statuses = Array.isArray(input.lead_statuses)
      ? input.lead_statuses.filter((s) => (LEAD_STATUSES as readonly string[]).includes(s))
      : []
    if (!statuses.length) throw new UserError('Elegí al menos un estado de lead.')
    const window_start = timeOfDay(input.window_start, 'Hora de inicio')
    const window_end = timeOfDay(input.window_end, 'Hora de fin')
    if (window_start >= window_end) throw new UserError('La hora de inicio tiene que ser anterior a la de fin.')

    await upsertFollowupRule({
      id: input.id ? assertUuid(input.id, 'Regla') : undefined,
      name: cleanText(input.name, 'el nombre', 120),
      inactivity_hours: intInRange(input.inactivity_hours, 'Las horas de inactividad', 1, 24 * 60),
      template_name: ref.name,
      template_language: ref.language,
      variables: variablesList(input.variables),
      preview: optionalText(input.preview),
      header_image_url: optionalImageUrl(input.header_image_url),
      lead_statuses: statuses,
      only_qualified: Boolean(input.only_qualified),
      send_days: weekdays(input.send_days),
      window_start,
      window_end,
    })
    refresh()
    return null
  })
}

export async function toggleRuleAction(id: string, active: boolean) {
  return toResult(async () => {
    await upsertFollowupRule({ id: assertUuid(id, 'Regla'), active: Boolean(active) })
    refresh()
    return null
  })
}

export async function deleteRuleAction(id: string) {
  return toResult(async () => {
    await deleteFollowupRule(assertUuid(id, 'Regla'))
    refresh()
    return null
  })
}
