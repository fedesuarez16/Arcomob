import { describe, expect, it } from 'vitest'
import { LEAD_TEMPERATURES, isLeadTemperature } from './types'

describe('isLeadTemperature', () => {
  it('acepta frío, tibio y caliente', () => {
    expect(LEAD_TEMPERATURES).toEqual(['frio', 'tibio', 'caliente'])
    for (const t of LEAD_TEMPERATURES) expect(isLeadTemperature(t)).toBe(true)
  })

  it('rechaza cualquier otro valor', () => {
    for (const v of ['', 'Caliente', 'frío', 'nuevo', null, undefined, 1]) expect(isLeadTemperature(v)).toBe(false)
  })
})
