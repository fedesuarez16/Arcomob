// Listas de contactos (SOLO servidor: usa la service_role de Supabase).
import { q, supabaseFetch, supabaseJson } from '@/lib/supabase/rest'
import type { ImportedContact } from './contact-import'
import type { ContactList, ContactListMember } from './types'

const MINIMAL = { Prefer: 'return=minimal' }

type ListRow = { id: string; name: string; created_at: string; members: { count: number }[] }

export async function getLists(): Promise<ContactList[]> {
  const rows = await supabaseJson<ListRow[]>('contact_lists?select=id,name,created_at,members:contact_list_members(count)&order=created_at.desc')
  return rows.map(({ members, ...l }) => ({ ...l, member_count: members[0]?.count ?? 0 }))
}

export async function getList(id: string): Promise<{ list: ContactList; members: ContactListMember[] } | null> {
  const [lists, members] = await Promise.all([
    supabaseJson<ListRow[]>(`contact_lists?select=id,name,created_at,members:contact_list_members(count)&id=eq.${q(id)}`),
    supabaseJson<ContactListMember[]>(
      `contact_list_members?select=lead_id,note,added_at,lead:leads(id,phone_number,customer_name,status,opted_out)` +
        `&list_id=eq.${q(id)}&order=added_at.asc`,
    ),
  ])
  const row = lists[0]
  if (!row) return null
  const { members: count, ...list } = row
  return { list: { ...list, member_count: count[0]?.count ?? 0 }, members }
}

export async function createList(name: string): Promise<{ id: string }> {
  const [row] = await supabaseJson<{ id: string }[]>('contact_lists', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ name }),
  })
  return row
}

export async function deleteList(id: string) {
  await supabaseFetch(`contact_lists?id=eq.${q(id)}`, { method: 'DELETE', headers: MINIMAL })
}

export async function removeListMember(listId: string, leadId: string) {
  await supabaseFetch(`contact_list_members?list_id=eq.${q(listId)}&lead_id=eq.${q(leadId)}`, { method: 'DELETE', headers: MINIMAL })
}

export async function getListLeadIds(listId: string): Promise<string[]> {
  const rows = await supabaseJson<{ lead_id: string }[]>(`contact_list_members?select=lead_id&list_id=eq.${q(listId)}`)
  return rows.map((r) => r.lead_id)
}

// Agrega contactos a la lista. Los teléfonos que no son leads se crean como importados
// (igual que los traídos de YCloud: el bot no los califica). Si ya estaban en la lista, se actualiza la nota.
export async function addContactsToList(listId: string, contacts: ImportedContact[]): Promise<{ added: number; created: number }> {
  if (!contacts.length) return { added: 0, created: 0 }
  const phones = contacts.map((c) => `"${c.phone}"`).join(',')
  const existing = await supabaseJson<{ id: string; phone_number: string }[]>(
    `leads?select=id,phone_number&phone_number=in.(${encodeURIComponent(phones)})`,
  )
  const idByPhone = new Map(existing.map((l) => [l.phone_number, l.id]))

  const missing = contacts.filter((c) => !idByPhone.has(c.phone))
  if (missing.length) {
    const created = await supabaseJson<{ id: string; phone_number: string }[]>('leads', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(
        missing.map((c) => ({ phone_number: c.phone, customer_name: c.name, qualification: 'importado', source: 'ycloud_import' })),
      ),
    })
    for (const l of created) idByPhone.set(l.phone_number, l.id)
  }

  const rows = contacts
    .filter((c) => idByPhone.has(c.phone))
    .map((c) => ({ list_id: listId, lead_id: idByPhone.get(c.phone), note: c.note }))
  // Con nota: pisa la anterior. Sin nota: si ya estaba, no se toca (no borrar notas al re-pegar un número).
  const upsert = (batch: typeof rows, resolution: string) =>
    batch.length
      ? supabaseFetch('contact_list_members?on_conflict=list_id,lead_id', {
          method: 'POST',
          headers: { Prefer: `resolution=${resolution},return=minimal` },
          body: JSON.stringify(batch),
        })
      : null
  await Promise.all([
    upsert(rows.filter((r) => r.note), 'merge-duplicates'),
    upsert(rows.filter((r) => !r.note), 'ignore-duplicates'),
  ])
  return { added: rows.length, created: missing.length }
}

// Suma leads que ya están en el CRM (elegidos en el buscador). Si ya estaban en la lista, no se tocan.
export async function addLeadIdsToList(listId: string, leadIds: string[]): Promise<number> {
  if (!leadIds.length) return 0
  const inserted = await supabaseJson<unknown[]>('contact_list_members?on_conflict=list_id,lead_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify(leadIds.map((lead_id) => ({ list_id: listId, lead_id }))),
  })
  return inserted.length
}
