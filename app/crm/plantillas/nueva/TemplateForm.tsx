'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState } from 'react'
import {
  MAX_BUTTON_TEXT,
  MAX_BUTTONS,
  toTemplateName,
  validateDraft,
  variableNumbers,
  type TemplateButton,
  type TemplateCategory,
} from '@/lib/crm/template-draft'
import { PlusIcon } from '../../icons'
import ImageUpload from '../../ImageUpload'
import { buttonClass, cardClass, inputClass, secondaryButtonClass } from '../../ui'
import { useAction } from '../../useAction'
import WhatsAppPreview from '../../WhatsAppPreview'
import { submitTemplate } from '../actions'

const CATEGORIES: { value: TemplateCategory; title: string; text: string }[] = [
  { value: 'MARKETING', title: 'Marketing', text: 'Promos, novedades, reactivar clientes que no respondieron. Lo normal para campañas.' },
  { value: 'UTILITY', title: 'Utilidad', text: 'Sobre un pedido o presupuesto en curso (ej: "tu presupuesto está listo"). Meta la recategoriza si es promo.' },
]

const LANGUAGES = [
  { value: 'es_AR', label: 'Español (Argentina)' },
  { value: 'es', label: 'Español' },
  { value: 'en_US', label: 'Inglés (EE.UU.)' },
]

// Atajos para insertar variables con un ejemplo ya cargado.
const QUICK_VARS = [
  { label: 'Nombre del cliente', example: 'Juan' },
  { label: 'Producto', example: 'revestimiento alistonado' },
  { label: 'Otro dato', example: '' },
]

const HEADER_TYPES = [
  { value: 'none', label: 'Sin encabezado' },
  { value: 'text', label: 'Texto' },
  { value: 'image', label: 'Imagen' },
] as const
type HeaderType = (typeof HEADER_TYPES)[number]['value']

const label = 'mb-1.5 block text-sm font-medium text-neutral-700'
const hint = 'mt-1 text-xs text-neutral-400'

