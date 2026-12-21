import { describe, expect, it } from 'vitest'
import { aboveBatchMrp } from './batchMrp'
import { stripText } from './stripSale'

const old = { id: 'o', batchNo: 'NEAR', mrp: 100, quantity: 10, expired: false }
const fresh = { id: 'f', batchNo: 'LATE', mrp: 105, quantity: 10, expired: false }
const shelf = () => [old, fresh]
const line = (quantity: number, unitPrice: number, batchId?: string) => ({ productId: 'p', name: 'Amoxicillin', quantity, unitPrice, batchId })

describe('a price above the MRP of the pack it goes out from', () => {
  it('stops at the older batch, which sells first', () => {
    expect(aboveBatchMrp([line(1, 105)], shelf)).toEqual({ name: 'Amoxicillin', batch: 'NEAR', mrp: 100 })
    expect(aboveBatchMrp([line(1, 100)], shelf)).toBeNull()
  })
  it('lets the dearer batch go at its own MRP when it is the one picked, but not what spills into the older one', () => {
    expect(aboveBatchMrp([line(10, 105, 'f')], shelf)).toBeNull()
    expect(aboveBatchMrp([line(11, 105, 'f')], shelf)?.batch).toBe('NEAR')
  })
  it('counts what earlier lines took, skips expired packs, and says nothing when it has no batches', () => {
    expect(aboveBatchMrp([line(10, 100), line(1, 105)], shelf)).toBeNull()
    expect(aboveBatchMrp([line(1, 105)], () => [{ ...old, expired: true }, fresh])).toBeNull()
    expect(aboveBatchMrp([line(1, 105)], () => undefined)).toBeNull()
  })
})

it('calls a pack of tablets a strip even when the medicine was saved as a piece', () => {
  expect(stripText(1, 10, 'piece', (k) => k)).toBe('1 units.strip')
})
