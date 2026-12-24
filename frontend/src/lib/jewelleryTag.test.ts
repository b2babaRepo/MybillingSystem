import { expect, test } from 'vitest'
import { pieceFor, priceInCode, qrShown, tagBar, TAG_SHEETS } from './jewelleryTag'
import { THIN_BAR } from './labels'

const fields = { shop: true, gross: true, net: true, huid: true, qr: true, price: true }

test('a fixed price is written in the shop\'s code word', () => {
  expect(priceInCode(1250, 'JEWLORSTAX')).toBe('JEOX')
  expect(priceInCode(1250, null)).toBe('₹1250')
})

test('a scan, a tag number or a HUID finds the piece', () => {
  const pieces = [{ tagNo: 51, huid: 'AB12CD' }, { tagNo: 510, huid: null }]
  expect(['J51', 'J-51', '51', 'ab12cd'].map((x) => pieceFor(pieces, x)?.tagNo)).toEqual([51, 51, 51, 51])
  expect(pieceFor(pieces, '5')).toBeUndefined()
})

test('the QR takes room from the bars, and only on a hallmarked piece', () => {
  const look = { fields, sheet: TAG_SHEETS[0] }
  expect(qrShown(look, { huid: null })).toBe(0)
  expect(tagBar(look, { huid: null, tagNo: 51 })).toBeGreaterThan(THIN_BAR)
  expect(tagBar(look, { huid: 'AB12CD', tagNo: 51 })).toBeLessThan(tagBar(look, { huid: null, tagNo: 51 }))
})
