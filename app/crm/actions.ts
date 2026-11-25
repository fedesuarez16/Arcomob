'use server'

import { revalidatePath } from 'next/cache'
import { updateLeadStatus, updateLeadTemperature } from '@/lib/leads/repository'
import { isLeadStatus, isLeadTemperature } from '@/lib/leads/types'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Protegida por middleware.ts: los server actions hacen POST a /crm.
export async function changeLeadStatus(id: string, status: string) {
  if (!UUID_RE.test(id)) throw new Error('ID de lead inválido.')
  if (!isLeadStatus(status)) throw new Error('Estado inválido.')
  await updateLeadStatus(id, status)
  revalidatePath('/crm')
}

export async function changeLeadTemperature(id: string, temperature: string) {
  if (!UUID_RE.test(id)) throw new Error('ID de lead inválido.')
  if (!isLeadTemperature(temperature)) throw new Error('Temperatura inválida.')
  await updateLeadTemperature(id, temperature)
  revalidatePath('/crm')
}
