import { afterEach, expect, it, vi } from 'vitest'
import { looks, setLook } from './look'

afterEach(() => vi.unstubAllGlobals())

it('keeps the light looks light on a phone set to dark, and lets the others follow it', () => {
  let light = false
  vi.stubGlobal('localStorage', { setItem: () => undefined })
  vi.stubGlobal('document', { documentElement: { dataset: {}, toggleAttribute: (name: string, on: boolean) => { if (name === 'data-light') light = on } } })
  expect(looks.filter((look) => { setLook(look); return light })).toEqual(['pro', 'unslop'])
})
