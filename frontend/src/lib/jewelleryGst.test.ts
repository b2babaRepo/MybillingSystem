import { expect, test } from 'vitest'
import { gstBody, gstInside, type JewelleryLine } from './jewellery'

const line = (over: Partial<JewelleryLine>) => ({ metalValue: 76_944, wastageValue: 0, makingAmount: 2_700, stoneValue: 0, hallmarkCharge: 0, discount: 0, fixedPrice: false, taxable: 79_644, gst: 2_389.32, ...over }) as JewelleryLine

test('GST inside the price is what the parts come to beyond the taxable value', () => {
  expect(gstInside(line({}))).toBe(0)
  expect(gstInside(line({ taxable: 77_324.27, gst: 2_319.73 }))).toBe(2_319.73)
  expect(gstInside(line({ discount: 500, taxable: 79_144 }))).toBe(0)
  expect(gstInside(line({ fixedPrice: true, metalValue: 0, makingAmount: 0, taxable: 100 }))).toBe(0)
})

test('one choice is sent as the two switches the server reads', () => {
  expect(gstBody('plus')).toEqual({ withoutGst: false, gstIncluded: false })
  expect(gstBody('in')).toEqual({ withoutGst: false, gstIncluded: true })
  expect(gstBody('none')).toEqual({ withoutGst: true, gstIncluded: false })
})
