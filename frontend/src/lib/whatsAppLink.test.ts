import { describe, expect, it } from 'vitest'
import { whatsAppLink } from './format'

describe('whatsAppLink', () => {
  it('adds India code to a 10-digit mobile', () => expect(whatsAppLink('98123 45678', 'hi')).toBe('https://wa.me/919812345678?text=hi'))
  it('drops a leading 0', () => expect(whatsAppLink('09812345678', 'hi')).toBe('https://wa.me/919812345678?text=hi'))
  it('keeps a number that already has 91', () => expect(whatsAppLink('+91 98123 45678', 'hi')).toBe('https://wa.me/919812345678?text=hi'))
  it('no phone: lets the user pick a chat', () => expect(whatsAppLink(null, 'hi')).toBe('https://wa.me/?text=hi'))
})
