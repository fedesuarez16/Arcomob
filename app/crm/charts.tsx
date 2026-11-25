'use client'

import { useEffect, useRef, useState } from 'react'
import type { Bucket } from '@/lib/crm/dates'

// Paleta de gráficos del CRM, validada con el script de dataviz (CVD ΔE 16.9, visión normal 26.7):
// rojo del logo para la serie protagonista, gris para "el resto". El gris tiene contraste < 3:1,
// por eso los valores siempre están en el tooltip y en la tabla de abajo.
export const CHART_RED = '#e1141e'
export const CHART_GRAY = '#a3a3a3'
export const CHART_DARK = '#262626'

export type Series<S extends string> = { key: S; label: string; color: string }

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return { ref, width }
}

function niceScale(max: number, targetTicks = 4) {
  if (max <= 0) return { top: targetTicks, ticks: Array.from({ length: targetTicks + 1 }, (_, i) => i) }
  const raw = max / targetTicks
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!
  const top = Math.ceil(max / step) * step
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) }
}

// Rectángulo con las esquinas de arriba redondeadas (punta de la barra) y la base recta (anclada al eje).
function topRoundedRect(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}

const nf = new Intl.NumberFormat('es-AR')

export function ColumnChart<S extends string>({
  buckets,
  series,
  height = 240,
  ariaLabel,
}: {
  buckets: Bucket<S>[]
  series: Series<S>[]
  height?: number
  ariaLabel: string
}) {
  const { ref, width } = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)

  const margin = { top: 12, right: 8, bottom: 28, left: 36 }
  const plotW = Math.max(0, width - margin.left - margin.right)
  const plotH = height - margin.top - margin.bottom
  const totals = buckets.map((b) => series.reduce((sum, s) => sum + b.values[s.key], 0))
  const { top, ticks } = niceScale(Math.max(0, ...totals))
  const band = buckets.length ? plotW / buckets.length : 0
  const barW = Math.max(2, Math.min(band * 0.64, 26))
  const y = (v: number) => margin.top + plotH - (v / top) * plotH
  const labelEvery = Math.max(1, Math.ceil(buckets.length / Math.max(1, Math.floor(plotW / 60))))
  const hovered = hover === null ? null : buckets[hover]

  return (
    <div ref={ref} className="relative w-full" style={{ height }} onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block select-none">
          {/* Grilla recesiva */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={margin.left} x2={width - margin.right} y1={y(t)} y2={y(t)} stroke="#f0f0f0" strokeWidth={1} />
              <text x={margin.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-neutral-400 text-[10px] tabular-nums">
                {nf.format(t)}
              </text>
            </g>
          ))}

          {buckets.map((b, i) => {
            const cx = margin.left + band * i + band / 2
            const x = cx - barW / 2
            let acc = 0
            const nonZero = series.filter((s) => b.values[s.key] > 0)
            const topKey = nonZero[nonZero.length - 1]?.key
            const dimmed = hover !== null && hover !== i
            return (
              <g key={b.key} opacity={dimmed ? 0.35 : 1} style={{ transition: 'opacity 120ms' }}>
                {hover === i && (
                  <rect x={margin.left + band * i} y={margin.top} width={band} height={plotH} fill="#f5f5f5" rx={4} />
                )}
                {series.map((s) => {
                  const v = b.values[s.key]
                  if (!v) return null
                  const y0 = y(acc)
                  acc += v
                  const y1 = y(acc)
                  // 2px de separación entre segmentos apilados (se lo descuenta al de arriba).
                  const gap = acc - v > 0 ? 2 : 0
                  const h = Math.max(0, y0 - y1 - gap)
                  return s.key === topKey ? (
                    <path key={s.key} d={topRoundedRect(x, y1, barW, h, 4)} fill={s.color} />
                  ) : (
                    <rect key={s.key} x={x} y={y1} width={barW} height={h} fill={s.color} />
                  )
                })}
                {i % labelEvery === 0 && (
                  <text x={cx} y={height - 8} textAnchor="middle" className="fill-neutral-400 text-[10px]">
                    {b.label}
                  </text>
                )}
                {/* Zona de hover más grande que la barra */}
                <rect
                  x={margin.left + band * i}
                  y={margin.top}
                  width={band}
                  height={plotH + margin.bottom}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                  onClick={() => setHover(i)}
                />
              </g>
            )
          })}

          <line x1={margin.left} x2={width - margin.right} y1={y(0)} y2={y(0)} stroke="#d4d4d4" strokeWidth={1} />
        </svg>
      )}

      {hovered && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-48 -translate-x-1/2 rounded-lg bg-white p-3 text-xs shadow-lg ring-1 ring-neutral-200"
          style={{
            left: Math.min(Math.max(margin.left + band * hover + band / 2, 96), width - 96),
          }}
        >
          <p className="mb-2 font-semibold capitalize text-neutral-900">{hovered.fullLabel}</p>
          {[...series].reverse().map((s) => (
            <p key={s.key} className="flex items-center justify-between gap-3 py-0.5 text-neutral-600">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="font-medium tabular-nums text-neutral-900">{nf.format(hovered.values[s.key])}</span>
            </p>
          ))}
          {series.length > 1 && (
            <p className="mt-1.5 flex justify-between border-t border-neutral-100 pt-1.5 font-semibold text-neutral-900">
              <span>Total</span>
              <span className="tabular-nums">{nf.format(totals[hover])}</span>
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export function Legend<S extends string>({ series, totals }: { series: Series<S>[]; totals?: Record<S, number> }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-neutral-500">
      {series.map((s) => (
        <span key={s.key} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
          {s.label}
          {totals && <span className="font-semibold tabular-nums text-neutral-900">{nf.format(totals[s.key])}</span>}
        </span>
      ))}
    </div>
  )
}

// Barras horizontales con etiqueta y valor directos (para distribuciones: estados, categorías).
export function BarList({
  items,
}: {
  items: { label: string; value: number; color?: string; hint?: string }[]
}) {
  const max = Math.max(1, ...items.map((i) => i.value))
  const total = items.reduce((s, i) => s + i.value, 0)
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label} className="group" title={`${item.label}: ${nf.format(item.value)}`}>
          <div className="mb-1 flex items-baseline justify-between text-sm">
            <span className="capitalize text-neutral-700">{item.label}</span>
            <span className="tabular-nums">
              <span className="font-semibold text-neutral-900">{nf.format(item.value)}</span>
              <span className="ml-1.5 text-xs text-neutral-400">{total ? Math.round((item.value / total) * 100) : 0}%</span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
            <div
              className="h-full rounded-full transition-[width] duration-500 group-hover:opacity-80"
              style={{ width: `${(item.value / max) * 100}%`, background: item.color ?? CHART_DARK }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
