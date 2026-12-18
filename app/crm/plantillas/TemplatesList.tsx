'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { ManagedTemplate } from '@/lib/crm/types'
import { PlusIcon } from '../icons'
import Modal from '../Modal'
import { Badge, EmptyState, Segmented, TONE, buttonClass, cardClass, dangerButtonClass, formatDate, secondaryButtonClass } from '../ui'
import { useAction } from '../useAction'
import { deleteTemplateAction } from './actions'

export const STATUS: Record<string, { label: string; tone: string; help?: string }> = {
  APPROVED: { label: 'Aprobada', tone: TONE.dark },
  PENDING: { label: 'En revisión', tone: TONE.soft, help: 'Meta la está revisando. Suele tardar de minutos a unas horas (máx. 24 h).' },
  IN_APPEAL: { label: 'En apelación', tone: TONE.soft },
  REJECTED: { label: 'Rechazada', tone: TONE.red },
  PAUSED: { label: 'Pausada', tone: TONE.red, help: 'Meta la pausó por quejas de clientes. No se puede enviar.' },
  DISABLED: { label: 'Deshabilitada', tone: TONE.solidRed, help: 'Meta la deshabilitó. No se puede enviar.' },
  ARCHIVED: { label: 'Archivada', tone: TONE.muted },
}

const CATEGORY_LABEL: Record<string, string> = { MARKETING: 'Marketing', UTILITY: 'Utilidad', AUTHENTICATION: 'Autenticación' }

type Filter = 'todas' | 'APPROVED' | 'PENDING' | 'REJECTED'

export default function TemplatesList({ templates }: { templates: ManagedTemplate[] }) {
  const [filter, setFilter] = useState<Filter>('todas')
  const [toDelete, setToDelete] = useState<ManagedTemplate | null>(null)
  const { run, isPending, error } = useAction()

  if (templates.length === 0) {
    return (
      <EmptyState title="Todavía no hay plantillas">
        <p>Las campañas solo pueden escribirle primero a un cliente con una plantilla aprobada por Meta.</p>
        <div className="mt-5">
          <Link href="/crm/plantillas/nueva" className={buttonClass}>
            <PlusIcon className="h-4 w-4" />
            Crear mi primera plantilla
          </Link>
        </div>
      </EmptyState>
    )
  }

  const count = (s: string) => templates.filter((t) => t.status === s).length
  const visible =
    filter === 'todas'
      ? templates
      : filter === 'REJECTED'
        ? templates.filter((t) => ['REJECTED', 'PAUSED', 'DISABLED'].includes(t.status))
        : templates.filter((t) => t.status === filter || (filter === 'PENDING' && t.status === 'IN_APPEAL'))

  return (
    <div className="space-y-4">
      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'todas', label: `Todas ${templates.length}` },
          { value: 'APPROVED', label: `Aprobadas ${count('APPROVED')}` },
          { value: 'PENDING', label: `En revisión ${count('PENDING') + count('IN_APPEAL')}` },
          { value: 'REJECTED', label: `Rechazadas ${count('REJECTED') + count('PAUSED') + count('DISABLED')}` },
        ]}
      />
      {error && <p className="text-sm text-brand-600">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((t) => {
          const st = STATUS[t.status] ?? { label: t.status, tone: TONE.neutral }
          return (
            <article key={`${t.name}-${t.language}`} className={`${cardClass} flex flex-col p-5`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm font-semibold text-neutral-900">{t.name}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {CATEGORY_LABEL[t.category] ?? t.category} · {t.language}
                    {t.variableCount > 0 && ` · ${t.variableCount} ${t.variableCount === 1 ? 'variable' : 'variables'}`}
                  </p>
                </div>
                <Badge className={`shrink-0 ring-1 ring-inset ${st.tone}`}>
                  {t.status === 'PENDING' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
                  {st.label}
                </Badge>
              </div>

              <div className="mt-4 flex-1 rounded-xl bg-neutral-50 p-3 text-[13px] leading-snug text-neutral-700 ring-1 ring-inset ring-neutral-100">
                {t.hasImageHeader && <p className="mb-1 text-xs font-medium text-neutral-500">🖼️ Encabezado con imagen</p>}
                {t.header && <p className="mb-1 font-semibold text-neutral-900">{t.header}</p>}
                <p className="line-clamp-5 whitespace-pre-wrap break-words">{t.body}</p>
                {t.footer && <p className="mt-1.5 text-[11px] text-neutral-400">{t.footer}</p>}
                {t.buttons.map((b) => (
                  <p key={b} className="mt-1.5 border-t border-neutral-200 pt-1.5 text-center text-xs font-medium text-sky-600">
                    🔗 {b}
                  </p>
                ))}
              </div>

              {t.reason && (
                <p className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700">
                  <strong>Motivo:</strong> {t.reason}
                </p>
              )}
              {!t.reason && st.help && <p className="mt-3 text-xs text-neutral-500">{st.help}</p>}

              <div className="mt-4 flex items-center justify-between text-xs text-neutral-400">
                <span>{t.updatedAt ? `Actualizada ${formatDate(t.updatedAt)}` : ''}</span>
                <button onClick={() => setToDelete(t)} className="rounded-md px-2 py-1 font-medium hover:bg-brand-50 hover:text-brand-700">
                  Eliminar
                </button>
              </div>
            </article>
          )
        })}
      </div>

      <Modal
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        title="¿Eliminar esta plantilla?"
        description="Se borra en Meta. Las campañas que la usen van a fallar al enviar, y el nombre no se puede volver a usar por 30 días."
      >
        <div className="flex justify-end gap-2">
          <button onClick={() => setToDelete(null)} className={secondaryButtonClass}>
            Cancelar
          </button>
          <button
            className={dangerButtonClass}
            disabled={isPending}
            onClick={() => toDelete && run(() => deleteTemplateAction(toDelete.name, toDelete.language), () => setToDelete(null))}
          >
            {isPending ? 'Eliminando…' : 'Sí, eliminar'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
