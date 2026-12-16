import { describe, expect, it } from 'vitest'
import { defaultsOf, groupHealth, gstOf, itemsBelow, type CategoryRow } from './categories'

const row = (id: string, items: number, more: Partial<CategoryRow> = {}): CategoryRow => ({
  id, name: id, parentId: null, depth: 0, kind: null, sortOrder: 0, isActive: true, items,
  defaultGstRate: null, defaultHsn: null, defaultUnit: null, targetCoverDays: null, slowAfterDays: null, ...more,
})

// Atta (no items of its own) › Whole wheat (3) and Multigrain (1); Masala sets 5% and Blends inside it takes that.
const rows = [
  row('atta', 0),
  row('wheat', 3, { parentId: 'atta', depth: 1 }),
  row('multi', 1, { parentId: 'atta', depth: 1, defaultGstRate: 0 }),
  row('masala', 2, { defaultGstRate: 5 }),
  row('blends', 4, { parentId: 'masala', depth: 1 }),
  row('shirts', 0),
  row('formal', 0, { parentId: 'shirts', depth: 1 }),
  row('old', 0, { isActive: false }),
]

describe('group health', () => {
  it('counts the items in a group and every group inside it', () => {
    expect(itemsBelow(rows, 'atta')).toBe(4)
    expect(itemsBelow(rows, 'masala')).toBe(6)
    expect(itemsBelow(rows, 'shirts')).toBe(0)
  })

  it('takes GST from the nearest group above when a group sets none', () => {
    expect(gstOf(rows, rows.find((r) => r.id === 'blends')!)).toBe(5)
    expect(gstOf(rows, rows.find((r) => r.id === 'multi')!)).toBe(0) // 0% is a rate, not "none"
    expect(gstOf(rows, rows.find((r) => r.id === 'wheat')!)).toBeNull()
  })

  it('lists what needs fixing: ungrouped items, selling groups with no GST, empty live groups', () => {
    const items = [{ categoryId: 'wheat' }, { categoryId: null, category: 'Loose' }, { categoryId: null, category: '  ' }, {}]
    const h = groupHealth(rows, items)
    expect([h.total, h.ungrouped, h.grouped]).toEqual([4, 2, 2])
    expect(h.missingGst.map((r) => r.id)).toEqual(['wheat']) // atta sells nothing itself; blends gets masala's 5%
    expect(h.empty.map((r) => r.id)).toEqual(['shirts', 'formal']) // atta has items below it; hidden 'old' is left out
  })
})

describe('new item defaults', () => {
  it('takes each of GST, HSN and unit from the group, else the nearest group above that sets it', () => {
    const tree = [
      row('masala', 0, { defaultGstRate: 5, defaultHsn: '0910', defaultUnit: 'packet' }),
      row('blends', 0, { parentId: 'masala', defaultGstRate: 12 }),
      row('garam', 0, { parentId: 'blends', defaultUnit: 'g' }),
    ]
    expect(defaultsOf(tree, tree[2])).toEqual({ gst: 12, hsn: '0910', unit: 'g' })
    expect(defaultsOf(tree, tree[0])).toEqual({ gst: 5, hsn: '0910', unit: 'packet' })
    expect(defaultsOf([row('loose', 0)], row('loose', 0))).toEqual({ gst: null, hsn: null, unit: null })
  })
})
