'use server'

import { revalidatePath } from 'next/cache'
import { toResult, UserError } from '@/lib/crm/action-result'
import { parseContactLines } from '@/lib/crm/contact-import'
import { addContactsToList, addLeadIdsToList, createList, deleteList, getListLeadIds, removeListMember } from '@/lib/crm/lists'
import { createCampaign, enrollLeadIds } from '@/lib/crm/repository'
import { assertUuid, cleanText } from '@/lib/crm/validation'

// Protegidas por middleware.ts: los server actions hacen POST a /crm/...

const MAX_IMPORT_LINES = 2000

function refresh(id?: string) {
  revalidatePath('/crm/listas')
  if (id) revalidatePath(`/crm/listas/${id}`)
}

export async function createListAction(name: string) {
  return toResult(async () => {
    try {
      const list = await createList(cleanText(name, 'el nombre', 120))
      refresh()
      return list.id
    } catch (e) {
      if (e instanceof Error && e.message.includes('23505')) throw new UserError('Ya existe una lista con ese nombre.')
      throw e
    }
  })
}

export async function deleteListAction(id: string) {
  return toResult(async () => {
    await deleteList(assertUuid(id, 'Lista'))
    refresh()
    return null
  })
}

export async function importContactsAction(id: string, text: string) {
  return toResult(async () => {
    assertUuid(id, 'Lista')
    if (typeof text !== 'string' || !text.trim()) throw new UserError('Pegá al menos un contacto.')
    const lines = text.split(/\r?\n/)
    if (lines.length > MAX_IMPORT_LINES) throw new UserError(`Podés pegar hasta ${MAX_IMPORT_LINES} líneas por vez.`)
    const { contacts, invalid } = parseContactLines(text.slice(0, 500_000))
    if (!contacts.length) throw new UserError('No encontré ningún teléfono válido.')
    const result = await addContactsToList(
      id,
      contacts.map((c) => ({ phone: c.phone, name: c.name?.slice(0, 120) ?? null, note: c.note?.slice(0, 500) ?? null })),
    )
    refresh(id)
    return { ...result, invalid: invalid.slice(0, 50) }
  })
}

export async function addLeadsAction(id: string, leadIds: string[]) {
  return toResult(async () => {
    assertUuid(id, 'Lista')
    if (!Array.isArray(leadIds) || leadIds.length === 0) throw new UserError('Elegí al menos un contacto.')
    if (leadIds.length > 1000) throw new UserError('Podés agregar hasta 1000 contactos por vez.')
    const added = await addLeadIdsToList(id, leadIds.map((l) => assertUuid(l, 'Lead')))
    refresh(id)
    return added
  })
}

export async function removeMemberAction(id: string, leadId: string) {
  return toResult(async () => {
    await removeListMember(assertUuid(id, 'Lista'), assertUuid(leadId, 'Contacto'))
    refresh(id)
    return null
  })
}

// "Enviar plantilla a la lista": inscribe a todos en una campaña (nueva o existente).
// La plantilla, el horario y el lanzamiento se configuran en la campaña, con el mismo motor de envíos.
export async function sendListToCampaignAction(id: string, target: { campaignId: string | null; newName: string | null }) {
  return toResult(async () => {
    const leadIds = await getListLeadIds(assertUuid(id, 'Lista'))
    if (!leadIds.length) throw new UserError('La lista está vacía.')
    const campaignId = target.campaignId
      ? assertUuid(target.campaignId, 'Campaña')
      : (await createCampaign(cleanText(target.newName, 'el nombre de la campaña', 120))).id
    const added = await enrollLeadIds(campaignId, leadIds)
    revalidatePath('/crm/campanas')
    revalidatePath(`/crm/campanas/${campaignId}`)
    return { campaignId, added, skipped: leadIds.length - added }
  })
}
