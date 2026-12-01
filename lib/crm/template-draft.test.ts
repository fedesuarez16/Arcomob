import { describe, expect, it } from 'vitest'
import { buildCreatePayload, toTemplateName, validateDraft, variableNumbers, type TemplateDraft } from './template-draft'

const draft = (over: Partial<TemplateDraft> = {}): TemplateDraft => ({
  name: 'reactivar_presupuesto',
  category: 'MARKETING',
  language: 'es_AR',
  header: '',
  body: 'Hola {{1}}, ¿pudiste ver el presupuesto de revestimientos?',
  footer: '',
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
})
