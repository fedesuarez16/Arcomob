import { describe, expect, it } from 'vitest'
import { buildSendComponents, imageExtension, isTemplateImageUrl, validateImageFile } from './media'

describe('validateImageFile', () => {
  it('acepta JPG y PNG de hasta 5 MB', () => {
    expect(validateImageFile({ type: 'image/jpeg', size: 1000 })).toBeNull()
    expect(validateImageFile({ type: 'image/png', size: 5 * 1024 * 1024 })).toBeNull()
  })

  it('rechaza otros formatos y archivos grandes', () => {
    expect(validateImageFile({ type: 'image/webp', size: 1000 })).toBe('La imagen tiene que ser JPG o PNG.')
    expect(validateImageFile({ type: 'image/png', size: 5 * 1024 * 1024 + 1 })).toBe('La imagen no puede pesar más de 5 MB.')
    expect(validateImageFile({ type: 'image/png', size: 0 })).toBe('El archivo está vacío.')
  })
})

describe('imageExtension', () => {
  it('mapea el tipo a la extensión que exige Meta', () => {
    expect(imageExtension('image/jpeg')).toBe('jpg')
    expect(imageExtension('image/png')).toBe('png')
  })
})

describe('isTemplateImageUrl', () => {
  it('exige https y extensión jpg/jpeg/png', () => {
    expect(isTemplateImageUrl('https://a.co/x.JPEG')).toBe(true)
    expect(isTemplateImageUrl('https://a.co/x.png?v=1')).toBe(true)
    expect(isTemplateImageUrl('http://a.co/x.png')).toBe(false)
    expect(isTemplateImageUrl('https://a.co/x.webp')).toBe(false)
    expect(isTemplateImageUrl('no es url')).toBe(false)
  })
})

describe('buildSendComponents', () => {
  it('sin variables ni imagen no manda componentes', () => {
    expect(buildSendComponents([], null)).toBeUndefined()
  })

  it('arma header de imagen y body con variables', () => {
    expect(buildSendComponents(['Juan'], 'https://a.co/x.png')).toEqual([
      { type: 'header', parameters: [{ type: 'image', image: { link: 'https://a.co/x.png' } }] },
      { type: 'body', parameters: [{ type: 'text', text: 'Juan' }] },
    ])
  })

  it('solo imagen', () => {
    expect(buildSendComponents([], 'https://a.co/x.png')).toEqual([
      { type: 'header', parameters: [{ type: 'image', image: { link: 'https://a.co/x.png' } }] },
    ])
  })
})
