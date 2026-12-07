'use client'

import { useState } from 'react'
import { LEAD_STATUSES } from '@/lib/leads/types'
import { WEEKDAY_LABELS, type FollowupRule, type WhatsAppTemplate } from '@/lib/crm/types'
import TemplatePicker, { isTemplateComplete } from '../TemplatePicker'
import { Badge, buttonClass, dangerButtonClass, inputClass, secondaryButtonClass } from '../ui'
import { useAction } from '../useAction'
import { deleteRuleAction, saveRuleAction, toggleRuleAction, type RuleInput } from './actions'

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

const NEW_RULE: RuleInput = {
  name: '',
  inactivity_hours: 48,
  template_name: '',
  template_language: 'es',
  variables: [],
  preview: '',
  header_image_url: null,
  lead_statuses: ['nuevo', 'contactado', 'presupuestado'],
  only_qualified: true,
  send_days: [1, 2, 3, 4, 5, 6],
  window_start: '09:00',
  window_end: '20:00',
}

function describeHours(h: number) {
  return h % 24 === 0 ? `${h / 24} ${h === 24 ? 'día' : 'días'}` : `${h} hs`
}

export default function FollowupRules({
  rules,
  sentByRule,
  templates,
  templatesError,
}: {
  rules: FollowupRule[]
  sentByRule: Record<string, number>
  templates: WhatsAppTemplate[]
  templatesError: string | null
}) {
  const [editing, setEditing] = useState<RuleInput | null>(null)

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-800">
        Solo toman leads que escribieron <strong>después</strong> de activar el historial, en los que el último mensaje fue
        nuestro. Cada regla le escribe <strong>una vez</strong> por silencio; para insistir, armá varias (ej. 1 día y 4 días).
        No le escriben a quien está en una campaña activa ni a quien pidió la baja.
      </div>
      {templatesError && <p className="text-sm text-neutral-700">{templatesError}</p>}

      {rules.length === 0 && !editing && <p className="text-sm text-neutral-400">Todavía no hay reglas.</p>}

      <ul className="space-y-3">
        {rules.map((rule) =>
          editing?.id === rule.id ? (
            <li key={rule.id}>
              <RuleForm initial={editing} templates={templates} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={rule.id}>
              <RuleCard rule={rule} sent={sentByRule[rule.id] ?? 0} onEdit={() => setEditing(toInput(rule))} />
            </li>
          ),
        )}
      </ul>

      {editing && !editing.id ? (
        <RuleForm initial={editing} templates={templates} onDone={() => setEditing(null)} />
      ) : (
        <button onClick={() => setEditing(NEW_RULE)} className={secondaryButtonClass}>
          + Nueva regla
        </button>
      )}
    </div>
  )
}

function toInput(rule: FollowupRule): RuleInput {
  return {
    id: rule.id,
    name: rule.name,
    inactivity_hours: rule.inactivity_hours,
    template_name: rule.template_name,
    template_language: rule.template_language,
    variables: rule.variables,
    preview: rule.preview ?? '',
    header_image_url: rule.header_image_url,
    lead_statuses: rule.lead_statuses,
    only_qualified: rule.only_qualified,
    send_days: rule.send_days,
    window_start: rule.window_start.slice(0, 5),
    window_end: rule.window_end.slice(0, 5),
  }
}

