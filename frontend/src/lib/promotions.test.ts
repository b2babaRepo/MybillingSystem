import { describe, expect, it } from 'vitest'
import cases from '../../../shared/promotions.cases.json'
import { applyPromotions, promoteCart, type Promotion, type PromoLine } from './promotions'

// The same cases run against the server's engine (backend tests, PromotionsTests), so both price a bill alike.
describe('promotion engine (shared cases)', () => {
  for (const c of cases) {
    it(c.name, () => {
      const result = applyPromotions(c.lines as PromoLine[], c.promotions as Promotion[], new Date(c.at))
      expect(result.parts.map((ps) => ps.map((p) => ({ quantity: p.quantity, unitPrice: p.unitPrice, offerId: p.offerId })))).toEqual(c.expect.parts)
      expect(result.billOff ? { offerId: result.billOff.offerId, amount: result.billOff.amount } : null).toEqual(c.expect.billOff)
      expect(result.saved).toBe(c.expect.saved)
    })
  }
})

describe('promoteCart', () => {
  const at = new Date('2026-11-26T06:30:00Z')
  const offer = (o: Partial<Promotion>): Promotion => ({ id: 'x', name: 'x', kind: 'percent', value: 0, startsAt: '2026-11-01T00:00:00Z', endsAt: '2026-12-31T00:00:00Z', scope: 'all', productIds: [], ...o })
  const products = [{ id: 'maggi', category: null, sellingPrice: 14 }, { id: 'oil', category: null, sellingPrice: 180 }]
  it('splits free pieces into their own line and lists what each offer saved', () => {
    const { lines, applied } = promoteCart([{ productId: 'maggi', quantity: 6, unitPrice: 14, offerId: null as string | null }], products, [offer({ id: 'b2g1', name: 'Buy 2 get 1', kind: 'buy_get', buyQty: 2, getQty: 1 })], at)
    expect(lines.map((l) => [l.quantity, l.unitPrice, l.offerId])).toEqual([[4, 14, null], [2, 0, 'b2g1']])
    expect(applied).toEqual([{ offerId: 'b2g1', offerName: 'Buy 2 get 1', saved: 28 }])
  })
  it('leaves a line with its own price or offer alone, and spreads a bill offer over every line', () => {
    const cart = [{ productId: 'oil', quantity: 1, unitPrice: 170 }, { productId: 'oil', quantity: 5, unitPrice: 180 }]
    const { lines, billOfferId, applied } = promoteCart(cart, products, [offer({ id: 'b100', name: '₹100 off', kind: 'bill_amount', value: 100, minBill: 1000 })], at)
    expect(billOfferId).toBe('b100')
    expect(applied[0].saved).toBe(100)
    expect(Math.round(lines.reduce((n, l) => n + l.quantity * l.unitPrice, 0) * 100) / 100).toBe(970)
  })
  it('adds the free item of the highest bill-value slab reached, and takes it off when the bill drops under', () => {
    const shelf = [...products, { id: 'sugar', category: null, sellingPrice: 45, name: 'Sugar', unit: 'kg' }]
    const slabs = [
      offer({ id: 'f500', name: '₹500: 1 kg sugar', kind: 'bill_free_item', minBill: 500, productIds: ['sugar'], getQty: 1, scope: 'items' }),
      offer({ id: 'f1000', name: '₹1000: 2 kg sugar', kind: 'bill_free_item', minBill: 1000, productIds: ['sugar'], getQty: 2, scope: 'items' }),
    ]
    const big = promoteCart([{ productId: 'oil', quantity: 6, unitPrice: 180, offerId: null as string | null }], shelf, slabs, at)
    expect(big.lines.at(-1)).toMatchObject({ productId: 'sugar', quantity: 2, unitPrice: 0, offerId: 'f1000' })
    expect(big.applied).toEqual([{ offerId: 'f1000', offerName: '₹1000: 2 kg sugar', saved: 90 }])
    const small = promoteCart([{ productId: 'oil', quantity: 2, unitPrice: 180, offerId: null as string | null }], shelf, slabs, at)
    expect(small.lines).toHaveLength(1)
    expect(small.free).toBeNull()
  })

  it('the free item already scanned becomes the free piece, when the rest of the bill still reaches the amount', () => {
    const shelf = [...products, { id: 'salt', category: null, sellingPrice: 27, name: 'Salt', unit: 'piece' }]
    const free = [offer({ id: 'f300', name: 'Salt free on ₹300', kind: 'bill_free_item', minBill: 300, productIds: ['salt'], getQty: 1, scope: 'items' })]
    const line = (productId: string, quantity: number, unitPrice: number) => ({ productId, quantity, unitPrice, offerId: null as string | null })
    // ₹300 of oil and the salt scanned: the salt is the free one, the bill is ₹300.
    const scanned = promoteCart([line('oil', 2, 150), line('salt', 1, 27)], shelf, free, at)
    expect(scanned.lines.map((l) => [l.productId, l.quantity, l.unitPrice])).toEqual([['oil', 2, 150], ['salt', 1, 0]])
    expect(scanned.free).toEqual({ offerName: 'Salt free on ₹300', productId: 'salt', taken: [0, 1], extra: 0 })
    // Two salts scanned: one is paid, one free.
    const two = promoteCart([line('oil', 2, 150), line('salt', 2, 27)], shelf, free, at)
    expect(two.lines.map((l) => [l.productId, l.quantity, l.unitPrice])).toEqual([['oil', 2, 150], ['salt', 1, 27], ['salt', 1, 0]])
    // Without the salt the bill is under ₹300: the salt stays paid and one more comes free on top.
    const under = promoteCart([line('oil', 2, 140), line('salt', 1, 27)], shelf, free, at)
    expect(under.lines.map((l) => [l.productId, l.quantity, l.unitPrice])).toEqual([['oil', 2, 140], ['salt', 1, 27], ['salt', 1, 0]])
    expect(under.free).toMatchObject({ taken: [0, 0], extra: 1 })
    // No salt scanned: it comes on top as its own row.
    expect(promoteCart([line('oil', 2, 150)], shelf, free, at).free).toMatchObject({ taken: [0], extra: 1 })
  })

  it('a brand free on bill value: the brand item scanned goes free, else the first one listed', () => {
    const shelf = [...products, { id: 'soap', category: null, sellingPrice: 40, name: 'Soap', unit: 'piece' }, { id: 'paste', category: null, sellingPrice: 55, name: 'Paste', unit: 'piece' }]
    const free = [offer({ id: 'brand', name: 'Brand item free on ₹300', kind: 'bill_free_item', minBill: 300, productIds: ['soap', 'paste'], getQty: 1, scope: 'items' })]
    const line = (productId: string, quantity: number, unitPrice: number) => ({ productId, quantity, unitPrice, offerId: null as string | null })
    const picked = promoteCart([line('oil', 2, 150), line('paste', 1, 55)], shelf, free, at)
    expect(picked.lines.map((l) => [l.productId, l.quantity, l.unitPrice])).toEqual([['oil', 2, 150], ['paste', 1, 0]])
    const none = promoteCart([line('oil', 2, 150)], shelf, free, at)
    expect(none.lines.at(-1)).toMatchObject({ productId: 'soap', unitPrice: 0, offerId: 'brand' })
  })

  it('an item kept out of offers takes no share of the bill discount', () => {
    const shelf = [...products, { id: 'sugar', category: null, sellingPrice: 50, name: 'Sugar', unit: 'kg', noOffers: true }]
    const bill = [offer({ id: 'b10', name: '10% off ₹200', kind: 'bill_percent', value: 10, minBill: 200, scope: 'all', productIds: [] })]
    const line = (productId: string, quantity: number, unitPrice: number) => ({ productId, quantity, unitPrice, offerId: null as string | null })
    const r = promoteCart([line('oil', 2, 150), line('sugar', 1, 50)], shelf, bill, at)
    expect(r.lines.map((l) => [l.productId, l.unitPrice])).toEqual([['oil', 135], ['sugar', 50]])
    expect(r.applied).toEqual([{ offerId: 'b10', offerName: '10% off ₹200', saved: 30 }])
  })
})
