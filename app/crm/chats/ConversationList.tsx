'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { Conversation } from '@/lib/crm/types'
import { SearchIcon } from '../icons'
import { Avatar, Segmented, inputClass } from '../ui'

type Filter = 'todos' | 'sin_responder'

const TZ = 'America/Argentina/Buenos_Aires'
const timeFmt = new Intl.DateTimeFormat('es-AR', { timeStyle: 'short', timeZone: TZ })
const dayFmt = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', timeZone: TZ })

// Como WhatsApp: hora si es de hoy, fecha corta si no.
function shortWhen(iso: string) {
  const d = new Date(iso)
  const sameDay = d.toLocaleDateString('en-CA', { timeZone: TZ }) === new Date().toLocaleDateString('en-CA', { timeZone: TZ })
  return sameDay ? timeFmt.format(d) : dayFmt.format(d)
}

export default function ConversationList({
  conversations,
  selectedId,
}: {
  conversations: Conversation[]
  selectedId: string | null
}) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('todos')
  const [since, setSince] = useState<'todo' | '1' | '7' | '30'>('todo')

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    const minTime = since === 'todo' ? 0 : Date.now() - Number(since) * 24 * 60 * 60 * 1000
    return conversations.filter((c) => {
      if (filter === 'sin_responder' && c.last_direction !== 'in') return false
      if (new Date(c.last_at).getTime() < minTime) return false
      if (!q) return true
      return [c.customer_name, c.phone_number, c.last_body].some((f) => f?.toLowerCase().includes(q))
    })
  }, [conversations, search, filter, since])

  const unanswered = conversations.filter((c) => c.last_direction === 'in').length

  return (
    <aside className="flex min-h-0 flex-col border-b border-neutral-200 bg-neutral-50/50 md:border-b-0 md:border-r">
      <div className="space-y-3 border-b border-neutral-200 p-4">
        <h1 className="text-lg font-semibold tracking-tight text-neutral-900">Chats</h1>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar chat"
            className={`${inputClass} w-full pl-9`}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'todos', label: `Todos · ${conversations.length}` },
            { value: 'sin_responder', label: `Esperan respuesta · ${unanswered}` },
          ]}
        />
        <select
          value={since}
          onChange={(e) => setSince(e.target.value as typeof since)}
          aria-label="Último mensaje"
          className="rounded-md border-0 bg-transparent py-1 pl-1 pr-7 text-xs font-medium text-neutral-500 focus:ring-1 focus:ring-neutral-300"
        >
          <option value="todo">Cualquier fecha</option>
          <option value="1">Últimas 24 hs</option>
          <option value="7">Últimos 7 días</option>
          <option value="30">Últimos 30 días</option>
        </select>
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {visible.length === 0 && <li className="p-6 text-center text-sm text-neutral-400">Sin chats.</li>}
        {visible.map((c) => {
          const selected = c.lead_id === selectedId
          const waiting = c.last_direction === 'in'
          return (
            <li key={c.lead_id}>
              <Link
                href={`/crm/chats?lead=${c.lead_id}`}
                className={`flex gap-3 rounded-xl px-3 py-3 transition-colors ${
                  selected ? 'bg-white shadow-sm ring-1 ring-neutral-200' : 'hover:bg-white/80'
                }`}
              >
                <Avatar name={c.customer_name || c.phone_number} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className={`truncate text-sm ${waiting ? 'font-semibold text-neutral-900' : 'font-medium text-neutral-800'}`}>
                      {c.customer_name || c.phone_number}
                    </p>
                    <span className={`shrink-0 text-[11px] ${waiting ? 'font-semibold text-neutral-600' : 'text-neutral-400'}`}>
                      {shortWhen(c.last_at)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <p className={`flex-1 truncate text-xs ${waiting ? 'text-neutral-700' : 'text-neutral-500'}`}>
                      {c.last_direction === 'out' && <span className="text-neutral-400">Vos: </span>}
                      {c.last_body || `[${c.last_message_type}]`}
                    </p>
                    {waiting && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-neutral-500" title="Espera respuesta" />}
                  </div>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
