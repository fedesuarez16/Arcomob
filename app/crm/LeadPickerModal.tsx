'use client'

import { useEffect, useState } from 'react'
import type { ActionResult } from '@/lib/crm/action-result'
import { LEAD_STATUSES } from '@/lib/leads/types'
import { searchEnrollableAction } from './campanas/actions'
import { SearchIcon } from './icons'
import Modal from './Modal'
import { Avatar, Badge, buttonClass, inputClass, secondaryButtonClass } from './ui'
import { useAction } from './useAction'

export type LeadFilter = { qualification: string; status: string; category: string }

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

// Buscador de leads del CRM con selección (como Instantly): se usa para sumar a campañas y a listas.
// `excludedIds` son los que ya están (se muestran tildados y deshabilitados).
export default function LeadPickerModal({
  open,
  onClose,
  description,
  excludedIds,
  excludedLabel,
  onAddSelected,
  onAddAllMatching,
}: {
  open: boolean
  onClose: () => void
  description: string
  excludedIds: Set<string>
  excludedLabel: string
  onAddSelected: (leadIds: string[]) => Promise<ActionResult<unknown>>
  onAddAllMatching?: (filter: LeadFilter) => Promise<ActionResult<unknown>>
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

  const selectable = rows.filter((r) => !excludedIds.has(r.id))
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
    <Modal open={open} onClose={onClose} title="Agregar contactos" description={description} width="max-w-3xl">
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
              Seleccionar todos los que se ven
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
              const already = excludedIds.has(r.id)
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
                        <Badge>{excludedLabel}</Badge>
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
          {onAddAllMatching ? (
          <button
            type="button"
            disabled={enroll.isPending || !total}
            onClick={() => enroll.run(() => onAddAllMatching({ qualification, status, category }), onClose)}
            className="text-sm font-medium text-neutral-500 underline-offset-2 hover:text-neutral-900 hover:underline disabled:opacity-40"
            title={search ? 'Agrega todos los que cumplen los filtros de tipo, estado y categoría (no aplica la búsqueda)' : undefined}
          >
            Agregar todos los que cumplen los filtros{total && !search ? ` (${fmt(total)})` : ''}
          </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={secondaryButtonClass}>
              Cancelar
            </button>
            <button
              type="button"
              disabled={enroll.isPending || selected.size === 0}
              onClick={() => enroll.run(() => onAddSelected(Array.from(selected)), onClose)}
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

