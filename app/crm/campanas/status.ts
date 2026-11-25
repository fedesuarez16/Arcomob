import type { CampaignContactStatus, CampaignStatus } from '@/lib/crm/types'
import { TONE } from '../ui'

// Solo grises y el rojo de la marca: rojo = en marcha / pide atención, negro = terminado.
export const CAMPAIGN_STATUS_STYLE: Record<CampaignStatus, string> = {
  borrador: TONE.soft,
  activa: TONE.red,
  pausada: TONE.neutral,
  finalizada: TONE.dark,
}

export const CONTACT_STATUS_LABEL: Record<CampaignContactStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  respondio: 'Respondió',
  completado: 'Completado',
  fallido: 'Falló',
  baja: 'Baja',
}

export const CONTACT_STATUS_STYLE: Record<CampaignContactStatus, string> = {
  pendiente: TONE.soft,
  en_curso: TONE.neutral,
  respondio: TONE.solidRed,
  completado: TONE.dark,
  fallido: TONE.red,
  baja: TONE.muted,
}
