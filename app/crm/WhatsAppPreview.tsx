import { renderPreview } from '@/lib/crm/schedule'

// Así lo ve el cliente en su teléfono. {nombre} se muestra con un nombre de ejemplo.
export default function WhatsAppPreview({
  text,
  variables,
  header,
  image,
  footer,
  buttons = [],
}: {
  text: string
  variables: string[]
  header?: string | null
  image?: string | null
  footer?: string | null
  buttons?: string[]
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
              {image !== undefined && image !== null && (
                image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" className="-mx-1 -mt-0.5 mb-2 aspect-[1.91/1] w-[calc(100%+0.5rem)] rounded-xl object-cover" />
                ) : (
                  <div className="-mx-1 -mt-0.5 mb-2 flex aspect-[1.91/1] items-center justify-center rounded-xl bg-neutral-200 text-[11px] text-neutral-500">
                    Imagen
                  </div>
                )
              )}
              {header && <p className="mb-1 font-semibold text-neutral-900">{header}</p>}
              {body}
              {footer && <p className="mt-1.5 text-[11px] text-neutral-400">{footer}</p>}
              <p className="mt-1 text-right text-[10px] text-neutral-400">10:30</p>
              {buttons.filter((b) => b.trim()).map((b, i) => (
                <p
                  key={i}
                  className="-mx-3 mt-1.5 flex items-center justify-center gap-1.5 border-t border-neutral-100 pt-2 text-[13px] font-medium text-sky-600 last:-mb-0.5"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
                  </svg>
                  {b}
                </p>
              ))}
            </div>
          ) : (
            <p className="px-4 pb-20 text-center text-xs text-neutral-400">Elegí una plantilla para ver cómo le llega al cliente.</p>
          )}
        </div>
      </div>
    </div>
  )
}
