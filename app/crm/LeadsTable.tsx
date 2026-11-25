'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { timeAgo } from '@/lib/crm/dates'
import { isAwaitingReply } from '@/lib/crm/metrics'
import {
  LEAD_STATUSES,
  LEAD_TEMPERATURES,
  type Lead,
  type LeadQualification,
  type LeadStatus,
  type LeadTemperature,
} from '@/lib/leads/types'
import { changeLeadStatus, changeLeadTemperature } from './actions'
import { ChatIcon, ChevronDownIcon, SearchIcon } from './icons'
import { Avatar, cardClass, formatDate, inputClass, thClass } from './ui'

type QualificationFilter = 'todos' | LeadQualification
type StatusFilter = 'todos' | LeadStatus
type TemperatureFilter = 'todos' | LeadTemperature

const TEMPERATURE_LABELS: Record<LeadTemperature, string> = {
  frio: '❄️ Frío',
  tibio: '🌤️ Tibio',
  caliente: '🔥 Caliente',
}

const TEMPERATURE_UI: Record<LeadTemperature, { emoji: string; name: string; active: string; stripe: string }> = {
  frio: { emoji: '❄️', name: 'Frío', active: 'bg-sky-50 text-sky-700 ring-sky-300', stripe: 'bg-sky-400' },
  tibio: { emoji: '🌤️', name: 'Tibio', active: 'bg-amber-50 text-amber-700 ring-amber-300', stripe: 'bg-amber-400' },
  caliente: { emoji: '🔥', name: 'Caliente', active: 'bg-red-50 text-red-700 ring-red-300', stripe: 'bg-red-500' },
}

const QUALIFICATION_LABELS: Record<LeadQualification, string> = {
  pedido_nuevo: 'Pedido nuevo',
  otro: 'Otro',
  importado: 'Importado',
}

// Minimalista: todo en grises. El único color de la tabla es la temperatura.
const QUALIFICATION_STYLES: Record<LeadQualification, string> = {
  pedido_nuevo: 'text-neutral-900',
  otro: 'text-neutral-500',
  importado: 'text-neutral-400',
}

const STATUS_STYLES: Record<LeadStatus, string> = {
  nuevo: 'text-neutral-900',
  contactado: 'text-neutral-900',
  presupuestado: 'text-neutral-900',
  ganado: 'text-neutral-900',
  perdido: 'text-neutral-400',
}

const td = 'px-4 py-4 align-middle'
const PAGE_SIZE = 50

