import { describe, expect, it } from 'vitest'
import { asBags, asLoose, chargeNamed, chargeValue, exact, priceAt, typedNumber } from './entryRow'
import { cartAmount } from './stripQty'
import type { CartLine } from './data'
import type { Product } from './types'

const cement = { id: 'c', name: 'Cement', unit: 'kg', sellingPrice: 8, bagSize: 50, bagPrice: 380 } as unknown as Product
const line: CartLine = { productId: 'c', name: 'Cement', quantity: 3, unit: 'kg', unitPrice: 8 }

describe('the entry grid', () => {
  it('takes a number only once it is one', () => {
    expect(typedNumber('')).toBeNull()
    expect(typedNumber('.')).toBeNull()
    expect(typedNumber('12.')).toBe(12)
    expect(typedNumber('1,250.50')).toBe(1250.5)
    expect(typedNumber('-3')).toBeNull()
    expect(typedNumber('2kg')).toBeNull()
  })
  it('works out the price from the discount', () => {
    expect(priceAt(100, 12.5)).toBe(87.5)
    expect(priceAt(33.33, 10)).toBe(30)
    expect(priceAt(100, 0)).toBe(100)
    expect(priceAt(100, 100)).toBeNull()
    expect(priceAt(0, 10)).toBeNull()
  })
  it('turns three kg into three bags and back', () => {
    const bags = asBags(line, cement, line.quantity, 7.6)
    expect(bags).toMatchObject({ bags: 3, quantity: 150, packPrice: 380 })
    expect(cartAmount(bags)).toBe(1140)
    expect(asLoose(bags, cement)).toMatchObject({ bags: null, quantity: 3, unitPrice: 8, packPrice: null })
  })
  it('never makes a bag line of nothing', () => {
    expect(asBags({ ...line, quantity: 0.2 }, cement, 0.2, 7.6).bags).toBe(1)
  })
})

describe('charges under the grid', () => {
  it('works a percent out of the items, and keeps an amount as typed', () => {
    expect(chargeValue({ amount: '40' }, 525)).toBe(40)
    expect(chargeValue({ amount: '', percent: '2' }, 525)).toBe(10.5)
    expect(chargeValue({ amount: '' }, 525)).toBe(0)
  })
  it('knows a usual charge by its name, however it is typed', () => {
    const known: ['freight' | 'packing', string][] = [['freight', 'Freight'], ['packing', 'Packing']]
    expect(chargeNamed(' freight ', known)).toBe('freight')
    expect(chargeNamed('Labour', known)).toBeNull()
    expect(chargeNamed('', known)).toBeNull()
  })
  it('shows rupees with their paise', () => {
    expect(exact(1159)).toBe('₹1,159.00')
    expect(exact(-0.2)).toBe('−₹0.20')
    expect(exact(-0.001)).toBe('₹0.00')
  })
})
