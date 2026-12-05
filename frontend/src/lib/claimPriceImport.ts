import { splitLine } from './catalogue'

export interface ClaimPriceRow {
  code: string | null
  name: string | null
  dp: number | null
  listPrice: number | null
  marginPercent: number | null
  portalUom?: string | null
  portalFactor?: number | null
}

// A company price list names its columns in many ways; Diversey's sheet says "Item Code", "DP" and "ECP".
const CODE = /code|sku|material|part\s*no|article/i
const NAME = /name|item|description|product|desc/i
const DP = /^\s*dp\b|dist(ributor)?\.?\s*price|landing|purchase|net\s*rate|nlc|^\s*rate\s*$/i
const LIST = /ecp|list|mrp|end\s*customer|customer\s*price|selling|retail|rsp/i
const MARGIN = /margin|%/i
const FACTOR = /factor|conversion|units?\s*per|pcs\s*per|per\s*case/i
const UOM = /uom|\bunit\b/i

/** "₹1,889.28" → 1889.28; empty → null; anything else → NaN, so the line shows as unread. */
const price = (cell: string | undefined): number | null => {
  const text = (cell ?? '').replace(/₹|rs\.?|inr|,|\s/gi, '')
  if (!text) return null
  return /^\d+(\.\d+)?%?$/.test(text) ? Number(text.replace('%', '')) : NaN
}

/**
 * A company's price list from a paste or a CSV. A header row says which column is which, in any order (the code column
 * is looked for before the name, since "Item Code" also says "item"). Without one: code, name, DP, list price, margin,
 * then the portal's unit and how many of ours make one (both optional).
 * Lines with no DP and no list price, or a price that isn't a number, come back in `errors` by line number.
 */
export function parseClaimPrices(text: string): { rows: ClaimPriceRow[]; errors: number[] } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
  const first = lines[0] ? splitLine(lines[0]) : []
  const taken = new Set<number>()
  const find = (pattern: RegExp) => {
    const i = first.findIndex((c, x) => !taken.has(x) && pattern.test(c))
    if (i >= 0) taken.add(i)
    return i
  }
  const hasHeader = first.some((c) => DP.test(c) || LIST.test(c)) && first.every((c) => Number.isNaN(price(c)) || price(c) === null)
  const columns = hasHeader ? { code: find(CODE), dp: find(DP), list: find(LIST), factor: find(FACTOR), margin: find(MARGIN), uom: find(UOM), name: find(NAME) }
    : { code: 0, name: 1, dp: 2, list: 3, margin: 4, uom: 5, factor: 6 }
  const rows: ClaimPriceRow[] = []
  const errors: number[] = []
  lines.forEach((line, i) => {
    if (hasHeader && i === 0) return
    const cells = splitLine(line)
    const at = (index: number) => (index >= 0 ? cells[index]?.trim() ?? '' : '')
    const row = {
      code: at(columns.code) || null, name: at(columns.name) || null, dp: price(at(columns.dp)), listPrice: price(at(columns.list)), marginPercent: price(at(columns.margin)),
      portalUom: at(columns.uom).toUpperCase() || undefined, portalFactor: price(at(columns.factor)) ?? undefined,
    }
    const bad = [row.dp, row.listPrice, row.marginPercent, row.portalFactor].some((v) => Number.isNaN(v))
    if (bad || (row.dp === null && row.listPrice === null) || (!row.code && !row.name)) {
      errors.push(i + 1)
      return
    }
    rows.push(row)
  })
  return { rows, errors }
}
