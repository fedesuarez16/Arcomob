'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { CampaignContact, CampaignContactStatus } from '@/lib/crm/types'
import { PlusIcon } from '../../icons'
import { Badge, EmptyState, buttonClass, formatDate } from '../../ui'
import { useAction } from '../../useAction'
import { enrollAction, enrollSelectedAction, removeContactAction } from '../actions'
import { CONTACT_STATUS_LABEL, CONTACT_STATUS_STYLE } from '../status'
import LeadPickerModal from '../../LeadPickerModal'

function AddContactsModal({
  campaignId,
  enrolledIds,
  open,
  onClose,
}: {
  campaignId: string
  enrolledIds: Set<string>
  open: boolean
  onClose: () => void
}) {
  return (
    <LeadPickerModal
      open={open}
      onClose={onClose}
      description="Buscá y tildá los leads que querés sumar a esta campaña."
      excludedIds={enrolledIds}
      excludedLabel="Ya está en la campaña"
      onAddSelected={(ids) => enrollSelectedAction(campaignId, ids)}
      onAddAllMatching={(filter) => enrollAction(campaignId, filter)}
    />
  )
}

export default function ContactsPanel({
  campaignId,
  contacts,
  stepsCount,
}: {
  campaignId: string
  contacts: CampaignContact[]
  stepsCount: number
}) {
  const [view, setView] = useState<'todos' | CampaignContactStatus>('todos')
  const [adding, setAdding] = useState(false)
  const remove = useAction()

  const visible = useMemo(() => (view === 'todos' ? contacts : contacts.filter((c) => c.status === view)), [contacts, view])
  const enrolledIds = useMemo(() => new Set(contacts.map((c) => c.lead_id)), [contacts])

  if (contacts.length === 0) {
    return (
      <>
        <EmptyState title="Esta campaña todavía no tiene contactos">
          <p>Sumá leads del CRM filtrando por tipo, estado o categoría.</p>
          <div className="mt-5">
            <button onClick={() => setAdding(true)} className={buttonClass}>
              <PlusIcon className="h-4 w-4" />
              Agregar contactos
            </button>
          </div>
        </EmptyState>
        <AddContactsModal campaignId={campaignId} enrolledIds={enrolledIds} open={adding} onClose={() => setAdding(false)} />
      </>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-0.5 rounded-lg bg-white p-0.5 text-xs ring-1 ring-neutral-200">
          {(['todos', 'pendiente', 'en_curso', 'respondio', 'completado', 'fallido', 'baja'] as const).map((v) => {
            const count = v === 'todos' ? contacts.length : contacts.filter((c) => c.status === v).length
            return (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  view === v ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900'
                }`}
              >
                {v === 'todos' ? 'Todos' : CONTACT_STATUS_LABEL[v]} <span className="opacity-60">{count}</span>
              </button>
            )
          })}
        </div>
        <button onClick={() => setAdding(true)} className={buttonClass}>
          <PlusIcon className="h-4 w-4" />
          Agregar contactos
        </button>
      </div>
      <AddContactsModal campaignId={campaignId} enrolledIds={enrolledIds} open={adding} onClose={() => setAdding(false)} />
      {remove.error && <p className="text-sm text-brand-600">{remove.error}</p>}

      <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-neutral-200">
        <table className="min-w-full divide-y divide-neutral-200 text-sm">
          <thead className="bg-neutral-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="px-5 py-3.5">Contacto</th>
              <th className="px-5 py-3.5">Estado</th>
              <th className="px-5 py-3.5">Paso</th>
              <th className="px-5 py-3.5">Último envío</th>
              <th className="px-5 py-3.5">Próximo envío</th>
              <th className="px-5 py-3.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-neutral-400">Sin contactos.</td>
              </tr>
            )}
            {visible.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3.5">
                  <Link href={`/crm/chats?lead=${c.lead_id}`} className="font-medium text-neutral-900 hover:text-brand-600">
                    {c.lead?.customer_name || 'Sin nombre'}
                  </Link>
                  <p className="text-xs text-neutral-500">{c.lead?.phone_number}</p>
                </td>
                <td className="px-5 py-3.5">
                  <Badge className={CONTACT_STATUS_STYLE[c.status]}>{CONTACT_STATUS_LABEL[c.status]}</Badge>
                  {c.error && <p className="mt-1 max-w-xs truncate text-xs text-brand-600" title={c.error}>{c.error}</p>}
                </td>
                <td className="px-5 py-3.5 tabular-nums text-neutral-600">
                  {c.current_step}/{stepsCount}
                </td>
                <td className="px-5 py-3.5 text-neutral-500">{formatDate(c.last_sent_at)}</td>
                <td className="px-5 py-3.5 text-neutral-500">
                  {c.status === 'pendiente' || c.status === 'en_curso' ? formatDate(c.next_send_at) : '—'}
                </td>
                <td className="px-5 py-3.5 text-right">
                  {(c.status === 'pendiente' || c.status === 'en_curso') && (
                    <button
                      disabled={remove.isPending}
                      onClick={() => remove.run(() => removeContactAction(campaignId, c.id))}
                      className="text-xs text-neutral-400 hover:text-brand-600 disabled:opacity-50"
                    >
                      Quitar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
