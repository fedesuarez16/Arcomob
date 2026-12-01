import { renderPreview } from '@/lib/crm/schedule'

// Así lo ve el cliente en su teléfono. {nombre} se muestra con un nombre de ejemplo.
export default function WhatsAppPreview({
  text,
  variables,
  header,
  footer,
}: {
  text: string
  variables: string[]
  header?: string | null
  footer?: string | null
}) {
  const body = text ? renderPreview(text, variables.map((v) => v.replaceAll('{nombre}', 'Juan') || '…')) : ''
  return (
    <div className="mx-auto w-full max-w-[280px] rounded-[2.2rem] bg-neutral-900 p-2.5 shadow-xl">
      <div className="overflow-hidden rounded-[1.7rem] bg-neutral-100">
        <div className="flex items-center gap-2.5 bg-white px-4 pb-3 pt-5 ring-1 ring-neutral-200">
          <svg viewBox="0 0 40 40" className="h-8 w-8 rounded-full bg-white ring-1 ring-neutral-200" aria-hidden>
            <circle cx="20" cy="20" r="12" fill="none" stroke="#e1141e" strokeWidth="4" />
            <path d="M13 25 20 16l7 9" fill="none" stroke="#e1141e" strokeWidth="4" strokeLinejoin="round" />
          </svg>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-neutral-900">ArcoMob</p>
            <p className="text-[10px] text-neutral-400">Cuenta de empresa</p>
          </div>
        </div>
        <div className="flex min-h-[300px] flex-col justify-end gap-2 p-3">
          {body ? (
            <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-tl-md bg-white px-3 py-2 text-[13px] leading-snug text-neutral-800 shadow-sm">
              {header && <p className="mb-1 font-semibold text-neutral-900">{header}</p>}
              {body}
              {footer && <p className="mt-1.5 text-[11px] text-neutral-400">{footer}</p>}
              <p className="mt-1 text-right text-[10px] text-neutral-400">10:30</p>
            </div>
          ) : (
            <p className="px-4 pb-20 text-center text-xs text-neutral-400">Elegí una plantilla para ver cómo le llega al cliente.</p>
          )}
        </div>
      </div>
    </div>
  )
}
