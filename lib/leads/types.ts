// Tipos y constantes de leads. Sin dependencias de servidor: se puede importar desde componentes cliente.

export const LEAD_STATUSES = ['nuevo', 'contactado', 'presupuestado', 'ganado', 'perdido'] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]

// Temperatura comercial, la marca el equipo a mano. Todos arrancan en 'frio' (default de la base).
export const LEAD_TEMPERATURES = ['frio', 'tibio', 'caliente'] as const
export type LeadTemperature = (typeof LEAD_TEMPERATURES)[number]

// importado = contacto traído desde YCloud, sin mensaje para calificar. El bot no le contesta.
export type LeadQualification = 'pedido_nuevo' | 'otro' | 'importado'
export type LeadCategory = 'revestimiento' | 'moldura' | 'ambos'

export type Lead = {
  id: string
  phone_number: string
  customer_name: string | null
  first_message: string | null
  last_message: string | null
  last_message_at: string | null
  message_count: number
  qualification: LeadQualification
  category: LeadCategory | null
  qualification_reason: string | null
  status: LeadStatus
  temperature: LeadTemperature
  notes: string | null
  source: 'whatsapp' | 'ycloud_import'
  // Columnas agregadas por la migración del CRM (supabase/migrations/20261124…).
  last_inbound_at: string | null
  last_outbound_at: string | null
  opted_out: boolean
  created_at: string
  updated_at: string
}

export function isLeadStatus(value: unknown): value is LeadStatus {
  return typeof value === 'string' && (LEAD_STATUSES as readonly string[]).includes(value)
}

export function isLeadTemperature(value: unknown): value is LeadTemperature {
  return typeof value === 'string' && (LEAD_TEMPERATURES as readonly string[]).includes(value)
}