export default function TemplateForm() {
  const router = useRouter()
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const [title, setTitle] = useState('')
  const [name, setName] = useState('')
  const [nameTouched, setNameTouched] = useState(false)
  const [category, setCategory] = useState<TemplateCategory>('MARKETING')
  const [language, setLanguage] = useState('es_AR')
  const [headerType, setHeaderType] = useState<HeaderType>('none')
  const [header, setHeader] = useState('')
  const [headerImage, setHeaderImage] = useState('')
  const [body, setBody] = useState('')
  const [footer, setFooter] = useState('')
  const [buttons, setButtons] = useState<TemplateButton[]>([])
  const [examples, setExamples] = useState<string[]>([])
  const [showErrors, setShowErrors] = useState(false)
  const { run, isPending, error } = useAction()

  const vars = useMemo(() => variableNumbers(body), [body])
  const draft = {
    name,
    category,
    language,
    header: headerType === 'text' ? header : '',
    headerImage: headerType === 'image' ? headerImage : '',
    body,
    footer,
    buttons,
    examples,
  }
  const errors = [
    ...(headerType === 'image' && !headerImage ? ['Subí la imagen del encabezado.'] : []),
    ...validateDraft(draft),
  ]

  function onTitle(v: string) {
    setTitle(v)
    if (!nameTouched) setName(toTemplateName(v))
  }

  function insertVariable(example: string) {
    const n = (vars.at(-1) ?? 0) + 1
    const token = `{{${n}}}`
    const el = bodyRef.current
    const start = el?.selectionStart ?? body.length
    const end = el?.selectionEnd ?? body.length
    const next = body.slice(0, start) + token + body.slice(end)
    setBody(next)
    setExamples((prev) => {
      const copy = [...prev]
      copy[n - 1] = copy[n - 1] || example
      return copy
    })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  function submit() {
    setShowErrors(true)
    if (errors.length) return
    run(
      () => submitTemplate(draft),
      () => router.push(`/crm/plantillas?enviada=${encodeURIComponent(name)}`),
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {/* 1. Identificación */}
        <section className={`${cardClass} space-y-5 p-6`}>
          <h2 className="text-base font-semibold text-neutral-900">1. ¿Para qué es?</h2>
          <div>
            <label className={label} htmlFor="t-title">Nombre</label>
            <input
              id="t-title"
              value={title}
              onChange={(e) => onTitle(e.target.value)}
              placeholder="Ej: Reactivar presupuesto"
              className={`${inputClass} w-full`}
              autoFocus
            />
            <p className={hint}>
              Así queda registrada en Meta:{' '}
              <input
                value={name}
                onChange={(e) => {
                  setNameTouched(true)
                  setName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                }}
                aria-label="Nombre técnico"
                className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] text-neutral-700 outline-none focus:ring-1 focus:ring-neutral-400"
                size={Math.max(name.length, 12)}
              />
            </p>
          </div>

          <fieldset>
            <legend className={label}>Categoría</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCategory(c.value)}
                  className={`rounded-xl p-4 text-left transition ${
                    category === c.value ? 'bg-white ring-2 ring-neutral-900' : 'bg-white ring-1 ring-neutral-200 hover:ring-neutral-300'
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
                    <span className={`h-3.5 w-3.5 rounded-full ring-1 ring-inset ${category === c.value ? 'bg-brand-600 ring-brand-600' : 'ring-neutral-300'}`} />
                    {c.title}
                  </span>
                  <span className="mt-1 block text-xs text-neutral-500">{c.text}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label className={label} htmlFor="t-lang">Idioma</label>
            <select id="t-lang" value={language} onChange={(e) => setLanguage(e.target.value)} className={inputClass}>
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
          </div>
        </section>

        {/* 2. Contenido */}
        <section className={`${cardClass} space-y-5 p-6`}>
          <h2 className="text-base font-semibold text-neutral-900">2. El mensaje</h2>
          <fieldset>
            <legend className={label}>
              Encabezado <span className="font-normal text-neutral-400">(opcional)</span>
            </legend>
            <div className="mb-3 inline-flex rounded-lg bg-neutral-100 p-1">
              {HEADER_TYPES.map((h) => (
                <button
                  key={h.value}
                  type="button"
                  onClick={() => setHeaderType(h.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    headerType === h.value ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
            {headerType === 'text' && (
              <input
                id="t-header"
                aria-label="Texto del encabezado"
                value={header}
                onChange={(e) => setHeader(e.target.value)}
                maxLength={60}
                placeholder="Ej: Novedades ArcoMob"
                className={`${inputClass} w-full`}
              />
            )}
            {headerType === 'image' && (
              <>
                <ImageUpload value={headerImage} onChange={setHeaderImage} disabled={isPending} />
                <p className={hint}>Es la imagen de ejemplo para Meta y la que se usa por defecto en campañas (se puede cambiar en cada paso).</p>
              </>
            )}
          </fieldset>

          <div>
            <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
              <label className="text-sm font-medium text-neutral-700" htmlFor="t-body">Texto</label>
              <span className="text-xs tabular-nums text-neutral-400">{body.length}/1024</span>
            </div>
            <textarea
              id="t-body"
              ref={bodyRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={6}
              maxLength={1024}
              placeholder="Hola {{1}}, te escribimos de ArcoMob. ¿Pudiste ver el presupuesto que te pasamos?"
              className={`${inputClass} w-full resize-y leading-relaxed`}
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-neutral-500">Insertar variable:</span>
              {QUICK_VARS.map((v) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => insertVariable(v.example)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-neutral-600 ring-1 ring-inset ring-neutral-200 hover:ring-neutral-400"
                >
                  <PlusIcon className="h-3 w-3" />
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {vars.length > 0 && (
            <div className="rounded-xl bg-neutral-50 p-4 ring-1 ring-inset ring-neutral-200">
              <p className="text-sm font-medium text-neutral-700">Ejemplos para Meta</p>
              <p className="mb-3 text-xs text-neutral-500">Meta los usa para revisar. En cada campaña elegís el valor real (ej: el nombre del lead).</p>
              <div className="space-y-2">
                {vars.map((n) => (
                  <label key={n} className="flex items-center gap-3">
                    <span className="w-12 shrink-0 font-mono text-xs text-neutral-500">{`{{${n}}}`}</span>
                    <input
                      value={examples[n - 1] ?? ''}
                      onChange={(e) =>
                        setExamples((prev) => {
                          const copy = [...prev]
                          copy[n - 1] = e.target.value
                          return copy
                        })
                      }
                      placeholder="Ejemplo"
                      className={`${inputClass} w-full py-1.5`}
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className={label} htmlFor="t-footer">
              Pie <span className="font-normal text-neutral-400">(opcional)</span>
            </label>
            <input
              id="t-footer"
              value={footer}
              onChange={(e) => setFooter(e.target.value)}
              maxLength={60}
              placeholder="Respondé BAJA para no recibir más mensajes"
              className={`${inputClass} w-full`}
            />
            <p className={hint}>Recomendado en marketing: el CRM ya da de baja a quien responde BAJA o STOP.</p>
          </div>

          <div>
            <p className={label}>
              Botones con link <span className="font-normal text-neutral-400">(opcional, hasta {MAX_BUTTONS})</span>
            </p>
            <div className="space-y-2">
              {buttons.map((b, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[12rem_1fr_auto]">
                  <input
                    value={b.text}
                    onChange={(e) => setButtons((prev) => prev.map((x, idx) => (idx === i ? { ...x, text: e.target.value } : x)))}
                    maxLength={MAX_BUTTON_TEXT}
                    placeholder="Ver catálogo"
                    aria-label={`Texto del botón ${i + 1}`}
                    className={`${inputClass} w-full`}
                  />
                  <input
                    value={b.url}
                    onChange={(e) => setButtons((prev) => prev.map((x, idx) => (idx === i ? { ...x, url: e.target.value } : x)))}
                    placeholder="https://www.arcomob.com/productos/revestimientos-luminicos"
                    aria-label={`Link del botón ${i + 1}`}
                    className={`${inputClass} w-full`}
                  />
                  <button
                    type="button"
                    onClick={() => setButtons((prev) => prev.filter((_, idx) => idx !== i))}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-400 hover:bg-brand-50 hover:text-brand-700"
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
            {buttons.length < MAX_BUTTONS && (
              <button
                type="button"
                onClick={() => setButtons((prev) => [...prev, { text: '', url: 'https://' }])}
                className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-neutral-600 ring-1 ring-inset ring-neutral-200 hover:ring-neutral-400"
              >
                <PlusIcon className="h-3 w-3" />
                Agregar botón
              </button>
            )}
            <p className={hint}>El botón abre el link (ej: el catálogo). Texto de hasta {MAX_BUTTON_TEXT} caracteres.</p>
          </div>
        </section>

        {/* Errores + acciones */}
        {showErrors && errors.length > 0 && (
          <ul className="space-y-1 rounded-xl bg-brand-50 px-5 py-4 text-sm text-brand-700">
            {errors.map((e) => (
              <li key={e}>• {e}</li>
            ))}
          </ul>
        )}
        {error && <p className="rounded-xl bg-brand-50 px-5 py-4 text-sm text-brand-700">{error}</p>}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={() => router.push('/crm/plantillas')} className={secondaryButtonClass}>
            Cancelar
          </button>
          <button type="button" onClick={submit} disabled={isPending} className={buttonClass}>
            {isPending ? 'Enviando…' : 'Enviar a aprobación'}
          </button>
        </div>
      </div>

      {/* Vista previa */}
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-neutral-400">Así le llega</p>
        <WhatsAppPreview
          text={body}
          variables={vars.map((n) => examples[n - 1] ?? '')}
          header={draft.header}
          image={headerType === 'image' ? headerImage : null}
          footer={footer}
          buttons={buttons.map((b) => b.text)}
        />
        <div className="mt-5 space-y-2 rounded-xl bg-white p-4 text-xs text-neutral-500 ring-1 ring-neutral-200">
          <p className="font-semibold text-neutral-700">Para que Meta la apruebe</p>
          <p>• Que se entienda quién escribe (nombrá a ArcoMob).</p>
          <p>• No empieces ni termines con una variable.</p>
          <p>• Nada de mayúsculas sostenidas, muchos emojis o promesas exageradas.</p>
        </div>
      </aside>
    </div>
  )
}
