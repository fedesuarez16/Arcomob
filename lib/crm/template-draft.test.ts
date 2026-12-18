import { describe, expect, it } from 'vitest'
import { buildCreatePayload, toTemplateName, validateDraft, variableNumbers, type TemplateDraft } from './template-draft'

const draft = (over: Partial<TemplateDraft> = {}): TemplateDraft => ({
  name: 'reactivar_presupuesto',
  category: 'MARKETING',
  language: 'es_AR',
  header: '',
  body: 'Hola {{1}}, ¿pudiste ver el presupuesto de revestimientos?',
  footer: '',
  headerImage: '',
  buttons: [],
  examples: ['Juan'],
  ...over,
})

describe('toTemplateName', () => {
  it('pasa a minúsculas, saca tildes y usa guiones bajos', () => {
    expect(toTemplateName('Reactivar Presupuesto Octubre')).toBe('reactivar_presupuesto_octubre')
    expect(toTemplateName('  Promoción  ñandú!! ')).toBe('promocion_nandu')
  })
})

describe('variableNumbers', () => {
  it('devuelve los números únicos en orden', () => {
    expect(variableNumbers('Hola {{1}}, tu pedido {{2}} y {{1}}')).toEqual([1, 2])
    expect(variableNumbers('Sin variables')).toEqual([])
  })
})

describe('validateDraft', () => {
  it('acepta un borrador correcto', () => {
    expect(validateDraft(draft())).toEqual([])
  })

  it('exige nombre válido y texto', () => {
    expect(validateDraft(draft({ name: 'Con Espacios' }))).toContain('El nombre solo puede tener minúsculas, números y guiones bajos.')
    expect(validateDraft(draft({ body: '   ' }))).toContain('Escribí el texto del mensaje.')
  })

  it('exige variables consecutivas desde {{1}}', () => {
    expect(validateDraft(draft({ body: 'Hola {{2}}, ¿cómo va todo?', examples: ['x', 'y'] }))).toContain(
      'Las variables tienen que ser consecutivas: {{1}}, {{2}}, {{3}}…',
    )
  })

  it('no deja empezar ni terminar con una variable (Meta lo rechaza)', () => {
    expect(validateDraft(draft({ body: '{{1}} te escribimos de ArcoMob' }))).toContain(
      'El mensaje no puede empezar ni terminar con una variable.',
    )
    expect(validateDraft(draft({ body: 'Te escribimos de ArcoMob {{1}}' }))).toContain(
      'El mensaje no puede empezar ni terminar con una variable.',
    )
  })

  it('exige un ejemplo por variable', () => {
    expect(validateDraft(draft({ examples: [''] }))).toContain('Completá un ejemplo para cada variable.')
  })

  it('limita encabezado y pie a 60 caracteres', () => {
    expect(validateDraft(draft({ footer: 'x'.repeat(61) }))).toContain('El pie no puede superar los 60 caracteres.')
    expect(validateDraft(draft({ header: 'x'.repeat(61) }))).toContain('El encabezado no puede superar los 60 caracteres.')
  })

  it('acepta encabezado de imagen con URL https jpg/png', () => {
    expect(validateDraft(draft({ headerImage: 'https://x.supabase.co/storage/v1/object/public/crm-media/a.jpg' }))).toEqual([])
  })

  it('rechaza imagen que no sea https .jpg/.jpeg/.png', () => {
    const msg = 'La imagen tiene que ser un JPG o PNG subido (URL https).'
    expect(validateDraft(draft({ headerImage: 'http://x.com/a.jpg' }))).toContain(msg)
    expect(validateDraft(draft({ headerImage: 'https://x.com/a.gif' }))).toContain(msg)
  })

  it('acepta hasta 2 botones con link https', () => {
    const buttons = [
      { text: 'Ver catálogo', url: 'https://www.arcomob.com/productos/revestimientos-luminicos' },
      { text: 'Ver molduras', url: 'https://www.arcomob.com/productos/molduras' },
    ]
    expect(validateDraft(draft({ buttons }))).toEqual([])
  })

  it('valida texto y link de los botones', () => {
    const ok = 'https://arcomob.com'
    expect(validateDraft(draft({ buttons: [{ text: '', url: ok }] }))).toContain('Cada botón necesita un texto.')
    expect(validateDraft(draft({ buttons: [{ text: 'x'.repeat(26), url: ok }] }))).toContain(
      'El texto de un botón no puede superar los 25 caracteres.',
    )
    expect(validateDraft(draft({ buttons: [{ text: 'Ver', url: 'arcomob.com' }] }))).toContain(
      'El link de cada botón tiene que empezar con https://',
    )
    expect(validateDraft(draft({ buttons: [{ text: 'Ver', url: 'https://a.com/{{1}}' }] }))).toContain(
      'El link de cada botón tiene que empezar con https://',
    )
    expect(
      validateDraft(draft({ buttons: [1, 2, 3].map((n) => ({ text: `B${n}`, url: ok })) })),
    ).toContain('Podés poner hasta 2 botones.')
    expect(validateDraft(draft({ buttons: [{ text: 'Ver', url: ok }, { text: 'ver', url: ok }] }))).toContain(
      'Los botones no pueden tener el mismo texto.',
    )
  })

  it('no deja texto e imagen de encabezado a la vez', () => {
    expect(validateDraft(draft({ header: 'Hola', headerImage: 'https://x.com/a.png' }))).toContain(
      'El encabezado es texto o imagen, no las dos cosas.',
    )
  })
})

describe('buildCreatePayload', () => {
  it('arma el body para YCloud con ejemplos', () => {
    expect(buildCreatePayload(draft({ footer: 'ArcoMob' }), 'waba-1')).toEqual({
      wabaId: 'waba-1',
      name: 'reactivar_presupuesto',
      language: 'es_AR',
      category: 'MARKETING',
      components: [
        { type: 'BODY', text: 'Hola {{1}}, ¿pudiste ver el presupuesto de revestimientos?', example: { body_text: [['Juan']] } },
        { type: 'FOOTER', text: 'ArcoMob' },
      ],
    })
  })

  it('sin variables no manda ejemplo e incluye encabezado de texto', () => {
    const payload = buildCreatePayload(draft({ header: 'Novedades', body: 'Llegaron nuevos colores.', examples: [] }), 'w')
    expect(payload.components).toEqual([
      { type: 'HEADER', format: 'TEXT', text: 'Novedades' },
      { type: 'BODY', text: 'Llegaron nuevos colores.' },
    ])
  })

  it('agrega los botones de link al final', () => {
    const payload = buildCreatePayload(
      draft({ footer: 'ArcoMob', buttons: [{ text: ' Ver catálogo ', url: ' https://arcomob.com/catalogo ' }] }),
      'w',
    )
    expect(payload.components.at(-1)).toEqual({
      type: 'BUTTONS',
      buttons: [{ type: 'URL', text: 'Ver catálogo', url: 'https://arcomob.com/catalogo' }],
    })
  })

  it('con imagen arma HEADER IMAGE con header_url de ejemplo', () => {
    const url = 'https://x.supabase.co/storage/v1/object/public/crm-media/a.png'
    const payload = buildCreatePayload(draft({ headerImage: url, body: 'Mirá los colores.', examples: [] }), 'w')
    expect(payload.components[0]).toEqual({ type: 'HEADER', format: 'IMAGE', example: { header_url: [url] } })
  })
})
