'use client'

import { useState } from 'react'
import { useFormStatus } from 'react-dom'
import { PlusIcon } from '../icons'
import Modal from '../Modal'
import { buttonClass, inputClass, secondaryButtonClass } from '../ui'
import { createCampaignAction } from './actions'

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={buttonClass}>
      {pending ? 'Creando…' : 'Continuar →'}
    </button>
  )
}

export default function NewCampaignButton({ label = 'Nueva campaña' }: { label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} className={buttonClass}>
        <PlusIcon className="h-4 w-4" />
        {label}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Nueva campaña"
        description="Ponele un nombre que la identifique. Después armás los mensajes, elegís a quién y cuándo se envía."
      >
        <form action={createCampaignAction} className="space-y-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Nombre de la campaña</span>
            <input
              name="name"
              required
              maxLength={120}
              autoFocus
              placeholder="Ej: Reactivar presupuestos de octubre"
              className={`${inputClass} w-full`}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>
              Cancelar
            </button>
            <SubmitButton />
          </div>
        </form>
      </Modal>
    </>
  )
}
