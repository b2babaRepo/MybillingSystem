import { describe, expect, it } from 'vitest'
import { afterSale } from './afterSale'
import { autoDetails, detailKind, detailLines, imeiLooksWrong, keyDetail, missingNumbers, readDetails, writeDetails } from './itemDetails'

describe('what an item is asked for', () => {
  it('goes by HSN, then the name, then the shop', () => {
    expect(detailKind({ name: 'Splendor', hsnCode: '87112029' })).toBe('vehicle')
    expect(detailKind({ name: 'Redmi mobile 128 GB' })).toBe('mobile')
    expect(detailKind({ name: 'Rotavator 6 ft', hsnCode: '84328020' })).toBe('machine')
    expect(detailKind({ name: 'Ceiling fan' }, ['hardware'])).toBe('appliance')
    expect(detailKind({ name: 'Stabilizer' }, ['electrical'])).toBe('appliance')
    expect(detailKind({ name: 'Kurti' }, ['clothes'])).toBe('clothes')
    expect(detailKind({ name: 'Toor dal' }, ['kirana'])).toBe('other')
  })
  it('does not take an accessory or a toy for the machine', () => {
    expect(detailKind({ name: 'Mobile cover' }, ['kirana'])).toBe('other')
    expect(detailKind({ name: 'Mobile charger', hsnCode: '85171300' }, ['kirana'])).toBe('other')
    expect(detailKind({ name: 'Racing car' }, ['toys'])).toBe('other')
  })
})

describe('the lines kept on the bill', () => {
  it('go in and out unchanged, with free text after them', () => {
    const text = writeDetails({ chassisNo: 'C-2', engineNo: 'E-1', colour: ' ' }, 'Free helmet\nTool kit')
    expect(text).toBe('Engine no.: E-1\nChassis no.: C-2\nFree helmet\nTool kit')
    expect(readDetails(text)).toEqual({ values: { engineNo: 'E-1', chassisNo: 'C-2' }, more: 'Free helmet\nTool kit' })
  })
  it('keeps a space or a new line being typed', () => {
    expect(readDetails(writeDetails({}, 'Free ')).more).toBe('Free ')
    expect(readDetails(writeDetails({}, 'Free\n')).more).toBe('Free\n')
    expect(readDetails(null)).toEqual({ values: {}, more: '' })
  })
  it('print with their labels in the bill language', () => {
    expect(detailLines('Engine no.: E-1\n\nNote: x', (k) => k)).toEqual(['itemDetail.f.engineNo: E-1', 'Note: x'])
  })
})

describe('what a bill fills in by itself', () => {
  const item = 'Model: RT-180\nColour: Green'
  it('is the item, with the machines picked', () => {
    expect(autoDetails(item)).toBe(item)
    expect(autoDetails(null)).toBe('')
    expect(autoDetails(item, ['Engine no.: E-1\nColour: Red'])).toBe('Model: RT-180\nEngine no.: E-1\nColour: Red')
    expect(autoDetails(item, ['Engine no.: E-1', undefined, 'Engine no.: E-2'])).toBe('Model: RT-180\nEngine no.: E-1, E-2\nColour: Green')
  })
  it('never leaves half a number', () => {
    const many = autoDetails('Model: A', Array.from({ length: 60 }, (_, i) => `Engine no.: LONG-${i}`))
    expect(many).toBe('Model: A')
  })
  it('does not give a sold machine’s numbers to the next one', () => {
    expect(afterSale(`${item}\nEngine no.: E-1`, 'Engine no.: E-1\nColour: Green')).toBe(item)
    expect(afterSale('Engine no.: E-1', 'Engine no.: E-2')).toBe('Engine no.: E-1')
  })
})

it('an IMEI is 15 digits', () => {
  expect(imeiLooksWrong('356938035643809')).toBe(false)
  expect(imeiLooksWrong('356938035643809, 356938035643810')).toBe(false)
  expect(imeiLooksWrong('35693803')).toBe(true)
  expect(imeiLooksWrong('')).toBe(false)
})

describe('the box at the top of the bill', () => {
  it('names what was sold', () => {
    expect(keyDetail([{ name: 'Dal' }, { name: 'Bike', description: 'Engine no.: E-1\nChassis no.: C-2' }])).toEqual({ field: 'chassisNo', value: 'C-2', more: 0 })
    expect(keyDetail([{ name: 'Phone', hsnCode: '8517', batch: 'S/N 356938035643809' }, { name: 'Fan', batch: 'S/N F1' }])).toEqual({ field: 'imei', value: '356938035643809', more: 1 })
    expect(keyDetail([{ name: 'Dal', batch: 'B12 exp 05/27' }])).toBeNull()
  })
})

describe('one number for each machine', () => {
  it('says which number is short, and never for one piece or an item without numbers', () => {
    const three = (text: string) => missingNumbers(text, 3)
    expect(three('Engine no.: E-1\nChassis no.: C-1')).toEqual({ field: 'engineNo', have: 1 })
    expect(three('Engine no.: E-1, E-2, E-3\nChassis no.: C-1 / C-2')).toEqual({ field: 'chassisNo', have: 2 })
    // The same number typed three times is still one machine's.
    expect(three('Engine no.: E-1, E-1, E-1')).toEqual({ field: 'engineNo', have: 1 })
    expect(three('Engine no.: E-1, E-2, E-3')).toBeNull()
    expect(three('Model: RT6\nColour: Red')).toBeNull()
    expect(missingNumbers('Engine no.: E-1', 1)).toBeNull()
    expect(missingNumbers('Engine no.: E-1', 2.5)).toBeNull()
  })
})
