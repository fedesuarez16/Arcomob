// Sistema visual del CRM: tokens de clases y piezas compartidas (sin hooks: sirven en server y client).

const dateTime = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Argentina/Buenos_Aires',
})
const timeOnly = new Intl.DateTimeFormat('es-AR', { timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires' })

export function formatDate(value: string | null) {
  return value ? dateTime.format(new Date(value)) : '—'
}

export function formatTime(value: string) {
  return timeOnly.format(new Date(value))
}

export function percent(part: number, total: number) {
  return total ? `${Math.round((part / total) * 100)}%` : '—'
}

// ─── Tokens ────────────────────────────────────────────────────────────────────

export const cardClass = 'rounded-xl bg-white ring-1 ring-neutral-200'

export const inputClass =
  'rounded-lg border-0 bg-white px-3 py-2 text-sm text-neutral-900 ring-1 ring-inset ring-neutral-200 placeholder:text-neutral-400 ' +
  'transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-neutral-900 disabled:bg-neutral-50 disabled:text-neutral-500'

export const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white ' +
  'transition hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ' +
  'disabled:cursor-not-allowed disabled:opacity-40'

export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-neutral-700 ' +
  'ring-1 ring-inset ring-neutral-200 transition hover:bg-neutral-50 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40'

export const dangerButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand-700 ' +
  'ring-1 ring-inset ring-brand-200 transition hover:bg-brand-50 disabled:opacity-40'

export const thClass = 'px-5 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-neutral-400'
export const tdClass = 'px-5 py-4 align-top'

// ─── Componentes ───────────────────────────────────────────────────────────────

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-xl bg-white p-4 text-sm ring-1 ring-inset ring-brand-200">
      <p className="font-semibold text-brand-700">Algo salió mal</p>
      <p className="mt-1 text-neutral-600">{message}</p>
    </div>
  )
}

export function PageTitle({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-neutral-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-neutral-500">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

// Tonos permitidos en el CRM: solo grises y el rojo de la marca.
export const TONE = {
  neutral: 'bg-neutral-100 text-neutral-600',
  soft: 'bg-white text-neutral-500 ring-neutral-200',
  dark: 'bg-neutral-900 text-white ring-neutral-900',
  red: 'bg-brand-50 text-brand-700 ring-brand-100',
  solidRed: 'bg-brand-600 text-white ring-brand-600',
  muted: 'bg-neutral-50 text-neutral-400',
} as const

export function Badge({ children, className = TONE.neutral }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ring-black/5 ${className}`}>
      {children}
    </span>
  )
}

export function StatCard({
  label,
  value,
  hint,
  highlight = false,
}: {
  label: string
  value: React.ReactNode
  hint?: string
  highlight?: boolean
}) {
  return (
    <div className={`${cardClass} p-5`}>
      <p className="flex items-center gap-2 text-xs font-medium text-neutral-500">
        {highlight && <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />}
        {label}
      </p>
      <p className={`mt-3 text-3xl font-semibold tracking-tight tabular-nums ${highlight ? 'text-brand-600' : 'text-neutral-900'}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-neutral-400">{hint}</p>}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center">
      <p className="font-semibold text-neutral-900">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-neutral-500">{children}</div>}
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: React.ReactNode }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="inline-flex flex-wrap gap-0.5 rounded-lg bg-neutral-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
            value === o.value ? 'bg-white text-neutral-900 shadow-sm ring-1 ring-neutral-200' : 'text-neutral-500 hover:text-neutral-900'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Avatar({ name, size = 'md' }: { name: string | null; size?: 'sm' | 'md' }) {
  const initials =
    (name ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || '?'
  const dims = size === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-10 w-10 text-xs'
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-neutral-100 font-semibold tracking-wide text-neutral-600 ring-1 ring-inset ring-neutral-200 ${dims}`}
    >
      {initials}
    </span>
  )
}
