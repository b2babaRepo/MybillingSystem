import { describe, expect, it } from 'vitest'
import type { JewelleryPiece } from './jewellery'
import { stackAlike, tagsShort } from './pieceStack'

const coin = (tagNo: number, own: Partial<JewelleryPiece> = {}): JewelleryPiece => ({
  id: `p${tagNo}`, tagNo, name: 'Silver coin', category: 'Coins', metal: 'silver', purity: 999, gross: 10, stone: 0, net: 10,
  wastagePercent: 0, makingType: 'per_gram', makingValue: 8, stoneValue: 0, hallmarkCharge: 0, huid: null, fixedPrice: null,
  sold: false, soldBillId: null, createdAt: '2026-12-01', onApproval: false, tray: null, ...own,
})
const tags = (stacks: JewelleryPiece[][]) => stacks.map((s) => s.map((p) => p.tagNo))

describe('pieces that are alike', () => {
  it('stand on one tile, whatever their tag, tray or HUID', () =>
    expect(tags(stackAlike([coin(1), coin(2, { tray: 'B', huid: 'ABC123' }), coin(3, { name: 'silver coin ' })]))).toEqual([[1, 2, 3]]))
  it('stay apart when the weight, purity or making differs', () =>
    expect(tags(stackAlike([coin(1), coin(2, { gross: 10.1, net: 10.1 }), coin(3, { purity: 925 }), coin(4, { makingValue: 9 })]))).toEqual([[1], [2], [3], [4]]))
  it('stand alone with a photo of their own, a certificate, or out on approval', () =>
    expect(tags(stackAlike([coin(1), coin(2, { photoAt: '2026-12-02' }), coin(3, { onApproval: true }), coin(4)]))).toEqual([[1, 4], [2], [3]]))
  it('names the first tags and counts the rest', () => {
    expect(tagsShort([coin(1)])).toBe('J-1')
    expect(tagsShort([coin(1), coin(2), coin(3), coin(4)])).toBe('J-1, J-2 +2')
  })
})
