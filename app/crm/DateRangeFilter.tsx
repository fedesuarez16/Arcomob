'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState, useTransition } from 'react'
import { RANGE_PRESETS, type DateRange } from '@/lib/crm/dates'
import { inputClass, secondaryButtonClass } from './ui'

const fmt = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const show = (key: string) => fmt.format(new Date(`${key}T00:00:00Z`))

// El rango vive en la URL (?rango=7d o ?desde=…&hasta=…): se puede compartir y sobrevive al refresh.
export default function DateRangeFilter({ range }: { range: Pick<DateRange, 'preset' | 'desde' | 'hasta'> }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [custom, setCustom] = useState(range.preset === 'custom')
  const [desde, setDesde] = useState(range.desde ?? '')
  const [hasta, setHasta] = useState(range.hasta)

  function go(next: Record<string, string | null>) {
    const sp = new URLSearchParams(params.toString())
    ;['rango', 'desde', 'hasta'].forEach((k) => sp.delete(k))
    Object.entries(next).forEach(([k, v]) => v && sp.set(k, v))
    startTransition(() => router.push(`${pathname}?${sp.toString()}`, { scroll: false }))
  }

  return (
    <div className={`flex flex-wrap items-center gap-3 ${isPending ? 'opacity-60' : ''}`}>
      <div className="inline-flex flex-wrap gap-0.5 rounded-lg bg-white p-0.5 ring-1 ring-neutral-200">
        {RANGE_PRESETS.map((p) => {
          const active = !custom && range.preset === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setCustom(false)
                go({ rango: p.id })
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                active ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900'
              }`}
            >
              {p.label}
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => setCustom(true)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
            custom ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900'
          }`}
        >
          Personalizado
        </button>
      </div>

      {custom ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (desde && hasta) go({ desde, hasta })
          }}
        >
          <input type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} required className={`${inputClass} py-1.5`} />
          <span className="text-xs text-neutral-400">a</span>
          <input type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} required className={`${inputClass} py-1.5`} />
          <button type="submit" className={`${secondaryButtonClass} py-1.5`}>
            Aplicar
          </button>
        </form>
      ) : (
        <span className="text-xs text-neutral-400">
          {range.desde ? `${show(range.desde)} – ${show(range.hasta)}` : `Hasta ${show(range.hasta)}`}
        </span>
      )}
    </div>
  )
}
