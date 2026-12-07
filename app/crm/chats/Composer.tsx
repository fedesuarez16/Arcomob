'use client'

import { useState } from 'react'
import type { WhatsAppTemplate } from '@/lib/crm/types'
import { SendIcon } from '../icons'
import TemplatePicker, { EMPTY_TEMPLATE, isTemplateComplete, type TemplateValue } from '../TemplatePicker'
import { buttonClass } from '../ui'
import { useAction } from '../useAction'
import { sendManualTemplate, sendManualText } from './actions'

export default function Composer({
  leadId,
  freeText,
  templates,
  templatesError,
}: {
  leadId: string
  freeText: boolean
  templates: WhatsAppTemplate[]
  templatesError: string | null
}) {
  const [text, setText] = useState('')
  const [template, setTemplate] = useState<TemplateValue>(EMPTY_TEMPLATE)
  const { run, isPending, error } = useAction()

  if (freeText) {
    return (
      <form
        className="border-t border-neutral-200 bg-white p-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) run(() => sendManualText(leadId, text), () => setText(''))
        }}
      >
        <div className="flex items-end gap-2 rounded-2xl bg-neutral-100 p-1.5 pl-4 ring-1 ring-inset ring-neutral-200 focus-within:ring-2 focus-within:ring-brand-500">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
            rows={1}
            placeholder="Escribí un mensaje…"
            disabled={isPending}
            className="max-h-40 min-h-[2.25rem] flex-1 resize-none border-0 bg-transparent py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-0"
          />
          <button
            type="submit"
            disabled={isPending || !text.trim()}
            aria-label="Enviar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm transition hover:bg-brand-500 disabled:opacity-40"
          >
            <SendIcon className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 px-2 text-[11px] text-neutral-400">
          {error ? <span className="text-brand-600">{error}</span> : 'Enter envía · Shift+Enter salta de línea'}
        </p>
      </form>
    )
  }

  return (
    <div className="space-y-3 border-t border-neutral-200 bg-white p-4">
      <div className="rounded-xl bg-neutral-50 px-3 py-2 text-xs text-neutral-800 ring-1 ring-inset ring-neutral-200">
        Pasaron más de 24 hs desde el último mensaje del cliente: WhatsApp solo permite escribirle con una plantilla aprobada.
      </div>
      {templatesError && <p className="text-xs text-brand-600">{templatesError}</p>}
      <TemplatePicker templates={templates} value={template} onChange={setTemplate} disabled={isPending} />
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={isPending || !isTemplateComplete(template)}
          onClick={() =>
            run(
              () =>
                sendManualTemplate(leadId, {
                  name: template.template_name,
                  language: template.template_language,
                  values: template.variables,
                  preview: template.preview,
                  headerImage: template.header_image_url,
                }),
              () => setTemplate(EMPTY_TEMPLATE),
            )
          }
          className={buttonClass}
        >
          <SendIcon className="h-4 w-4" />
          {isPending ? 'Enviando…' : 'Enviar plantilla'}
        </button>
        {error && <p className="text-xs text-brand-600">{error}</p>}
      </div>
    </div>
  )
}
