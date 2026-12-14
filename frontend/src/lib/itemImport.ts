import { splitLine, toNumber, UNIT_WORDS } from './catalogue'
import type { Unit } from './types'

/** The item fields a spreadsheet column can fill. */
export const IMPORT_FIELDS = ['name', 'unit', 'sellingPrice', 'costPrice', 'mrp', 'gstRate', 'hsnCode', 'barcode', 'category', 'openingStock', 'reorderLevel'] as const
export type ImportField = (typeof IMPORT_FIELDS)[number]
export type Mapping = (ImportField | null)[]

/** Header words from Vyapar, VedBill, Tally, Marg and hand-made sheets, in English and Hindi. */
const HEADER_WORDS: [ImportField, RegExp][] = [
  ['barcode', /barcode|bar code|ean|upc|item code|sku/i],
  ['hsnCode', /hsn|sac/i],
  ['gstRate', /gst|tax ?%|tax rate|igst|कर|जीएसटी/i],
  ['mrp', /\bmrp\b|max.*retail|एमआरपी/i],
  ['costPrice', /cost|purchase|buy|p\.? ?rate|खरीद/i],
  ['sellingPrice', /sale|sell|s\.? ?rate|price|rate|बिक्री|दाम|भाव/i],
  ['openingStock', /opening|stock|qty|quantity|स्टॉक|माल/i],
  ['reorderLevel', /reorder|min(imum)?|low stock/i],
  ['unit', /^\s*(unit|uom|units|इकाई|यूनिट)\s*$|unit of|primary unit/i],
  ['category', /categor|group|department|श्रेणी/i],
  ['name', /name|item|product|description|particular|नाम|सामान/i],
]

/** What a header cell means, if anything. */
export function fieldOf(head: string): ImportField | null {
  for (const [field, re] of HEADER_WORDS) if (re.test(head)) return field
  return null
}

/** The old fixed order, for a paste with no header row: name, unit, price, cost, category, stock, reorder level. */
const POSITIONAL: Mapping = ['name', 'unit', 'sellingPrice', 'costPrice', 'category', 'openingStock', 'reorderLevel']

export interface ImportGrid { cells: string[][]; hasHeader: boolean; mapping: Mapping }

/** Splits pasted (tabs from Excel) or CSV text into cells, and guesses each column's meaning from a header row. */
export function readGrid(text: string): ImportGrid {
  const cells = text.split(/\r?\n/).filter((l) => l.trim()).map(splitLine)
  const first = cells[0] ?? []
  const guessed = first.map(fieldOf)
  // A header has a name column and at least one other known word, and its "unit" cell (if any) is not a real unit.
  const hasHeader = guessed.includes('name') && guessed.filter(Boolean).length >= 2
  const mapping = hasHeader ? guessed.map((f, i) => (guessed.indexOf(f) === i ? f : null)) : first.map((_, i) => POSITIONAL[i] ?? null)
  return { cells, hasHeader, mapping }
}

const GST_RATES = new Set([0, 0.1, 0.25, 1, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40])

/** EAN-8 / EAN-13 / UPC check digit; other codes pass. */
function barcodeOk(code: string) {
  if (!/^\d+$/.test(code) || ![8, 12, 13].includes(code.length)) return /^[A-Za-z0-9]{4,30}$/.test(code)
  const digits = code.padStart(13, '0').split('').map(Number)
  const sum = digits.slice(0, 12).reduce((a, d, i) => a + d * (i % 2 === 0 ? 1 : 3), 0)
  return (10 - (sum % 10)) % 10 === digits[12]
}

export interface ItemRow {
  name: string; unit: Unit; sellingPrice: number | null; costPrice: number | null; mrp: number | null; gstRate: number | null
  hsnCode: string | null; barcode: string | null; category: string | null; openingStock: number | null; reorderLevel: number | null
}
export type RowProblem = 'unit' | 'number' | 'gst' | 'hsn' | 'barcode' | 'aboveMrp' | 'noName'
export interface CheckedRow { line: number; row?: ItemRow; problems: { problem: RowProblem; field?: ImportField; value?: string }[] }

/** Each data row as an item, or why it can't be one (row by row, so good rows still go in). */
export function checkRows(grid: ImportGrid, mapping: Mapping = grid.mapping): CheckedRow[] {
  const col = (f: ImportField) => mapping.indexOf(f)
  return grid.cells.slice(grid.hasHeader ? 1 : 0).map((cells, i) => {
    const line = i + (grid.hasHeader ? 2 : 1)
    const get = (f: ImportField) => (col(f) >= 0 ? (cells[col(f)] ?? '').trim() : '')
    const problems: CheckedRow['problems'] = []
    const num = (f: ImportField) => {
      const raw = get(f).replace(/%$/, '')
      if (!raw) return null
      const n = toNumber(raw)
      if (n === null || n < 0) problems.push({ problem: 'number', field: f, value: get(f) })
      return n
    }
    const name = get('name')
    if (!name) problems.push({ problem: 'noName' })
    const unitText = get('unit')
    const unit = unitText ? UNIT_WORDS[unitText.toLowerCase()] : 'piece'
    if (!unit) problems.push({ problem: 'unit', field: 'unit', value: unitText })
    const [sellingPrice, costPrice, mrp, gstRate, openingStock, reorderLevel] = (['sellingPrice', 'costPrice', 'mrp', 'gstRate', 'openingStock', 'reorderLevel'] as const).map(num)
    if (gstRate !== null && !GST_RATES.has(gstRate)) problems.push({ problem: 'gst', field: 'gstRate', value: get('gstRate') })
    const hsn = get('hsnCode').replace(/\s/g, '')
    if (hsn && !/^(\d{4}|\d{6}|\d{8})$/.test(hsn)) problems.push({ problem: 'hsn', field: 'hsnCode', value: hsn })
    const barcode = get('barcode').replace(/\s/g, '')
    if (barcode && !barcodeOk(barcode)) problems.push({ problem: 'barcode', field: 'barcode', value: barcode })
    if (mrp !== null && sellingPrice !== null && sellingPrice > mrp) problems.push({ problem: 'aboveMrp', field: 'sellingPrice', value: get('sellingPrice') })
    if (problems.length) return { line, problems }
    return {
      line, problems,
      row: { name, unit: unit!, sellingPrice, costPrice, mrp, gstRate, hsnCode: hsn || null, barcode: barcode || null, category: get('category') || null, openingStock, reorderLevel },
    }
  })
}
