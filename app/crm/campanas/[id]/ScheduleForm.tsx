'use client'

import { useState } from 'react'
import { WEEKDAY_LABELS, type Campaign } from '@/lib/crm/types'
import { buttonClass, inputClass } from '../../ui'
import { useAction } from '../../useAction'
import { saveSchedule } from '../actions'

// Se muestra de lunes a domingo, como en un calendario argentino.
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

export default function ScheduleForm({ campaign }: { campaign: Campaign }) {
  const [days, setDays] = useState<number[]>(campaign.send_days)
  const [start, setStart] = useState(campaign.window_start.slice(0, 5))
  const [end, setEnd] = useState(campaign.window_end.slice(0, 5))
  const [limit, setLimit] = useState(campaign.daily_limit)
  const { run, isPending, error, notice, setNotice } = useAction()

  const toggle = (d: number) => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))

  return (
    <form
      className="max-w-xl space-y-6 rounded-2xl bg-white shadow-sm ring-1 ring-neutral-200/80 p-6"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () => saveSchedule(campaign.id, { daily_limit: limit, send_days: days, window_start: start, window_end: end }),
          () => setNotice('Programación guardada.'),
        )
      }}
    >
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-neutral-900">Días de envío</legend>
        <div className="flex flex-wrap gap-2">
          {DAY_ORDER.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => toggle(d)}
              className={`w-14 rounded-lg border py-2 text-sm font-medium ${
                days.includes(d) ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-neutral-300 text-neutral-500'
              }`}
            >
              {WEEKDAY_LABELS[d]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-neutral-900">Horario (hora de Argentina)</legend>
        <div className="flex items-center gap-2 text-sm text-neutral-600">
          De <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} required />
          a <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} required />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-neutral-900">Límite diario de mensajes</legend>
        <input
          type="number"
          min={1}
          max={1000}
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
          className={`${inputClass} w-32`}
          required
        />
        <p className="mt-2 text-xs text-neutral-500">
          Los envíos se reparten en el horario (hasta 15 cada 10 minutos). Con un número nuevo o de baja calidad en Meta,
          arrancá bajo (30–50 por día) y subí de a poco: si muchos te bloquean o reportan, Meta te limita la línea.
        </p>
      </fieldset>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={isPending} className={buttonClass}>
          {isPending ? 'Guardando…' : 'Guardar'}
        </button>
        {notice && <span className="text-sm text-neutral-700">{notice}</span>}
        {error && <span className="text-sm text-brand-600">{error}</span>}
      </div>
    </form>
  )
}
