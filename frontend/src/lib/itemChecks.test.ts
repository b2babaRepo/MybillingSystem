import { describe, expect, it } from 'vitest'
import { itemProblems, moneyProblem, qtyProblem, sellsAtLoss } from './itemChecks'

describe('wrong values on an item', () => {
  it('says what is wrong with an amount', () => {
    expect(moneyProblem('-50')).toBe('minus')
    expect(moneyProblem('abc')).toBe('number')
    expect(moneyProblem('5 kg')).toBe('number')
    expect(moneyProblem('200.555')).toBe('paise')
    expect(moneyProblem('20000000')).toBe('big')
    for (const fine of ['', '200', '1,000', '₹ 250.50', '200.500', '.5']) expect(moneyProblem(fine)).toBeNull()
  })
  it('says what is wrong with a count', () => {
    expect(qtyProblem('-5')).toBe('minus')
    expect(qtyProblem('1.2345')).toBe('grams')
    expect(qtyProblem('200000')).toBe('bigQty')
    expect(qtyProblem('0')).toBeNull()
    expect(qtyProblem('9.5')).toBeNull()
  })
  it('lets a price go from 250 to 200', () => {
    expect(itemProblems({ price: '200', cost: '150', mrp: '260', reorder: '5', maxStock: '' }, true)).toEqual({})
  })
  it('never lets an MRP sit below the price, whichever changed', () => {
    expect(itemProblems({ price: '200', mrp: '180' }, true)).toEqual({ mrp: 'mrpBelow' })
    expect(itemProblems({ price: '300', mrp: '260' }, true)).toEqual({ mrp: 'mrpBelow' })
    expect(itemProblems({ price: '200', mrp: '200' }, true)).toEqual({})
    expect(itemProblems({ price: '200', mrp: '0' }, true)).toEqual({})
  })
  it('keeps the wholesale price under the regular one', () => {
    expect(itemProblems({ price: '200', wholesale: '220' }, true)).toEqual({ wholesale: 'wholesale' })
  })
  it('allows no price only on an item that never had one', () => {
    expect(itemProblems({ price: '' }, false)).toEqual({})
    expect(itemProblems({ price: '' }, true)).toEqual({ price: 'price' })
    expect(itemProblems({ price: '0' }, true)).toEqual({ price: 'price' })
  })
  it('asks about a cost above the price', () => {
    expect(sellsAtLoss({ price: '200', cost: '300' })).toBe(true)
    expect(sellsAtLoss({ price: '', cost: '300' })).toBe(false)
    expect(sellsAtLoss({ price: '200', cost: '200' })).toBe(false)
  })
})
