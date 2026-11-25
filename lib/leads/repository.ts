// Acceso a la tabla `leads` de Supabase vía PostgREST.
// SOLO servidor: usa la service_role key, que ignora RLS. Nunca importar desde un componente cliente.
import { q, supabaseFetch, supabaseJson } from '@/lib/supabase/rest'
import type { Lead, LeadStatus, LeadTemperature } from './types'

// Los leads con prefijo `test-` vienen del "Chat de Prueba" de n8n: no son clientes reales.
const TEST_LEAD_FILTER = 'phone_number=not.like.test-*'

// PostgREST de Supabase devuelve como máximo 1000 filas por pedido: hay que paginar.
const PAGE = 1000
const MAX_ROWS = 20000

function rangeFilter(range: { from: Date | null; to: Date }) {
  const from = range.from ? `&created_at=gte.${q(range.from.toISOString())}` : ''
  return `${from}&created_at=lt.${q(range.to.toISOString())}`
}

export async function getLeads(range: { from: Date | null; to: Date }): Promise<Lead[]> {
  const leads: Lead[] = []
  for (let offset = 0; offset < MAX_ROWS; offset += PAGE) {
    const page = await supabaseJson<Lead[]>(
      `leads?select=*&${TEST_LEAD_FILTER}${rangeFilter(range)}&order=created_at.desc,id.asc&limit=${PAGE}&offset=${offset}`,
    )
    leads.push(...page)
    if (page.length < PAGE) break
  }
  return leads
}

// Para la tabla: leads que se CREARON o que TUVIERON ACTIVIDAD dentro del rango.
// Así un lead viejo que vuelve a escribir aparece (y arriba, ver sortByActivity).
export async function getLeadsWithActivity(range: { from: Date | null; to: Date }): Promise<Lead[]> {
  const to = q(range.to.toISOString())
  const window = range.from
    ? `or=(and(created_at.gte.${q(range.from.toISOString())},created_at.lt.${to}),and(last_message_at.gte.${q(range.from.toISOString())},last_message_at.lt.${to}))`
    : `or=(created_at.lt.${to},last_message_at.lt.${to})`
  const leads: Lead[] = []
  for (let offset = 0; offset < MAX_ROWS; offset += PAGE) {
    const page = await supabaseJson<Lead[]>(
      `leads?select=*&${TEST_LEAD_FILTER}&${window}&order=last_message_at.desc.nullslast,created_at.desc,id.asc&limit=${PAGE}&offset=${offset}`,
    )
    leads.push(...page)
    if (page.length < PAGE) break
  }
  return leads
}

export type EnrollFilter = { qualification: string | null; status: string | null; category: string | null; search: string | null }

export type EnrollCandidate = Pick<
  Lead,
  'id' | 'phone_number' | 'customer_name' | 'qualification' | 'status' | 'category' | 'created_at'
>

// Lista paginada para elegir contactos a mano en "Agregar contactos", con el total que cumple los filtros.
export async function searchEnrollableLeads(filter: EnrollFilter, offset: number, limit = 50) {
  const parts = [
    `leads?select=id,phone_number,customer_name,qualification,status,category,created_at&${TEST_LEAD_FILTER}&opted_out=eq.false`,
  ]
  if (filter.qualification) parts.push(`qualification=eq.${q(filter.qualification)}`)
  if (filter.status) parts.push(`status=eq.${q(filter.status)}`)
  if (filter.category) parts.push(`category=eq.${q(filter.category)}`)
  if (filter.search) {
    const like = q(`*${filter.search.replace(/[*,()]/g, '')}*`)
    parts.push(`or=(customer_name.ilike.${like},phone_number.ilike.${like})`)
  }
  parts.push(`order=created_at.desc,id.asc&limit=${limit}&offset=${offset}`)
  const res = await supabaseFetch(parts.join('&'), { headers: { Prefer: 'count=exact' } })
  const total = Number(res.headers.get('content-range')?.split('/')[1] ?? 0)
  return { rows: (await res.json()) as EnrollCandidate[], total }
}

// Cuántos leads cumplen los filtros de "Agregar contactos" de una campaña (mismos criterios que enroll_leads).
export async function countEnrollableLeads(filter: { qualification: string | null; status: string | null; category: string | null }) {
  const parts = [`leads?select=id&${TEST_LEAD_FILTER}&opted_out=eq.false&limit=1`]
  if (filter.qualification) parts.push(`qualification=eq.${q(filter.qualification)}`)
  if (filter.status) parts.push(`status=eq.${q(filter.status)}`)
  if (filter.category) parts.push(`category=eq.${q(filter.category)}`)
  const res = await supabaseFetch(parts.join('&'), { headers: { Prefer: 'count=exact' } })
  return Number(res.headers.get('content-range')?.split('/')[1] ?? 0)
}

// Cuenta los que ENTRARON por WhatsApp (sin los importados de YCloud, que llegan todos el mismo día).
export async function countInboundLeads(range: { from: Date | null; to: Date }): Promise<number> {
  const res = await supabaseFetch(`leads?select=id&${TEST_LEAD_FILTER}&qualification=neq.importado${rangeFilter(range)}&limit=1`, {
    headers: { Prefer: 'count=exact' },
  })
  return Number(res.headers.get('content-range')?.split('/')[1] ?? 0)
}

export async function getLead(id: string): Promise<Lead | null> {
  const rows = await supabaseJson<Lead[]>(`leads?select=*&id=eq.${q(id)}&limit=1`)
  return rows[0] ?? null
}

export async function updateLeadStatus(id: string, status: LeadStatus): Promise<void> {
  await supabaseFetch(`leads?id=eq.${q(id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status }),
  })
}

export async function updateLeadTemperature(id: string, temperature: LeadTemperature): Promise<void> {
  await supabaseFetch(`leads?id=eq.${q(id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ temperature }),
  })
}
