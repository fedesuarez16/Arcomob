// Tipos del CRM (chats, campañas, seguimientos). Sin dependencias de servidor: importable desde el cliente.

export type MessageDirection = 'in' | 'out'
export type MessageSender = 'cliente' | 'bot' | 'humano' | 'campana' | 'seguimiento'

export type Message = {
  id: string
  lead_id: string | null
  phone_number: string
  direction: MessageDirection
  sender: MessageSender
  body: string
  message_type: string
  wamid: string | null
  status: 'recibido' | 'enviado' | 'fallido'
  error: string | null
  campaign_id: string | null
  followup_rule_id: string | null
  created_at: string
}

export type Conversation = {
  lead_id: string
  phone_number: string
  customer_name: string | null
  status: string
  qualification: string
  opted_out: boolean
  last_inbound_at: string | null
  last_body: string
  last_message_type: string
  last_direction: MessageDirection
  last_sender: MessageSender
  last_at: string
}

export const CAMPAIGN_STATUSES = ['borrador', 'activa', 'pausada', 'finalizada'] as const
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number]

export type Campaign = {
  id: string
  name: string
  status: CampaignStatus
  daily_limit: number
  send_days: number[]
  window_start: string
  window_end: string
  timezone: string
  created_at: string
  updated_at: string
}

export type CampaignStats = {
  campaign_id: string
  total: number
  activos: number
  respondieron: number
  completados: number
  fallidos: number
  enviados: number
}

export type CampaignStep = {
  id: string
  campaign_id: string
  position: number
  wait_days: number
  template_name: string
  template_language: string
  variables: string[]
  preview: string | null
  header_image_url: string | null
}

export type CampaignContactStatus = 'pendiente' | 'en_curso' | 'respondio' | 'completado' | 'fallido' | 'baja'

export type CampaignContact = {
  id: string
  campaign_id: string
  lead_id: string
  status: CampaignContactStatus
  current_step: number
  next_send_at: string | null
  last_sent_at: string | null
  replied_at: string | null
  error: string | null
  created_at: string
  lead: { id: string; phone_number: string; customer_name: string | null; opted_out: boolean } | null
}

export type FollowupRule = {
  id: string
  name: string
  active: boolean
  inactivity_hours: number
  template_name: string
  template_language: string
  variables: string[]
  preview: string | null
  header_image_url: string | null
  lead_statuses: string[]
  only_qualified: boolean
  send_days: number[]
  window_start: string
  window_end: string
  timezone: string
  created_at: string
}

export type Task = {
  id: string
  lead_id: string | null
  title: string
  notes: string | null
  due_at: string
  done_at: string | null
  created_at: string
  lead: { id: string; phone_number: string; customer_name: string | null } | null
}

// Plantilla aprobada de WhatsApp (YCloud), reducida a lo que usa el CRM.
export type WhatsAppTemplate = {
  name: string
  language: string
  category: string
  body: string
  variableCount: number
  hasImageHeader: boolean
  headerImageExample: string | null
}

// Plantilla con su estado de revisión de Meta (pantalla "Plantillas").
export type ManagedTemplate = WhatsAppTemplate & {
  status: string
  reason: string | null
  header: string | null
  footer: string | null
  buttons: string[]
  updatedAt: string | null
}

// Lista de contactos armada a mano, para mandarle una campaña de una.
export type ContactList = {
  id: string
  name: string
  created_at: string
  member_count: number
}

export type ContactListMember = {
  lead_id: string
  note: string | null
  added_at: string
  lead: { id: string; phone_number: string; customer_name: string | null; status: string; opted_out: boolean } | null
}

export const WEEKDAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const
