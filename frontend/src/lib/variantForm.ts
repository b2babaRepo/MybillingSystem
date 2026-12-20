import { normBarcode } from './barcode'
import { barcodeOk } from './barcodeOk'
import type { NewProduct } from './data'

/** More than this from one form is a slip (20 sizes × 20 colours), and each one is its own item to save. */
export const MAX_VARIANTS = 200

export interface VariantCell { size: string; colour: string }
/** What is typed for one variant; an empty price or cost uses the one typed for all. */
export interface VariantInput { price: string; mrp: string; cost: string; stock: string; barcode: string; off: boolean }
export const BLANK: VariantInput = { price: '', mrp: '', cost: '', stock: '', barcode: '', off: false }
export type VariantProblem = 'price' | 'mrp' | 'number' | 'barcode' | 'barcodeUsed'

export const cellKey = (c: VariantCell) => `${c.size}|${c.colour}`.toUpperCase()

/** Adds typed values ("1 kg, 5 kg") to the chips, without repeats. */
export function addValues(have: string[], typed: string) {
  const out = [...have]
  for (const v of typed.split(/[,\n]/).map((s) => s.trim().replace(/\s+/g, ' '))) {
    if (v && !out.some((x) => x.toUpperCase() === v.toUpperCase())) out.push(v)
  }
  return out
}

const wrong = (text: string) => text.trim() !== '' && !(Number(text) >= 0)

/** What stops each ticked variant from saving, by its key. `taken`: barcodes the shop's items already have. */
export function variantProblems(cells: VariantCell[], inputs: Record<string, VariantInput>, all: { price: string }, taken: (code: string) => boolean) {
  const problems = new Map<string, VariantProblem>()
  const codes = new Map<string, number>()
  const on = cells.map((c) => ({ key: cellKey(c), row: inputs[cellKey(c)] ?? BLANK })).filter((x) => !x.row.off)
  for (const { row } of on) {
    const code = normBarcode(row.barcode)
    if (code) codes.set(code, (codes.get(code) ?? 0) + 1)
  }
  for (const { key, row } of on) {
    const price = Number(row.price.trim() || all.price)
    const code = normBarcode(row.barcode)
    if (!(price > 0)) problems.set(key, 'price')
    else if (wrong(row.mrp) || wrong(row.cost) || wrong(row.stock)) problems.set(key, 'number')
    else if (Number(row.mrp) > 0 && Number(row.mrp) < price) problems.set(key, 'mrp')
    else if (code && !barcodeOk(code)) problems.set(key, 'barcode')
    else if (code && (codes.get(code)! > 1 || taken(code))) problems.set(key, 'barcodeUsed')
  }
  return problems
}

/** The items to add, one per ticked variant. `shared` holds what they all have: unit, category, brand, tax, type names. */
export function variantItems(name: string, cells: VariantCell[], inputs: Record<string, VariantInput>, all: { price: string; cost: string }, shared: Omit<NewProduct, 'name' | 'sellingPrice' | 'costPrice' | 'openingStock'>): NewProduct[] {
  return cells.flatMap((c) => {
    const row = inputs[cellKey(c)] ?? BLANK
    if (row.off) return []
    const cost = row.cost.trim() || all.cost.trim()
    return [{
      ...shared, name: [name, c.size, c.colour].filter(Boolean).join(' '), styleName: name, size: c.size, colour: c.colour || null,
      sellingPrice: Number(row.price.trim() || all.price), costPrice: cost ? Number(cost) : null, openingStock: Number(row.stock) || null,
      mrp: Number(row.mrp) || null, barcode: normBarcode(row.barcode) || null,
    }]
  })
}
