import { describe, expect, it } from 'vitest'
import { UserError } from './action-result'
import { optionalImageUrl } from './validation'

describe('optionalImageUrl', () => {
  it('vacío o null significa sin imagen', () => {
    expect(optionalImageUrl(null)).toBeNull()
    expect(optionalImageUrl('')).toBeNull()
    expect(optionalImageUrl(undefined)).toBeNull()
  })

  it('devuelve la URL válida', () => {
    expect(optionalImageUrl(' https://a.co/x.png ')).toBe('https://a.co/x.png')
  })

  it('rechaza URLs que Meta no acepta', () => {
    expect(() => optionalImageUrl('http://a.co/x.png')).toThrow(UserError)
    expect(() => optionalImageUrl(42)).toThrow(UserError)
  })
})
