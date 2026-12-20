import { expect, it } from 'vitest'
import { itemFound } from './itemName'

it('finds an item by its brand, size or barcode, the words in any order', () => {
  const rice = { name: 'Basmati Rice Pack', manufacturer: 'Annapurna', size: '5 kg', colour: 'Premium', barcode: '8901234567890' }
  for (const q of ['annapurna', 'rice annapurna', 'premium 5', '89012345']) expect(itemFound(rice, q)).toBe(true)
  expect(itemFound(rice, 'annapurna 10')).toBe(false)
})