export default function LeadsTable({ leads }: { leads: Lead[] }) {
  const [qualification, setQualification] = useState<QualificationFilter>('todos')
  const [status, setStatus] = useState<StatusFilter>('todos')
  const [temperature, setTemperature] = useState<TemperatureFilter>('todos')
  const [category, setCategory] = useState<'todos' | 'revestimiento' | 'moldura' | 'ambos'>('todos')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return leads.filter((lead) => {
      if (qualification !== 'todos' && lead.qualification !== qualification) return false
      if (status !== 'todos' && lead.status !== status) return false
      if (temperature !== 'todos' && lead.temperature !== temperature) return false
      if (category !== 'todos' && lead.category !== category) return false
      if (!q) return true
      return [lead.customer_name, lead.phone_number, lead.first_message, lead.last_message].some((field) =>
        field?.toLowerCase().includes(q),
      )
    })
  }, [leads, qualification, status, temperature, category, search])

  return (
    <div className={`${cardClass} overflow-hidden`}>
      <div className="flex flex-col gap-3 border-b border-neutral-200 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setLimit(PAGE_SIZE)
            }}
            placeholder="Buscar por nombre, teléfono o mensaje"
            className={`${inputClass} w-full pl-9`}
          />
        </div>
        <select
          value={qualification}
          onChange={(e) => setQualification(e.target.value as QualificationFilter)}
          className={inputClass}
        >
          <option value="pedido_nuevo">Pedidos nuevos</option>
          <option value="otro">Otros</option>
          <option value="importado">Importados de YCloud</option>
          <option value="todos">Todas las calificaciones</option>
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className={inputClass}>
          <option value="todos">Todas las categorías</option>
          <option value="revestimiento">Revestimiento</option>
          <option value="moldura">Moldura</option>
          <option value="ambos">Ambos</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} className={`${inputClass} capitalize`}>
          <option value="todos">Todos los estados</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select value={temperature} onChange={(e) => setTemperature(e.target.value as TemperatureFilter)} className={inputClass}>
          <option value="todos">Todas las temperaturas</option>
          {LEAD_TEMPERATURES.map((t) => (
            <option key={t} value={t}>
              {TEMPERATURE_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50/80">
            <tr>
              <th className={`${thClass} pl-6`}>Contacto</th>
              <th className={thClass}>Consulta</th>
              <th className={thClass}>Actividad</th>
              <th className={thClass}>Temperatura</th>
              <th className={thClass}>Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-16 text-center text-neutral-400">
                  No hay leads con estos filtros.
                </td>
              </tr>
            ) : (
              filtered.slice(0, limit).map((lead) => <LeadRow key={lead.id} lead={lead} />)
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-neutral-200 px-5 py-3 text-xs text-neutral-500">
        <span>
          Mostrando {Math.min(limit, filtered.length)} de {filtered.length} leads
        </span>
        {filtered.length > limit && (
          <button onClick={() => setLimit((l) => l + PAGE_SIZE)} className="font-medium text-neutral-900 hover:underline">
            Ver más
          </button>
        )}
      </div>
    </div>
  )
}

function LeadRow({ lead }: { lead: Lead }) {
  const [temperature, setTemperature] = useState<LeadTemperature>(lead.temperature ?? 'frio')
  const awaiting = isAwaitingReply(lead)
  const lastActivity = lead.last_message_at ?? lead.created_at

  return (
    <tr className="group transition-colors hover:bg-neutral-50">
      {/* Contacto, con franja de color según temperatura */}
      <td className={`${td} relative pl-6`}>
        <span aria-hidden className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${TEMPERATURE_UI[temperature].stripe}`} />
        <div className="flex items-center gap-3">
          <Avatar name={lead.customer_name || lead.phone_number} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-semibold text-neutral-900">{lead.customer_name || 'Sin nombre'}</p>
              {awaiting && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-neutral-900" />
                  Te escribió
                </span>
              )}
              {lead.opted_out && <span className="text-[11px] text-neutral-400">· Baja</span>}
            </div>
            <a
              href={`https://wa.me/${lead.phone_number.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-block text-xs tabular-nums text-neutral-500 hover:text-neutral-900"
            >
              {lead.phone_number}
            </a>
          </div>
        </div>
      </td>

      {/* Consulta: calificación + categoría + primer mensaje */}
      <td className={`${td} min-w-[260px] max-w-md`}>
        <p className="text-xs">
          <span className={`font-medium ${QUALIFICATION_STYLES[lead.qualification]}`} title={lead.qualification_reason ?? undefined}>
            {QUALIFICATION_LABELS[lead.qualification]}
          </span>
          {lead.category && <span className="capitalize text-neutral-400"> · {lead.category}</span>}
        </p>
        {lead.first_message && (
          <p
            className="mt-1 line-clamp-2 text-[13px] leading-snug text-neutral-500"
            title={lead.first_message}
          >
            {lead.first_message}
          </p>
        )}
      </td>

      {/* Actividad */}
      <td className={`${td} whitespace-nowrap`}>
        <p className="font-medium text-neutral-900" title={formatDate(lastActivity)}>
          {timeAgo(lastActivity)}
        </p>
        <Link
          href={`/crm/chats?lead=${lead.id}`}
          className="mt-1 inline-flex items-center gap-1.5 text-xs text-neutral-500 transition hover:text-neutral-900"
        >
          <ChatIcon className="h-3.5 w-3.5" />
          Abrir chat
          {lead.source !== 'ycloud_import' && <span className="tabular-nums text-neutral-400">· {lead.message_count}</span>}
        </Link>
      </td>

      <td className={td}>
        <TemperatureToggle lead={lead} value={temperature} onChange={setTemperature} />
      </td>

      <td className={td}>
        <StatusSelect lead={lead} />
      </td>
    </tr>
  )
}

// Tres botones en vez de un select: un clic, y se ve de un vistazo cuál está activo.
function TemperatureToggle({
  lead,
  value,
  onChange,
}: {
  lead: Lead
  value: LeadTemperature
  onChange: (t: LeadTemperature) => void
}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function select(next: LeadTemperature) {
    if (next === value) return
    const previous = value
    setError(null)
    onChange(next)
    startTransition(async () => {
      try {
        await changeLeadTemperature(lead.id, next)
      } catch {
        onChange(previous)
        setError('No se pudo guardar')
      }
    })
  }

  return (
    <>
      <div
        role="group"
        aria-label={`Temperatura de ${lead.customer_name || lead.phone_number}`}
        className={`inline-flex gap-0.5 rounded-lg bg-neutral-100 p-0.5 ${isPending ? 'opacity-60' : ''}`}
      >
        {LEAD_TEMPERATURES.map((t) => {
          const active = t === value
          return (
            <button
              key={t}
              type="button"
              disabled={isPending}
              aria-pressed={active}
              title={TEMPERATURE_UI[t].name}
              onClick={() => select(t)}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
                active
                  ? `shadow-sm ring-1 ring-inset ${TEMPERATURE_UI[t].active}`
                  : 'text-neutral-400 grayscale hover:bg-white hover:text-neutral-700 hover:grayscale-0'
              }`}
            >
              <span aria-hidden>{TEMPERATURE_UI[t].emoji}</span>
              {active && <span>{TEMPERATURE_UI[t].name}</span>}
            </button>
          )
        })}
      </div>
      {error && <p className="mt-1 text-xs text-brand-600">{error}</p>}
    </>
  )
}

function StatusSelect({ lead }: { lead: Lead }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [current, setCurrent] = useState<LeadStatus>(lead.status)

  function onStatusChange(next: LeadStatus) {
    const previous = current
    setError(null)
    setCurrent(next)
    startTransition(async () => {
      try {
        await changeLeadStatus(lead.id, next)
      } catch {
        setCurrent(previous)
        setError('No se pudo guardar')
      }
    })
  }

  return (
    <>
      <div className="relative inline-flex">
        <select
          value={current}
          disabled={isPending}
          onChange={(e) => onStatusChange(e.target.value as LeadStatus)}
          aria-label={`Estado de ${lead.customer_name || lead.phone_number}`}
          className={`cursor-pointer appearance-none rounded-md border-0 bg-transparent py-1 pl-2 pr-6 text-xs font-medium capitalize ring-1 ring-inset ring-transparent transition hover:ring-neutral-200 focus:ring-neutral-900 disabled:opacity-50 ${STATUS_STYLES[current]}`}
        >
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s} className="bg-white text-neutral-900">
              {s}
            </option>
          ))}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
      </div>
      {error && <p className="mt-1 text-xs text-brand-600">{error}</p>}
    </>
  )
}
