'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import type { CampaignContact, CampaignContactStatus } from '@/lib/crm/types'
import { LEAD_STATUSES } from '@/lib/leads/types'
import { PlusIcon, SearchIcon } from '../../icons'
import Modal from '../../Modal'
import { Avatar, Badge, EmptyState, buttonClass, formatDate, inputClass, secondaryButtonClass } from '../../ui'
import { useAction } from '../../useAction'
import { enrollAction, enrollSelectedAction, removeContactAction, searchEnrollableAction } from '../actions'
import { CONTACT_STATUS_LABEL, CONTACT_STATUS_STYLE } from '../status'

type Candidate = {
  id: string
  phone_number: string
  customer_name: string | null
  qualification: string
  status: string
  category: string | null
  created_at: string
}

const QUALIFICATION_LABEL: Record<string, string> = {
  pedido_nuevo: 'Pedido nuevo',
  otro: 'Otra consulta',
  importado: 'Importado',
}

const selectClass = `${inputClass} py-1.5 text-xs`

// Como Instantly: ves a las personas, las tildás (o agregás todas las que cumplen los filtros).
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
  const [qualification, setQualification] = useState('todos')
  const [status, setStatus] = useState('todos')
  const [category, setCategory] = useState('todos')
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState<Candidate[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const loader = useAction()
  const enroll = useAction()
  const filter = { qualification, status, category, search }

  function load(offset: number) {
    loader.run(
      () => searchEnrollableAction(filter, offset),
      (res) => {
        setRows((prev) => (offset === 0 ? res.rows : [...prev, ...res.rows]))
        setTotal(res.total)
      },
    )
  }

  // Recargar al abrir y al cambiar filtros (con un respiro para el buscador).
  useEffect(() => {
    if (!open) return
    setTotal(null)
    const id = setTimeout(() => load(0), search ? 300 : 0)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, qualification, status, category, search])

  useEffect(() => {
    if (!open) setSelected(new Set())
  }, [open])

  const selectable = rows.filter((r) => !enrolledIds.has(r.id))
  const allPageSelected = selectable.length > 0 && selectable.every((r) => selected.has(r.id))

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function togglePage() {
    setSelected((prev) => {
      const next = new Set(prev)
      selectable.forEach((r) => (allPageSelected ? next.delete(r.id) : next.add(r.id)))
      return next
    })
  }

  const fmt = (n: number) => n.toLocaleString('es-AR')

  return (
    <Modal open={open} onClose={onClose} title="Agregar contactos" description="Buscá y tildá los leads que querés sumar a esta campaña." width="max-w-3xl">
      <div className="space-y-4">
        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[12rem] flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre o teléfono"
              className={`${inputClass} w-full py-1.5 pl-9 text-xs`}
            />
          </div>
          <select value={qualification} onChange={(e) => setQualification(e.target.value)} className={selectClass} aria-label="Tipo de lead">
            <option value="todos">Todos los tipos</option>
            <option value="pedido_nuevo">Pedidos nuevos</option>
            <option value="otro">Otras consultas</option>
            <option value="importado">Importados</option>
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${selectClass} capitalize`} aria-label="Estado">
            <option value="todos">Todos los estados</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectClass} aria-label="Categoría">
            <option value="todos">Todas las categorías</option>
            <option value="revestimiento">Revestimiento</option>
            <option value="moldura">Moldura</option>
            <option value="ambos">Ambos</option>
          </select>
        </div>

        {/* Lista */}
        <div className="overflow-hidden rounded-xl ring-1 ring-neutral-200">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs">
            <label className="flex items-center gap-2.5 font-medium text-neutral-700">
              <input
                type="checkbox"
                checked={allPageSelected}
                onChange={togglePage}
                disabled={!selectable.length}
                className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
              />
              Seleccionar los de esta lista
            </label>
            <span className="text-neutral-500">
              {total === null ? 'Buscando…' : `${fmt(total)} ${total === 1 ? 'lead cumple' : 'leads cumplen'} los filtros`}
            </span>
          </div>

          <ul className="max-h-[22rem] divide-y divide-neutral-100 overflow-y-auto">
            {total === 0 && (
              <li className="px-4 py-12 text-center text-sm text-neutral-400">
                No hay leads con estos filtros. Probá con “Todos los tipos” y “Todos los estados”.
              </li>
            )}
            {rows.map((r) => {
              const already = enrolledIds.has(r.id)
              const checked = selected.has(r.id)
              return (
                <li key={r.id}>
                  <label
                    className={`flex items-center gap-3 px-4 py-2.5 ${
                      already ? 'cursor-not-allowed opacity-50' : checked ? 'cursor-pointer bg-brand-50/40' : 'cursor-pointer hover:bg-neutral-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={already || checked}
                      disabled={already}
                      onChange={() => toggle(r.id)}
                      className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                    />
                    <Avatar name={r.customer_name || r.phone_number} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-neutral-900">{r.customer_name || 'Sin nombre'}</span>
                      <span className="block text-xs text-neutral-500">{r.phone_number}</span>
                    </span>
                    <span className="hidden shrink-0 items-center gap-1.5 sm:flex">
                      {already ? (
                        <Badge>Ya está en la campaña</Badge>
                      ) : (
                        <>
                          <Badge className={r.qualification === 'pedido_nuevo' ? 'bg-brand-50 text-brand-700' : undefined}>
                            {QUALIFICATION_LABEL[r.qualification] ?? r.qualification}
                          </Badge>
                          <Badge className="bg-white capitalize text-neutral-500 ring-neutral-200">{r.status}</Badge>
                        </>
                      )}
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>

          {total !== null && rows.length < total && (
            <button
              type="button"
              onClick={() => load(rows.length)}
              disabled={loader.isPending}
              className="w-full border-t border-neutral-200 py-2.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 disabled:opacity-50"
            >
              {loader.isPending ? 'Cargando…' : `Ver más (${fmt(rows.length)} de ${fmt(total)})`}
            </button>
          )}
        </div>

        {(enroll.error || loader.error) && <p className="text-sm text-brand-600">{enroll.error ?? loader.error}</p>}

        {/* Acciones */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={enroll.isPending || !total}
            onClick={() => enroll.run(() => enrollAction(campaignId, { qualification, status, category }), onClose)}
            className="text-sm font-medium text-neutral-500 underline-offset-2 hover:text-neutral-900 hover:underline disabled:opacity-40"
            title={search ? 'Agrega todos los que cumplen los filtros de tipo, estado y categoría (no aplica la búsqueda)' : undefined}
          >
            Agregar todos los que cumplen los filtros{total && !search ? ` (${fmt(total)})` : ''}
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={secondaryButtonClass}>
              Cancelar
            </button>
            <button
              type="button"
              disabled={enroll.isPending || selected.size === 0}
              onClick={() => enroll.run(() => enrollSelectedAction(campaignId, Array.from(selected)), onClose)}
              className={buttonClass}
            >
              {enroll.isPending
                ? 'Agregando…'
                : selected.size
                  ? `Agregar ${fmt(selected.size)} ${selected.size === 1 ? 'contacto' : 'contactos'}`
                  : 'Elegí contactos'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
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
