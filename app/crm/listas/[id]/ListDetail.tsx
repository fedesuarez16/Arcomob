'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { parseContactLines } from '@/lib/crm/contact-import'
import type { ContactList, ContactListMember } from '@/lib/crm/types'
import { PlusIcon, SendIcon } from '../../icons'
import LeadPickerModal from '../../LeadPickerModal'
import Modal from '../../Modal'
import { Badge, buttonClass, cardClass, dangerButtonClass, inputClass, secondaryButtonClass, tdClass, thClass } from '../../ui'
import { useAction } from '../../useAction'
import { addLeadsAction, deleteListAction, importContactsAction, removeMemberAction, sendListToCampaignAction } from '../actions'

type CampaignOption = { id: string; name: string; status: string }

export default function ListDetail({
  list,
  members,
  campaigns,
}: {
  list: ContactList
  members: ContactListMember[]
  campaigns: CampaignOption[]
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <SendToCampaign list={list} campaigns={campaigns} />
          <AddFromCrm listId={list.id} members={members} />
        </div>
        <DeleteList id={list.id} />
      </div>
      <ImportBox listId={list.id} />
      <MembersTable listId={list.id} members={members} />
    </div>
  )
}

function SendToCampaign({ list, campaigns }: { list: ContactList; campaigns: CampaignOption[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [campaignId, setCampaignId] = useState('')
  const [newName, setNewName] = useState(`Plantilla · ${list.name}`)
  const { run, isPending, error } = useAction()
  const target = campaigns.find((c) => c.id === campaignId)

  return (
    <>
      <button className={buttonClass} disabled={list.member_count === 0} onClick={() => setOpen(true)}>
        <SendIcon className="h-4 w-4" />
        Enviar plantilla a esta lista
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Enviar plantilla a la lista"
        description="Se suman todos los contactos a una campaña. Ahí elegís la plantilla y la lanzás: se envía en horario, con límite diario, y se corta si responden."
      >
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            run(
              () => sendListToCampaignAction(list.id, { campaignId: campaignId || null, newName: campaignId ? null : newName }),
              (r) => router.push(`/crm/campanas/${r.campaignId}?tab=${campaignId ? 'contactos' : 'secuencia'}`),
            )
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Campaña</span>
            <select value={campaignId} onChange={(e) => setCampaignId(e.target.value)} className={`${inputClass} w-full`}>
              <option value="">Crear campaña nueva</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.status})
                </option>
              ))}
            </select>
          </label>
          {!campaignId && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-neutral-700">Nombre de la campaña nueva</span>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} required maxLength={120} className={`${inputClass} w-full`} />
            </label>
          )}
          {target?.status === 'activa' && (
            <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">Esa campaña está activa: los contactos empiezan a recibir mensajes en el próximo envío.</p>
          )}
          <p className="text-xs text-neutral-500">Los que pidieron la baja o ya están en la campaña no se suman.</p>
          {error && <p className="text-sm text-brand-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>
              Cancelar
            </button>
            <button type="submit" disabled={isPending} className={buttonClass}>
              {isPending ? 'Sumando…' : `Sumar ${list.member_count} contactos →`}
            </button>
          </div>
        </form>
      </Modal>
    </>
  )
}

function AddFromCrm({ listId, members }: { listId: string; members: ContactListMember[] }) {
  const [open, setOpen] = useState(false)
  const memberIds = useMemo(() => new Set(members.map((m) => m.lead_id)), [members])
  return (
    <>
      <button className={secondaryButtonClass} onClick={() => setOpen(true)}>
        <PlusIcon className="h-4 w-4" />
        Agregar contactos del CRM
      </button>
      <LeadPickerModal
        open={open}
        onClose={() => setOpen(false)}
        description="Buscá y tildá los leads que querés sumar a esta lista."
        excludedIds={memberIds}
        excludedLabel="Ya está en la lista"
        onAddSelected={(ids) => addLeadsAction(listId, ids)}
      />
    </>
  )
}

