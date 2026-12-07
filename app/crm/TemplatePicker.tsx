'use client'

import type { WhatsAppTemplate } from '@/lib/crm/types'
import { renderPreview } from '@/lib/crm/schedule'
import ImageUpload from './ImageUpload'
import { inputClass } from './ui'

export type TemplateValue = {
  template_name: string
  template_language: string
  variables: string[]
  preview: string
  // null = la plantilla no lleva imagen; '' = lleva imagen y falta subirla.
  header_image_url: string | null
}

export const EMPTY_TEMPLATE: TemplateValue = {
  template_name: '',
  template_language: 'es',
  variables: [],
  preview: '',
  header_image_url: null,
}

// Con plantillas de YCloud: se elige de la lista. Sin ellas (YCloud caído o sin configurar): nombre a mano.
export default function TemplatePicker({
  templates,
  value,
  onChange,
  disabled,
  hidePreview = false,
}: {
  templates: WhatsAppTemplate[]
  value: TemplateValue
  onChange: (next: TemplateValue) => void
  disabled?: boolean
  hidePreview?: boolean
}) {
  const key = (t: { name: string; language: string }) => `${t.name}::${t.language}`
  const selected = templates.find((t) => t.name === value.template_name && t.language === value.template_language)

  function pick(k: string) {
    const t = templates.find((x) => key(x) === k)
    if (!t) return onChange(EMPTY_TEMPLATE)
    onChange({
      template_name: t.name,
      template_language: t.language,
      variables: Array.from({ length: t.variableCount }, (_, i) => value.variables[i] ?? (i === 0 ? '{nombre}' : '')),
      preview: t.body,
      header_image_url: t.hasImageHeader ? (value.header_image_url || t.headerImageExample || '') : null,
    })
  }

  function setVariable(i: number, v: string) {
    const variables = [...value.variables]
    variables[i] = v
    onChange({ ...value, variables })
  }

  return (
    <div className="space-y-3">
      {templates.length > 0 ? (
        <select
          value={selected ? key(selected) : ''}
          onChange={(e) => pick(e.target.value)}
          disabled={disabled}
          className={`${inputClass} w-full`}
        >
          <option value="">Elegí una plantilla aprobada…</option>
          {templates.map((t) => (
            <option key={key(t)} value={key(t)}>
              {t.name} ({t.language}) · {t.category.toLowerCase()}
            </option>
          ))}
        </select>
      ) : (
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <input
            value={value.template_name}
            onChange={(e) => onChange({ ...value, template_name: e.target.value.trim() })}
            placeholder="nombre_de_la_plantilla"
            disabled={disabled}
            className={inputClass}
          />
          <input
            value={value.template_language}
            onChange={(e) => onChange({ ...value, template_language: e.target.value.trim() })}
            placeholder="es"
            disabled={disabled}
            className={inputClass}
          />
          <textarea
            value={value.preview}
            onChange={(e) => onChange({ ...value, preview: e.target.value })}
            placeholder="Texto de la plantilla (opcional, para el historial). Usá {{1}}, {{2}}…"
            rows={2}
            disabled={disabled}
            className={`${inputClass} col-span-2`}
          />
          <button
            type="button"
            onClick={() => onChange({ ...value, variables: [...value.variables, ''] })}
            disabled={disabled || value.variables.length >= 10}
            className="col-span-2 justify-self-start text-xs text-brand-600 hover:underline disabled:opacity-50"
          >
            + Agregar variable
          </button>
          <label className="col-span-2 flex items-center gap-2 text-xs text-neutral-600">
            <input
              type="checkbox"
              checked={value.header_image_url !== null}
              onChange={(e) => onChange({ ...value, header_image_url: e.target.checked ? '' : null })}
              disabled={disabled}
            />
            La plantilla lleva imagen en el encabezado
          </label>
        </div>
      )}

      {value.header_image_url !== null && (
        <div className="rounded-xl bg-neutral-50 p-3 ring-1 ring-inset ring-neutral-200">
          <p className="mb-2 text-sm font-medium text-neutral-700">Imagen del encabezado</p>
          <ImageUpload value={value.header_image_url} onChange={(url) => onChange({ ...value, header_image_url: url })} disabled={disabled} />
        </div>
      )}

      {value.variables.map((v, i) => (
        <label key={i} className="flex items-center gap-2 text-sm">
          <span className="w-12 shrink-0 font-mono text-xs text-neutral-500">{`{{${i + 1}}}`}</span>
          <input
            value={v}
            onChange={(e) => setVariable(i, e.target.value)}
            placeholder="Texto o {nombre}"
            disabled={disabled}
            className={`${inputClass} flex-1`}
          />
        </label>
      ))}
      {value.variables.length > 0 && (
        <p className="text-xs text-neutral-400">
          <code>{'{nombre}'}</code> se reemplaza por el primer nombre del contacto (o “cliente” si no lo tenemos).
        </p>
      )}

      {value.preview && !hidePreview && (
        <div className="whitespace-pre-wrap rounded-2xl rounded-br-md bg-neutral-900 px-3.5 py-2.5 text-sm text-white">
          {renderPreview(value.preview, value.variables.map((v) => v.replaceAll('{nombre}', 'Juan')))}
        </div>
      )}
    </div>
  )
}

export function isTemplateComplete(value: TemplateValue) {
  return Boolean(
    value.template_name &&
      value.template_language &&
      value.variables.every((v) => v.trim()) &&
      value.header_image_url !== '',
  )
}
