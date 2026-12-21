import { describe, expect, it } from 'vitest'
import { buttonsFor, DEFAULT_BUTTONS, HARDWARE_BUTTONS, looseStep, readButtons, rupeeStep, sellsLoose, shortQty, worthOf, writeButtons } from './loose'
import { lineAmount } from './stripQty'

describe('loose goods', () => {
  it('shows small weights in grams and ml', () => {
    expect(shortQty(0.05, 'kg')).toEqual({ n: 50, unit: 'g' })
    expect(shortQty(0.25, 'litre')).toEqual({ n: 250, unit: 'ml' })
    expect(shortQty(1.5, 'kg')).toEqual({ n: 1.5, unit: 'kg' })
    expect(shortQty(0.5, 'metre')).toEqual({ n: 0.5, unit: 'metre' })
  })

  it('comes to exactly the rupees asked, at any usual rate', () => {
    for (let rate = 18; rate <= 3000; rate += 7) {
      for (const rupees of [5, 10, 15, 20, 50, 100, 500]) {
        const w = worthOf(rupees, rate)
        if ((rupees / rate) * 1000 < 3) continue
        expect(w, `₹${rupees} at ₹${rate}`).not.toBeNull()
        expect(lineAmount(w!.quantity, w!.unitPrice, 'kg')).toBe(rupees)
        expect(Math.abs(w!.quantity * 1000 - (rupees / rate) * 1000)).toBeLessThan(Math.max(4, (rupees / rate) * 5))
      }
    }
  })

  it('rounds the grams up for the customer, and down on dear goods', () => {
    expect(worthOf(15, 320)).toEqual({ quantity: 0.047, unitPrice: expect.any(Number) })
    expect(worthOf(10, 200)).toEqual({ quantity: 0.05, unitPrice: 200 })
    expect(worthOf(10, 3000)).toEqual({ quantity: 0.003, unitPrice: 3333.33 })
  })

  it('never cuts the rate for a helper allowed no discount, never passes the MRP', () => {
    for (let rate = 20; rate <= 900; rate += 11) {
      const helper = worthOf(15, rate, { noLess: true })
      if (helper) expect(helper.unitPrice).toBeGreaterThanOrEqual(rate)
      const mrp = worthOf(15, rate, { noMore: true })
      if (mrp) expect(mrp.unitPrice).toBeLessThanOrEqual(rate)
    }
  })

  it('needs a rate', () => { expect(worthOf(10, 0)).toBeNull() })

  it('steps by amounts a counter uses, and back the same way', () => {
    let q = 0.05
    const ups = [q]
    while (q < 2) { q = looseStep(q, 1); ups.push(q) }
    expect(ups).toEqual([0.05, 0.1, 0.15, 0.2, 0.25, 0.5, 0.75, 1, 2])
    const downs = [q]
    while (q > 0) { q = looseStep(q, -1); downs.push(q) }
    expect(downs).toEqual([2, 1, 0.75, 0.5, 0.25, 0.2, 0.15, 0.1, 0.05, 0])
    expect([rupeeStep(10, 1), rupeeStep(50, 1), rupeeStep(60, -1), rupeeStep(5, -1)]).toEqual([15, 60, 50, 0])
  })

  it('keeps an item’s own buttons, and nothing when they are the usual ones', () => {
    expect(readButtons(null)).toEqual(DEFAULT_BUTTONS)
    expect(readButtons('25,50|10')).toEqual({ weights: [25, 50], rupees: [10] })
    expect(readButtons('junk')).toEqual(DEFAULT_BUTTONS)
    expect(writeButtons({ weights: [50, 25, 50], rupees: [10] })).toBe('25,50|10')
    expect(writeButtons(DEFAULT_BUTTONS)).toBe('')
  })

  it('is for shops that weigh over the counter, or an item given its own buttons', () => {
    expect(sellsLoose({ unit: 'kg' }, ['kirana'])).toBe(true)
    expect(sellsLoose({ unit: 'piece' }, ['kirana'])).toBe(false)
    expect(sellsLoose({ unit: 'kg' }, ['hardware'])).toBe(true)
    expect(sellsLoose({ unit: 'litre' }, ['hardware'])).toBe(false)
    expect(sellsLoose({ unit: 'litre', looseButtons: '50|10' }, ['hardware'])).toBe(true)
  })
})

describe('buttonsFor', () => {
  it('gives a hardware shop quarter kilos and kilos, and no rupee buttons', () => {
    expect(buttonsFor({ looseButtons: null }, ['hardware'])).toEqual(HARDWARE_BUTTONS)
    expect(HARDWARE_BUTTONS.weights).toEqual([250, 500, 1000, 2000, 5000])
    expect(HARDWARE_BUTTONS.rupees).toEqual([])
  })
  it('keeps the grocery buttons where small weights are sold, and an item\'s own buttons always', () => {
    expect(buttonsFor({ looseButtons: null }, ['kirana'])).toEqual(DEFAULT_BUTTONS)
    expect(buttonsFor({ looseButtons: null }, ['hardware', 'kirana'])).toEqual(DEFAULT_BUTTONS)
    expect(buttonsFor({ looseButtons: '100,200|' }, ['hardware'])).toEqual({ weights: [100, 200], rupees: [] })
  })
})
