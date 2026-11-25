'use client'

import { useEffect, useRef } from 'react'
import type { Message, MessageSender } from '@/lib/crm/types'
import { formatDate, formatTime } from '../ui'

const SENDER_LABEL: Record<MessageSender, string> = {
  cliente: 'Cliente',
  bot: 'Bot',
  humano: 'Vos',
  campana: 'Campaña',
  seguimiento: 'Seguimiento',
}

const SENDER_TONE: Record<MessageSender, string> = {
  cliente: 'text-neutral-500',
  bot: 'text-neutral-700',
  humano: 'text-neutral-700',
  campana: 'text-neutral-700',
  seguimiento: 'text-neutral-700',
}

const dayFormat = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'America/Argentina/Buenos_Aires',
})

export default function MessageThread({ messages }: { messages: Message[] }) {
  const endRef = useRef<HTMLDivElement>(null)
  const lastId = messages[messages.length - 1]?.id

  // Bajar al último mensaje solo cuando llega uno nuevo, no en cada refresh.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [lastId])

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center bg-neutral-50 p-8 text-center text-sm text-neutral-400">
        Sin mensajes guardados para este contacto. El historial empezó a guardarse con la migración del CRM.
      </div>
    )
  }

  let lastDay = ''
  return (
    <div
      className="min-h-0 flex-1 overflow-y-auto bg-neutral-50 px-4 py-6 sm:px-10"
      style={{ backgroundImage: 'radial-gradient(rgb(163 163 163 / 0.16) 1px, transparent 1px)', backgroundSize: '18px 18px' }}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
        {messages.map((m) => {
          const day = dayFormat.format(new Date(m.created_at))
          const showDay = day !== lastDay
          lastDay = day
          const outgoing = m.direction === 'out'
          const failed = m.status === 'fallido'
          return (
            <div key={m.id}>
              {showDay && (
                <p className="my-4 text-center">
                  <span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium capitalize text-neutral-500 shadow-sm ring-1 ring-neutral-200">
                    {day}
                  </span>
                </p>
              )}
              <div className={`flex ${outgoing ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                    failed
                      ? 'rounded-br-md bg-white ring-1 ring-brand-200'
                      : outgoing
                        ? 'rounded-br-md bg-neutral-900 text-white'
                        : 'rounded-bl-md bg-white ring-1 ring-neutral-200'
                  }`}
                >
                  {outgoing && (
                    <p className={`mb-0.5 text-[11px] font-semibold ${failed ? SENDER_TONE[m.sender] : 'text-neutral-400'}`}>
                      {SENDER_LABEL[m.sender]}
                      {m.message_type === 'template' && ' · plantilla'}
                    </p>
                  )}
                  <p className={`whitespace-pre-wrap break-words ${outgoing && !failed ? 'text-white' : 'text-neutral-800'}`}>
                    {m.body || <span className="italic opacity-70">[{m.message_type}]</span>}
                  </p>
                  <p
                    className={`mt-1 text-right text-[10px] ${outgoing && !failed ? 'text-neutral-400' : 'text-neutral-400'}`}
                    title={formatDate(m.created_at)}
                  >
                    {formatTime(m.created_at)}
                  </p>
                  {failed && <p className="mt-1 text-xs font-medium text-brand-600">No se envió: {m.error}</p>}
                </div>
              </div>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>
    </div>
  )
}
