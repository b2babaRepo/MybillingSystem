import { describe, expect, it } from 'vitest'
import { cleanKeys, keysReady } from './whatsAppKeys'

describe('Meta keys', () => {
  it('drops spaces and line breaks that came with a paste', () => {
    expect(cleanKeys({ wabaId: ' 118 611\n', phoneNumberId: '152 ', token: ' EAAb\nc ' })).toEqual({ wabaId: '118611', phoneNumberId: '152', token: 'EAAbc' })
  })

  it('is ready only with two number ids and a token', () => {
    expect(keysReady({ wabaId: '1', phoneNumberId: '2', token: 'EAA' })).toBe(true)
    expect(keysReady({ wabaId: '1', phoneNumberId: '+91 98', token: 'EAA' })).toBe(false)
    expect(keysReady({ wabaId: '1', phoneNumberId: '2', token: '  ' })).toBe(false)
    expect(keysReady({ wabaId: '', phoneNumberId: '2', token: 'EAA' })).toBe(false)
  })
})
