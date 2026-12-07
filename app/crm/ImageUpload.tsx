'use client'

import { useRef } from 'react'
import { IMAGE_ACCEPT, validateImageFile } from '@/lib/crm/media'
import { uploadHeaderImage } from './media-actions'
import { secondaryButtonClass } from './ui'
import { useAction } from './useAction'

// Sube una imagen JPG/PNG (≤ 5 MB) a Supabase Storage y devuelve su URL pública.
export default function ImageUpload({
  value,
  onChange,
  disabled,
}: {
  value: string
  onChange: (url: string) => void
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { run, isPending, error } = useAction()
  const busy = disabled || isPending

  function onFile(file: File | undefined) {
    if (!file) return
    const problem = validateImageFile(file)
    if (problem) {
      run(async () => ({ ok: false as const, error: problem }))
      return
    }
    const data = new FormData()
    data.append('file', file)
    run(() => uploadHeaderImage(data), onChange)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {value ? (
          // URL pública de Storage, no un asset del sitio: next/image no aplica (y las imágenes van sin optimizar).
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Imagen del encabezado" className="h-16 w-16 rounded-lg object-cover ring-1 ring-neutral-200" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-neutral-100 text-[10px] text-neutral-400 ring-1 ring-inset ring-neutral-200">
            Sin imagen
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className={secondaryButtonClass}>
            {isPending ? 'Subiendo…' : value ? 'Cambiar imagen' : 'Subir imagen'}
          </button>
          {value && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onChange('')}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-400 hover:bg-brand-50 hover:text-brand-700"
            >
              Quitar
            </button>
          )}
        </div>
      </div>
      <input ref={inputRef} type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <p className="text-xs text-neutral-400">JPG o PNG, hasta 5 MB.</p>
      {error && <p className="text-xs text-brand-600">{error}</p>}
    </div>
  )
}
