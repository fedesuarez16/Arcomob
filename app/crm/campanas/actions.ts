'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { toResult, UserError } from '@/lib/crm/action-result'
import {
  createCampaign,
  deleteCampaign,
  enrollLeadIds,
  enrollLeads,
  getCampaign,
  removeCampaignContact,
  replaceSteps,
  updateCampaign,
} from '@/lib/crm/repository'
import { countEnrollableLeads, searchEnrollableLeads } from '@/lib/leads/repository'
import { isLeadStatus, type LeadCategory, type LeadQualification } from '@/lib/leads/types'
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

const QUALIFICATIONS: LeadQualification[] = ['pedido_nuevo', 'otro', 'importado']
const CATEGORIES: LeadCategory[] = ['revestimiento', 'moldura', 'ambos']

// 'todos' = sin filtro (null); cualquier otro valor tiene que ser válido.
function filterValue(value: string, isValid: (v: string) => boolean): string | null {
  if (value === 'todos') return null
  if (!isValid(value)) throw new UserError('Filtro inválido.')
  return value
}

function refresh(id?: string) {
  revalidatePath('/crm/campanas')
  if (id) revalidatePath(`/crm/campanas/${id}`)
}

// Form action (input `required` en el HTML): un error acá es un bug, no una validación de usuario.
export async function createCampaignAction(formData: FormData) {
  const campaign = await createCampaign(cleanText(formData.get('name'), 'el nombre', 120))
  refresh()
  redirect(`/crm/campanas/${campaign.id}?tab=secuencia`)
}

export async function deleteCampaignAction(id: string) {
  const result = await toResult(() => deleteCampaign(assertUuid(id, 'Campaña')))
  if (!result.ok) return result
  refresh()
  redirect('/crm/campanas')
}

export async function renameCampaign(id: string, name: string) {
  return toResult(async () => {
    await updateCampaign(assertUuid(id, 'Campaña'), { name: cleanText(name, 'el nombre', 120) })
    refresh(id)
    return null
  })
}

export async function setCampaignStatus(id: string, status: 'activa' | 'pausada') {
  return toResult(async () => {
    assertUuid(id, 'Campaña')
    if (status !== 'activa' && status !== 'pausada') throw new UserError('Estado inválido.')
    if (status === 'activa') {
      const data = await getCampaign(id)
      if (!data) throw new UserError('La campaña no existe.')
      if (!data.steps.length) throw new UserError('Agregá al menos un paso a la secuencia antes de activarla.')
      if (!data.contacts.some((c) => c.status === 'pendiente' || c.status === 'en_curso')) {
        throw new UserError('No hay contactos pendientes: agregá contactos antes de activarla.')
      }
    }
    await updateCampaign(id, { status })
    refresh(id)
    return null
  })
}

export async function saveSteps(
  id: string,
  steps: {
    wait_days: number
    template_name: string
    template_language: string
    variables: string[]
    preview: string
    header_image_url: string | null
  }[],
) {
  return toResult(async () => {
    assertUuid(id, 'Campaña')
    if (!Array.isArray(steps) || steps.length > 10) throw new UserError('La secuencia admite hasta 10 pasos.')
    const clean = steps.map((s, position) => {
      const ref = templateRef(s.template_name, s.template_language)
      return {
        position,
        wait_days: position === 0 ? 0 : intInRange(s.wait_days, 'La espera', 1, 60),
        template_name: ref.name,
        template_language: ref.language,
        variables: variablesList(s.variables),
        preview: optionalText(s.preview),
        header_image_url: optionalImageUrl(s.header_image_url),
      }
    })
    await replaceSteps(id, clean)
    refresh(id)
    return null
  })
}

export async function saveSchedule(
  id: string,
  schedule: { daily_limit: number; send_days: number[]; window_start: string; window_end: string },
) {
  return toResult(async () => {
    assertUuid(id, 'Campaña')
    const window_start = timeOfDay(schedule.window_start, 'Hora de inicio')
    const window_end = timeOfDay(schedule.window_end, 'Hora de fin')
    if (window_start >= window_end) throw new UserError('La hora de inicio tiene que ser anterior a la de fin.')
    await updateCampaign(id, {
      daily_limit: intInRange(schedule.daily_limit, 'El límite diario', 1, 1000),
      send_days: weekdays(schedule.send_days),
      window_start,
      window_end,
    })
    refresh(id)
    return null
  })
}

export async function enrollAction(id: string, filter: { qualification: string; status: string; category: string }) {
  return toResult(async () => {
    assertUuid(id, 'Campaña')
    const added = await enrollLeads(id, {
      qualification: filterValue(filter.qualification, (v) => (QUALIFICATIONS as string[]).includes(v)),
      status: filterValue(filter.status, isLeadStatus),
      category: filterValue(filter.category, (v) => (CATEGORIES as string[]).includes(v)),
    })
    refresh(id)
    return added
  })
}

export async function removeContactAction(id: string, contactId: string) {
  return toResult(async () => {
    await removeCampaignContact(assertUuid(id, 'Campaña'), assertUuid(contactId, 'Contacto'))
    refresh(id)
    return null
  })
}

export async function countEnrollableAction(filter: { qualification: string; status: string; category: string }) {
  return toResult(() =>
    countEnrollableLeads({
      qualification: filterValue(filter.qualification, (v) => (QUALIFICATIONS as string[]).includes(v)),
      status: filterValue(filter.status, isLeadStatus),
      category: filterValue(filter.category, (v) => (CATEGORIES as string[]).includes(v)),
    }),
  )
}

function enrollFilter(filter: { qualification: string; status: string; category: string; search?: string }) {
  return {
    qualification: filterValue(filter.qualification, (v) => (QUALIFICATIONS as string[]).includes(v)),
    status: filterValue(filter.status, isLeadStatus),
    category: filterValue(filter.category, (v) => (CATEGORIES as string[]).includes(v)),
    search: typeof filter.search === 'string' && filter.search.trim() ? filter.search.trim().slice(0, 60) : null,
  }
}

export async function searchEnrollableAction(
  filter: { qualification: string; status: string; category: string; search: string },
  offset: number,
) {
  return toResult(() => searchEnrollableLeads(enrollFilter(filter), intInRange(offset, 'La página', 0, 100000)))
}

export async function enrollSelectedAction(id: string, leadIds: string[]) {
  return toResult(async () => {
    assertUuid(id, 'Campaña')
    if (!Array.isArray(leadIds) || leadIds.length === 0) throw new UserError('Elegí al menos un contacto.')
    if (leadIds.length > 1000) throw new UserError('Podés agregar hasta 1000 contactos por vez a mano. Para más, usá "todos los que cumplen los filtros".')
    const added = await enrollLeadIds(id, leadIds.map((l) => assertUuid(l, 'Lead')))
    refresh(id)
    return added
  })
}
