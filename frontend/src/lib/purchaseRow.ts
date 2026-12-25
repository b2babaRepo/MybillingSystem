/** One line of a supplier's bill as typed: every field a string, as the boxes hold it. */
export interface PurchaseRow {
  productId: string; text?: string; quantity: string; unitCost: string; batchNo: string; expiry: string; mrp: string; free: string
  discount: string; disc2?: string; scheme?: string; saleRate?: string; rateB?: string; rateC?: string; barcode?: string; gst: string
  /** Quantity, free goods and rate are typed for whole boxes; the books keep strips. */ per?: 'pack'
}

export const emptyPurchaseRow = (): PurchaseRow => ({ productId: '', quantity: '', unitCost: '', batchNo: '', expiry: '', mrp: '', free: '', discount: '', gst: '' })

/** The rate before GST: a rate typed with GST in has it taken out, as the books keep cost before GST. */
export function costEach(r: PurchaseRow, inclusive: boolean): number {
  const rate = Number(r.unitCost) || 0
  const gst = Number(r.gst) || 0
  return inclusive && gst > 0 ? Math.round((rate / (1 + gst / 100)) * 100) / 100 : rate
}

/** Two trade discounts compound: 10% then 5% is 14.5% off, as the server works it out. */
export function offOf(r: PurchaseRow): number {
  const d1 = Number(r.discount) || 0, d2 = Number(r.disc2) || 0
  return d2 > 0 ? Math.round((100 - ((100 - d1) * (100 - d2)) / 100) * 100) / 100 : d1
}

/** Before GST, after discounts. */
export const taxable = (r: PurchaseRow, inclusive: boolean) => Math.round(Number(r.quantity) * costEach(r, inclusive) * (100 - offOf(r))) / 100

/** With the GST the supplier charged on top. */
export function lineTotal(r: PurchaseRow, inclusive: boolean): number {
  const net = taxable(r, inclusive)
  return net + Math.round(net * (Number(r.gst) || 0)) / 100
}

/** A row ready to save: an item, a quantity and a rate; a medicine's batch needs its expiry and MRP. */
export const isReady = (r: PurchaseRow, medical: boolean) =>
  !!r.productId && Number(r.quantity) > 0 && r.unitCost !== '' && (!medical || !r.batchNo.trim() || (!!r.expiry && Number(r.mrp) > 0))

/** A supplier's free goods as their scheme: 50 bought with 2 free is "25+1". */
export function schemeOf(quantity: number, free: number): string {
  if (!(quantity > 0 && free > 0) || !Number.isInteger(quantity) || !Number.isInteger(free)) return ''
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  const g = gcd(quantity, free)
  return `${quantity / g}+${free / g}`
}

/**
 * A quantity too small for one whole scheme, which many distributors still bill at the scheme's rate: 4 on "11+1" is
 * charged as 11/12 of the rate each. Gives that share and the second discount that makes it, or null when it can't apply.
 */
export function partScheme(r: Pick<PurchaseRow, 'quantity' | 'scheme' | 'disc2'>): { share: string; disc2: string } | null {
  const m = /^\s*(\d+)\s*\+\s*(\d+)\s*$/.exec(r.scheme ?? '')
  const buy = Number(m?.[1]), free = Number(m?.[2]), q = Number(r.quantity)
  if (!m || !(free > 0) || !(q > 0 && q < buy) || Number(r.disc2) > 0) return null
  return { share: `${buy}/${buy + free}`, disc2: String(Math.round((10000 * free) / (buy + free)) / 100) }
}

/** The same bill number already entered for this supplier (not cancelled): what Marg warns about. */
export function repeatOf<E extends { kind: string; cancelled: boolean; note: string | null }>(entries: E[], billNo: string): E | null {
  const no = billNo.trim().toLowerCase()
  return no ? entries.find((e) => e.kind === 'bill' && !e.cancelled && (e.note ?? '').trim().toLowerCase() === no) ?? null : null
}

/** What the books keep for a row typed by the box: 2 boxes of 10 at ₹120 are 20 strips at ₹12. */
export function inUnits(r: PurchaseRow, packSize: number | null | undefined, rate: number): { quantity: number; free: number; rate: number } {
  const size = r.per === 'pack' && packSize && packSize > 0 ? packSize : 1
  const r3 = (n: number) => Math.round(n * 1000) / 1000
  return { quantity: r3(Number(r.quantity) * size), free: r3((Number(r.free) || 0) * size), rate: Math.round((rate / size) * 10000) / 10000 }
}
