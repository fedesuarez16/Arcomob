'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { PlusIcon } from '../icons'
import Modal from '../Modal'
import { buttonClass, inputClass, secondaryButtonClass } from '../ui'
import { useAction } from '../useAction'
import { createListAction } from './actions'

export default function NewListButton({ label = 'Nueva lista' }: { label?: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const { run, isPending, error } = useAction()

  return (
    <>
      <button onClick={() => setOpen(true)} className={buttonClass}>
        <PlusIcon className="h-4 w-4" />
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nueva lista" description="Después pegás los contactos que van en ella.">
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => createListAction(name), (id) => router.push(`/crm/listas/${id}`))
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Nombre de la lista</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              autoFocus
              placeholder="Ej: Consultaron por revestimiento"
              className={`${inputClass} w-full`}
            />
          </label>
          {error && <p className="text-sm text-brand-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>
              Cancelar
            </button>
            <button type="submit" disabled={isPending} className={buttonClass}>
              {isPending ? 'Creando…' : 'Continuar →'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  )
}
