'use client'

import { useEffect, useRef, useState } from 'react'
import type { Campaign } from '@/lib/crm/types'
import { PauseIcon, PlayIcon } from '../../icons'
import Modal from '../../Modal'
import { buttonClass, dangerButtonClass, inputClass, secondaryButtonClass } from '../../ui'
import { useAction } from '../../useAction'
import { deleteCampaignAction, renameCampaign, setCampaignStatus } from '../actions'

export default function CampaignActions({ campaign, ready }: { campaign: Campaign; ready: boolean }) {
  const { run, isPending, error } = useAction()
  const [menuOpen, setMenuOpen] = useState(false)
  const [modal, setModal] = useState<'rename' | 'delete' | null>(null)
  const [name, setName] = useState(campaign.name)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const launchLabel = campaign.status === 'borrador' ? 'Lanzar campaña' : 'Reanudar'

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        <div ref={menuRef} className="relative">
          <button onClick={() => setMenuOpen((v) => !v)} aria-label="Más opciones" className={`${secondaryButtonClass} px-2.5`}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
              <circle cx="5" cy="12" r="1.6" />
              <circle cx="12" cy="12" r="1.6" />
              <circle cx="19" cy="12" r="1.6" />
            </svg>
          </button>
          {menuOpen && (
            <div className="absolute right-0 z-20 mt-2 w-44 overflow-hidden rounded-xl bg-white py-1 shadow-lg ring-1 ring-neutral-200">
              <button
                onClick={() => {
                  setMenuOpen(false)
                  setModal('rename')
                }}
                className="block w-full px-4 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-50"
              >
                Renombrar
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false)
                  setModal('delete')
                }}
                className="block w-full px-4 py-2 text-left text-sm text-brand-700 hover:bg-brand-50"
              >
                Eliminar campaña
              </button>
            </div>
          )}
        </div>

        {campaign.status === 'activa' ? (
          <button className={secondaryButtonClass} disabled={isPending} onClick={() => run(() => setCampaignStatus(campaign.id, 'pausada'))}>
            <PauseIcon className="h-4 w-4" />
            Pausar
          </button>
        ) : campaign.status !== 'finalizada' ? (
          <button
            className={buttonClass}
            disabled={isPending || !ready}
            title={ready ? undefined : 'Completá la secuencia y agregá contactos para lanzarla'}
            onClick={() => run(() => setCampaignStatus(campaign.id, 'activa'))}
          >
            <PlayIcon className="h-4 w-4" />
            {isPending ? 'Un momento…' : launchLabel}
          </button>
        ) : null}
      </div>
      {error && <p className="text-sm text-brand-600">{error}</p>}

      <Modal open={modal === 'rename'} onClose={() => setModal(null)} title="Renombrar campaña">
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => renameCampaign(campaign.id, name), () => setModal(null))
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoFocus className={`${inputClass} w-full`} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className={secondaryButtonClass}>
              Cancelar
            </button>
            <button type="submit" disabled={isPending} className={buttonClass}>
              Guardar
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={modal === 'delete'}
        onClose={() => setModal(null)}
        title="¿Eliminar esta campaña?"
        description="Se borran sus pasos y la lista de contactos. Los mensajes ya enviados quedan en el historial de cada chat."
      >
        <div className="flex justify-end gap-2">
          <button onClick={() => setModal(null)} className={secondaryButtonClass}>
            Cancelar
          </button>
          <button className={dangerButtonClass} disabled={isPending} onClick={() => run(() => deleteCampaignAction(campaign.id))}>
            Sí, eliminar
          </button>
        </div>
      </Modal>
    </div>
  )
}
