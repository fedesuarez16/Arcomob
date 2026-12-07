'use client'

import { useState } from 'react'
import type { CampaignStep, WhatsAppTemplate } from '@/lib/crm/types'
import { PlusIcon } from '../../icons'
import TemplatePicker, { EMPTY_TEMPLATE, isTemplateComplete, type TemplateValue } from '../../TemplatePicker'
import { buttonClass, cardClass, inputClass } from '../../ui'
import { useAction } from '../../useAction'
import { saveSteps } from '../actions'
import WhatsAppPreview from '../../WhatsAppPreview'

type DraftStep = TemplateValue & { key: string; wait_days: number }

let keySeq = 0
const newKey = () => `step-${++keySeq}`
const MAX_STEPS = 10

// Editor estilo Instantly: a la izquierda la línea de tiempo de pasos, a la derecha el paso elegido.
export default function SequenceEditor({
  campaignId,
  initialSteps,
  templates,
  templatesError,
}: {
  campaignId: string
  initialSteps: CampaignStep[]
  templates: WhatsAppTemplate[]
  templatesError: string | null
}) {
  const [steps, setSteps] = useState<DraftStep[]>(() =>
    initialSteps.length
      ? initialSteps.map((s) => ({
          key: newKey(),
          wait_days: s.wait_days,
          template_name: s.template_name,
          template_language: s.template_language,
          variables: s.variables,
          preview: s.preview ?? '',
          header_image_url: s.header_image_url,
        }))
      : [{ ...EMPTY_TEMPLATE, key: newKey(), wait_days: 0 }],
  )
  const [selected, setSelected] = useState(0)
  const [dirty, setDirty] = useState(initialSteps.length === 0)
  const { run, isPending, error, notice, setNotice } = useAction()

  const currentIndex = Math.min(selected, steps.length - 1)
  const current = steps[currentIndex]
  const complete = steps.every(isTemplateComplete)

  function update(next: DraftStep[]) {
    setSteps(next)
    setDirty(true)
    setNotice(null)
  }
  const patch = (i: number, change: Partial<DraftStep>) => update(steps.map((s, idx) => (idx === i ? { ...s, ...change } : s)))

  function addStep() {
    update([...steps, { ...EMPTY_TEMPLATE, key: newKey(), wait_days: 3 }])
    setSelected(steps.length)
  }

  function removeStep(i: number) {
    const next = steps.filter((_, idx) => idx !== i)
    update(next.length ? next : [{ ...EMPTY_TEMPLATE, key: newKey(), wait_days: 0 }])
    setSelected(Math.max(0, i - 1))
  }

  function save() {
    run(
      () =>
        saveSteps(
          campaignId,
          steps.map(({ wait_days, template_name, template_language, variables, preview, header_image_url }) => ({
            wait_days,
            template_name,
            template_language,
            variables,
            preview,
            header_image_url,
          })),
        ),
      () => {
        setDirty(false)
        setNotice('Secuencia guardada')
      },
    )
  }

  return (
    <div className="space-y-4">
      {/* Barra de guardado */}
      <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3 px-5 py-3`}>
        <p className="text-sm text-neutral-500">
          {steps.length} {steps.length === 1 ? 'paso' : 'pasos'} · cada paso es una plantilla aprobada por Meta. Si el contacto
          responde, no recibe los siguientes.
        </p>
        <div className="flex items-center gap-3">
          {error ? (
            <span className="text-sm text-brand-600">{error}</span>
          ) : notice ? (
            <span className="text-sm text-neutral-500">✓ {notice}</span>
          ) : dirty ? (
            <span className="text-sm text-neutral-400">{complete ? 'Cambios sin guardar' : 'Completá la plantilla de cada paso'}</span>
          ) : null}
          <button className={buttonClass} disabled={isPending || !dirty || !complete} onClick={save}>
            {isPending ? 'Guardando…' : 'Guardar secuencia'}
          </button>
        </div>
      </div>
      {templatesError && <p className="text-sm text-neutral-500">{templatesError}</p>}

      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        {/* Línea de tiempo */}
        <ol>
          {steps.map((step, i) => {
            const isSelected = i === currentIndex
            const ok = isTemplateComplete(step)
            return (
              <li key={step.key}>
                {i > 0 && (
                  <div className="flex items-center gap-3 py-1.5 pl-[1.4rem]">
                    <span className="h-8 w-px bg-neutral-300" />
                    <span className="text-xs text-neutral-500">
                      Esperar <strong className="text-neutral-900">{step.wait_days}</strong> {step.wait_days === 1 ? 'día' : 'días'}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(i)}
                  className={`flex w-full items-center gap-3 rounded-xl bg-white p-3 text-left transition ${
                    isSelected ? 'shadow-sm ring-2 ring-neutral-900' : 'ring-1 ring-neutral-200 hover:ring-neutral-300'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      isSelected ? 'bg-brand-600 text-white' : 'bg-neutral-100 text-neutral-600'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-neutral-900">Paso {i + 1}</span>
                    <span className={`block truncate text-xs ${ok ? 'font-mono text-neutral-500' : 'text-brand-600'}`}>
                      {ok ? step.template_name : 'Falta elegir la plantilla'}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
          {steps.length < MAX_STEPS && (
            <li className="pt-3">
              <button
                type="button"
                onClick={addStep}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 p-3 text-sm font-medium text-neutral-500 transition hover:border-neutral-400 hover:bg-white hover:text-neutral-900"
              >
                <PlusIcon className="h-4 w-4" />
                Agregar paso
              </button>
            </li>
          )}
        </ol>

        {/* Editor del paso elegido */}
        <section className={`${cardClass} grid gap-8 p-6 xl:grid-cols-[1fr_300px]`}>
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-neutral-900">Paso {currentIndex + 1}</h3>
                <p className="text-sm text-neutral-500">
                  {currentIndex === 0
                    ? 'Se envía apenas se lanza la campaña, dentro del horario elegido.'
                    : 'Se envía solo si el contacto no respondió al paso anterior.'}
                </p>
              </div>
              {steps.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeStep(currentIndex)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-400 hover:bg-brand-50 hover:text-brand-700"
                >
                  Eliminar paso
                </button>
              )}
            </div>

            {currentIndex > 0 && (
              <label className="flex flex-wrap items-center gap-2 rounded-xl bg-neutral-50 p-4 text-sm text-neutral-700 ring-1 ring-inset ring-neutral-200">
                Enviar
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={current.wait_days}
                  onChange={(e) => patch(currentIndex, { wait_days: Number(e.target.value) })}
                  className={`${inputClass} w-20 py-1.5 text-center`}
                />
                días después del paso {currentIndex}, si no respondió.
              </label>
            )}

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium text-neutral-700">Plantilla de WhatsApp</p>
                <a href="/crm/plantillas/nueva" target="_blank" className="text-xs font-medium text-neutral-500 hover:text-neutral-900 hover:underline">
                  + Crear plantilla nueva
                </a>
              </div>
              <TemplatePicker
                key={current.key}
                templates={templates}
                value={current}
                onChange={(value) => patch(currentIndex, value)}
                disabled={isPending}
                hidePreview
              />
            </div>
          </div>

          <div>
            <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-neutral-400">Así le llega</p>
            <WhatsAppPreview text={current.preview} variables={current.variables} image={current.header_image_url} />
          </div>
        </section>
      </div>
    </div>
  )
}