function RuleCard({ rule, sent, onEdit }: { rule: FollowupRule; sent: number; onEdit: () => void }) {
  const { run, isPending, error } = useAction()
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-white shadow-sm ring-1 ring-neutral-200/80 p-4">
      <button
        role="switch"
        aria-checked={rule.active}
        aria-label={rule.active ? 'Desactivar' : 'Activar'}
        disabled={isPending}
        onClick={() => run(() => toggleRuleAction(rule.id, !rule.active))}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${rule.active ? 'bg-neutral-500' : 'bg-neutral-300'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${rule.active ? 'left-[1.375rem]' : 'left-0.5'}`} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-medium text-neutral-900">{rule.name}</p>
          <Badge className={rule.active ? 'bg-brand-50 text-brand-700 ring-brand-100' : undefined}>{rule.active ? 'Activa' : 'Pausada'}</Badge>
        </div>
        <p className="mt-0.5 text-sm text-neutral-500">
          Tras <strong>{describeHours(rule.inactivity_hours)}</strong> sin respuesta → plantilla{' '}
          <span className="font-mono text-xs">{rule.template_name}</span>
          {' · '}
          {rule.only_qualified ? 'solo pedidos nuevos' : 'todos los leads'} · estados: {rule.lead_statuses.join(', ')}
        </p>
        <p className="text-xs text-neutral-400">
          {rule.send_days.map((d) => WEEKDAY_LABELS[d]).join(', ')} de {rule.window_start.slice(0, 5)} a {rule.window_end.slice(0, 5)} ·{' '}
          {sent} enviados
        </p>
        {error && <p className="text-xs text-brand-600">{error}</p>}
      </div>
      <div className="flex gap-2">
        <button onClick={onEdit} className={secondaryButtonClass}>
          Editar
        </button>
        {confirmDelete ? (
          <button
            onClick={() => run(() => deleteRuleAction(rule.id))}
            disabled={isPending}
            className={dangerButtonClass}
          >
            Confirmar
          </button>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className={dangerButtonClass}>
            Borrar
          </button>
        )}
      </div>
    </div>
  )
}

function RuleForm({ initial, templates, onDone }: { initial: RuleInput; templates: WhatsAppTemplate[]; onDone: () => void }) {
  const [rule, setRule] = useState<RuleInput>(initial)
  const { run, isPending, error } = useAction()
  const set = (patch: Partial<RuleInput>) => setRule((r) => ({ ...r, ...patch }))
  const toggleIn = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

  return (
    <form
      className="space-y-5 rounded-xl border border-brand-200 bg-white p-5 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault()
        run(() => saveRuleAction(rule), onDone)
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-neutral-700">Nombre</span>
          <input
            value={rule.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="Ej: Recordatorio 2 días"
            required
            className={`${inputClass} w-full`}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-neutral-700">Horas sin respuesta</span>
          <input
            type="number"
            min={1}
            max={1440}
            value={rule.inactivity_hours}
            onChange={(e) => set({ inactivity_hours: Number(e.target.value) })}
            required
            className={`${inputClass} w-full`}
          />
          <span className="text-xs text-neutral-400">{describeHours(rule.inactivity_hours || 0)}</span>
        </label>
      </div>

      <div className="text-sm">
        <span className="mb-1 block font-medium text-neutral-700">Plantilla</span>
        <TemplatePicker
          templates={templates}
          value={rule}
          onChange={(v) => set(v)}
          disabled={isPending}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <fieldset className="text-sm">
          <legend className="mb-1 font-medium text-neutral-700">A quién</legend>
          <div className="flex flex-wrap gap-2">
            {LEAD_STATUSES.map((s) => (
              <label key={s} className="flex items-center gap-1 capitalize">
                <input
                  type="checkbox"
                  checked={rule.lead_statuses.includes(s)}
                  onChange={() => set({ lead_statuses: toggleIn(rule.lead_statuses, s) })}
                />
                {s}
              </label>
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2">
            <input type="checkbox" checked={rule.only_qualified} onChange={(e) => set({ only_qualified: e.target.checked })} />
            Solo leads calificados como pedido nuevo
          </label>
        </fieldset>

        <fieldset className="text-sm">
          <legend className="mb-1 font-medium text-neutral-700">Cuándo enviar</legend>
          <div className="flex flex-wrap gap-1">
            {DAY_ORDER.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => set({ send_days: toggleIn(rule.send_days, d) })}
                className={`w-11 rounded-md border py-1 text-xs ${
                  rule.send_days.includes(d) ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-neutral-300 text-neutral-500'
                }`}
              >
                {WEEKDAY_LABELS[d]}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2 text-neutral-600">
            De <input type="time" value={rule.window_start} onChange={(e) => set({ window_start: e.target.value })} className={`${inputClass} py-1`} />
            a <input type="time" value={rule.window_end} onChange={(e) => set({ window_end: e.target.value })} className={`${inputClass} py-1`} />
          </div>
        </fieldset>
      </div>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={isPending || !isTemplateComplete(rule)} className={buttonClass}>
          {isPending ? 'Guardando…' : 'Guardar regla'}
        </button>
        <button type="button" onClick={onDone} className={secondaryButtonClass}>
          Cancelar
        </button>
        {!initial.id && <span className="text-xs text-neutral-400">Se crea pausada: activala cuando la revises.</span>}
        {error && <span className="text-sm text-brand-600">{error}</span>}
      </div>
    </form>
  )
}