function DeleteList({ id }: { id: string }) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const { run, isPending, error } = useAction()
  if (!confirming) {
    return (
      <button className="text-sm text-neutral-400 hover:text-brand-700" onClick={() => setConfirming(true)}>
        Borrar lista
      </button>
    )
  }
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-neutral-600">¿Borrar la lista? Los leads no se borran.</span>
      <button className={dangerButtonClass} disabled={isPending} onClick={() => run(() => deleteListAction(id), () => router.push('/crm/listas'))}>
        Sí, borrar
      </button>
      <button className={secondaryButtonClass} onClick={() => setConfirming(false)}>
        No
      </button>
      {error && <span className="text-brand-600">{error}</span>}
    </div>
  )
}

function ImportBox({ listId }: { listId: string }) {
  const [text, setText] = useState('')
  const { run, isPending, error, notice, setNotice } = useAction()
  const parsed = useMemo(() => parseContactLines(text), [text])

  return (
    <section className={`${cardClass} space-y-3 p-5`}>
      <div>
        <h2 className="text-base font-semibold text-neutral-900">Agregar contactos</h2>
        <p className="text-sm text-neutral-500">
          Uno por línea: <span className="font-mono text-xs">Nombre – +5491112345678 – nota</span>. La nota es opcional (qué pidió, en qué quedó).
        </p>
      </div>
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setNotice(null)
        }}
        rows={6}
        placeholder={'Sol – +5491144944104 – techo 5x3 m – Presupuesto enviado\nG – 11 7124 4289'}
        className={`${inputClass} w-full font-mono text-xs leading-relaxed`}
      />
      {text.trim() && (
        <p className="text-xs text-neutral-500">
          {parsed.contacts.length} {parsed.contacts.length === 1 ? 'contacto válido' : 'contactos válidos'}
          {parsed.invalid.length > 0 && <span className="text-brand-600"> · {parsed.invalid.length} sin teléfono válido: {parsed.invalid.slice(0, 3).join(' / ')}</span>}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          className={buttonClass}
          disabled={isPending || parsed.contacts.length === 0}
          onClick={() =>
            run(
              () => importContactsAction(listId, text),
              (r) => {
                setText('')
                setNotice(`${r.added} agregados${r.created ? ` (${r.created} leads nuevos)` : ''}`)
              },
            )
          }
        >
          {isPending ? 'Agregando…' : 'Agregar a la lista'}
        </button>
        {notice && <span className="text-sm text-neutral-500">✓ {notice}</span>}
        {error && <span className="text-sm text-brand-600">{error}</span>}
      </div>
    </section>
  )
}

function MembersTable({ listId, members }: { listId: string; members: ContactListMember[] }) {
  const { run, isPending, error } = useAction()
  if (!members.length) return null
  return (
    <div className={`${cardClass} overflow-hidden`}>
      {error && <p className="px-5 pt-4 text-sm text-brand-600">{error}</p>}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-neutral-100 text-sm">
          <thead className="bg-neutral-50/80">
            <tr>
              <th className={thClass}>Contacto</th>
              <th className={thClass}>Nota</th>
              <th className={thClass}>Estado del lead</th>
              <th className={thClass} />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {members.map((m) => (
              <tr key={m.lead_id}>
                <td className={tdClass}>
                  <span className="block font-medium text-neutral-900">{m.lead?.customer_name || 'Sin nombre'}</span>
                  <span className="font-mono text-xs text-neutral-500">{m.lead?.phone_number}</span>
                </td>
                <td className={`${tdClass} max-w-md text-neutral-600`}>{m.note || <span className="text-neutral-300">—</span>}</td>
                <td className={tdClass}>
                  <Badge className="bg-white capitalize text-neutral-500 ring-neutral-200">{m.lead?.status}</Badge>
                  {m.lead?.opted_out && <Badge className="ml-1 bg-brand-50 text-brand-700 ring-brand-200">baja</Badge>}
                </td>
                <td className={`${tdClass} text-right`}>
                  <button
                    disabled={isPending}
                    onClick={() => run(() => removeMemberAction(listId, m.lead_id))}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-400 hover:bg-brand-50 hover:text-brand-700"
                  >
                    Quitar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
