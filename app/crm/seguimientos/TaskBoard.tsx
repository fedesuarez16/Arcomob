'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { Task } from '@/lib/crm/types'
import { buttonClass, formatDate, inputClass } from '../ui'
import { useAction } from '../useAction'
import { createTaskAction, deleteTaskAction, searchLeadsAction, toggleTaskAction } from './actions'

type LeadOption = { id: string; phone_number: string; customer_name: string | null }

const TZ = 'America/Argentina/Buenos_Aires'
const dayKey = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: TZ }) // YYYY-MM-DD

function group(task: Task, now: Date): 'vencidas' | 'hoy' | 'proximas' | 'hechas' {
  if (task.done_at) return 'hechas'
  const due = new Date(task.due_at)
  if (due < now) return 'vencidas'
  return dayKey(due) === dayKey(now) ? 'hoy' : 'proximas'
}

const GROUPS = [
  { id: 'vencidas', label: 'Vencidas', tone: 'text-brand-700' },
  { id: 'hoy', label: 'Hoy', tone: 'text-neutral-900' },
  { id: 'proximas', label: 'Próximas', tone: 'text-neutral-700' },
  { id: 'hechas', label: 'Hechas', tone: 'text-neutral-400' },
] as const

export default function TaskBoard({ tasks, presetLead }: { tasks: Task[]; presetLead: LeadOption | null }) {
  const now = new Date()
  const [showDone, setShowDone] = useState(false)

  return (
    <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <NewTaskForm presetLead={presetLead} />
      <div className="space-y-5">
        {GROUPS.map((g) => {
          const items = tasks.filter((t) => group(t, now) === g.id)
          if (g.id === 'hechas') {
            return (
              <div key={g.id}>
                <button onClick={() => setShowDone((v) => !v)} className="text-sm font-semibold text-neutral-400 hover:text-neutral-600">
                  {showDone ? '▾' : '▸'} Hechas ({items.length})
                </button>
                {showDone && <TaskList tasks={items} />}
              </div>
            )
          }
          return (
            <div key={g.id}>
              <h3 className={`mb-2 text-sm font-semibold ${g.tone}`}>
                {g.label} ({items.length})
              </h3>
              {items.length ? <TaskList tasks={items} /> : <p className="text-sm text-neutral-400">Nada por acá.</p>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function TaskList({ tasks }: { tasks: Task[] }) {
  return (
    <ul className="divide-y divide-neutral-100 rounded-2xl bg-white shadow-sm ring-1 ring-neutral-200/80">
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} />
      ))}
    </ul>
  )
}

function TaskRow({ task }: { task: Task }) {
  const { run, isPending, error } = useAction()
  const done = Boolean(task.done_at)
  return (
    <li className={`flex items-start gap-3 px-4 py-3 ${isPending ? 'opacity-50' : ''}`}>
      <input
        type="checkbox"
        checked={done}
        disabled={isPending}
        onChange={() => run(() => toggleTaskAction(task.id, !done))}
        className="mt-1 h-4 w-4 rounded border-neutral-300 text-brand-600"
        aria-label="Marcar como hecha"
      />
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-medium ${done ? 'text-neutral-400 line-through' : 'text-neutral-900'}`}>{task.title}</p>
        {task.notes && <p className="mt-0.5 whitespace-pre-wrap text-xs text-neutral-500">{task.notes}</p>}
        <p className="mt-1 text-xs text-neutral-400">
          {formatDate(task.due_at)}
          {task.lead && (
            <>
              {' · '}
              <Link href={`/crm/chats?lead=${task.lead.id}`} className="text-brand-600 hover:underline">
                {task.lead.customer_name || task.lead.phone_number}
              </Link>
            </>
          )}
        </p>
        {error && <p className="text-xs text-brand-600">{error}</p>}
      </div>
      <button
        onClick={() => run(() => deleteTaskAction(task.id))}
        disabled={isPending}
        className="text-xs text-neutral-300 hover:text-brand-600"
        aria-label="Borrar tarea"
      >
        ✕
      </button>
    </li>
  )
}

function defaultDue() {
  // Mañana a las 10:00 (hora argentina), en formato de <input type="datetime-local">.
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  return `${dayKey(tomorrow)}T10:00`
}

function NewTaskForm({ presetLead }: { presetLead: LeadOption | null }) {
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [dueAt, setDueAt] = useState(defaultDue)
  const [lead, setLead] = useState<LeadOption | null>(presetLead)
  const { run, isPending, error, notice, setNotice } = useAction()

  return (
    <form
      className="h-fit space-y-3 rounded-2xl bg-white shadow-sm ring-1 ring-neutral-200/80 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () => createTaskAction({ leadId: lead?.id ?? null, title, notes, dueAt }),
          () => {
            setTitle('')
            setNotes('')
            setNotice('Tarea creada.')
          },
        )
      }}
    >
      <h3 className="text-sm font-semibold text-neutral-900">Nueva tarea</h3>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Ej: Llamar para cerrar el presupuesto"
        required
        maxLength={200}
        className={`${inputClass} w-full`}
      />
      <input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} required className={`${inputClass} w-full`} />
      <LeadPicker value={lead} onChange={setLead} />
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notas (opcional)"
        rows={2}
        className={`${inputClass} w-full`}
      />
      <button type="submit" disabled={isPending} className={`${buttonClass} w-full`}>
        {isPending ? 'Creando…' : 'Crear tarea'}
      </button>
      {notice && <p className="text-sm text-neutral-700">{notice}</p>}
      {error && <p className="text-sm text-brand-600">{error}</p>}
    </form>
  )
}

function LeadPicker({ value, onChange }: { value: LeadOption | null; onChange: (lead: LeadOption | null) => void }) {
  const [term, setTerm] = useState('')
  const [options, setOptions] = useState<LeadOption[]>([])
  const { run } = useAction()

  useEffect(() => {
    if (term.trim().length < 2) return setOptions([])
    const id = setTimeout(() => run(() => searchLeadsAction(term), setOptions), 250)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term])

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-lg bg-neutral-50 px-3 py-2 text-sm">
        <span className="truncate">{value.customer_name || value.phone_number}</span>
        <button type="button" onClick={() => onChange(null)} className="text-xs text-neutral-400 hover:text-neutral-700">
          Quitar
        </button>
      </div>
    )
  }

  return (
    <div className="relative">
      <input
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder="Vincular a un lead (opcional)"
        className={`${inputClass} w-full`}
      />
      {options.length > 0 && (
        <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-lg">
          {options.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(o)
                  setTerm('')
                  setOptions([])
                }}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-neutral-50"
              >
                {o.customer_name || 'Sin nombre'} <span className="text-xs text-neutral-400">{o.phone_number}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
