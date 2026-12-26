import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readWhatsAppNext, waitFor, whatsAppNext } from './autoWhatsApp'

describe('WhatsApp after saving a bill', () => {
  beforeEach(() => {
    const kept = new Map<string, string>()
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is for the bill just saved, not another one', () => {
    whatsAppNext('bill-1', '+919812345678')
    expect(readWhatsAppNext('bill-2')).toBeNull()
    expect(readWhatsAppNext('bill-1')?.phone).toBe('+919812345678')
  })

  it('waits for the link only while the tap still counts, and again when that time is already gone', () => {
    expect(waitFor(200, true)).toBe(0)
    expect(waitFor(500, false)).toBe(3000)
    expect(waitFor(6000, false)).toBe(3500)
  })

  it('runs out after a minute, so an old bill opened later stays quiet', () => {
    whatsAppNext('bill-1', null)
    expect(readWhatsAppNext('bill-1', Date.now() + 59_000)).not.toBeNull()
    expect(readWhatsAppNext('bill-1', Date.now() + 61_000)).toBeNull()
  })
})
