// Jewellery shop types and small helpers shared by the jewellery screens, the tag printer and the printed bill.

export type Metal = 'gold' | 'silver'
export type MakingType = 'per_gram' | 'per_gram_gross' | 'percent' | 'per_piece'

export const GOLD_PURITIES = [999, 995, 916, 750, 585] as const
/** IS 2112:2025 silver grades; a hallmarked silver piece carries a HUID like gold. */
export const SILVER_PURITIES = [999, 990, 970, 958, 925, 900, 800] as const

export interface MetalRate { metal: Metal; purity: number; sellPerGram: number; buyPerGram: number | null; setAt: string; derived: boolean }
export interface MetalRates { current: MetalRate[]; today: MetalRate[] }

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

/**
 * Today's rates as a WhatsApp message, the way shops broadcast them: gold per 10 g (24K, 22K, 18K), silver per kg.
 * Only the grades customers ask about; derived ones are included (22K from 24K) because that is the shop's rate too.
 */
export function rateMessage(rates: MetalRate[], title: string, note: string, silverLabel: string) {
  const find = (m: Metal, p: number) => rates.find((r) => r.metal === m && r.purity === p)
  const lines = [title, '']
  for (const p of [999, 916, 750]) {
    const r = find('gold', p)
    if (r) lines.push(`${karat('gold', p)} (${p}): ${inr(r.sellPerGram * 10)} / 10 g`)
  }
  for (const p of [999, 925]) {
    const r = find('silver', p)
    if (r) lines.push(`${silverLabel} ${p}: ${inr(r.sellPerGram * 1000)} / kg`)
  }
  lines.push('', note)
  return lines.join('\n')
}

export interface JewelleryPiece {
  id: string; tagNo: number; name: string; category: string | null; metal: Metal; purity: number; gross: number; stone: number; net: number
  wastagePercent: number; makingType: MakingType; makingValue: number; stoneValue: number; hallmarkCharge: number; huid: string | null
  fixedPrice: number | null; sold: boolean; soldBillId: string | null; createdAt: string; onApproval: boolean; tray: string | null; tagPrintedAt?: string | null
  /** When its photo was added; none: the counter draws the kind of piece. */
  photoAt?: string | null
  /** Owner only: what the piece cost the shop before GST; a lot's tag carries its share of the supplier's bill. */
  cost?: number | null; fromLot?: boolean
  stones?: { kind: string; labGrown: boolean; count: number; carat: number; shape: string | null; colour: string | null; clarity: string | null; certLab: string | null; certNo: string | null; ratePerCarat: number; value: number }[]
}

const paise = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/**
 * What a piece comes to at today's rate, before GST, worked out as the server does (JewelleryMath.Line): metal, wastage,
 * making, stones and hallmark, or its fixed price. Null when that purity has no rate yet. The bill itself is always the server's.
 */
export function piecePrice(p: Pick<JewelleryPiece, 'metal' | 'purity' | 'gross' | 'net' | 'wastagePercent' | 'makingType' | 'makingValue' | 'stoneValue' | 'hallmarkCharge' | 'fixedPrice'>, rates: MetalRate[]): number | null {
  if (p.fixedPrice != null) return paise(p.fixedPrice + p.hallmarkCharge)
  const rate = rates.find((r) => r.metal === p.metal && r.purity === p.purity)?.sellPerGram
  if (!rate) return null
  const metal = paise(p.net * rate)
  const wastage = paise((Math.round(p.net * p.wastagePercent * 10) / 1000) * rate)
  const making = p.makingType === 'per_gram' ? p.net * p.makingValue : p.makingType === 'per_gram_gross' ? p.gross * p.makingValue : p.makingType === 'percent' ? (metal * p.makingValue) / 100 : p.makingValue
  return paise(metal + wastage + paise(making) + p.stoneValue + p.hallmarkCharge)
}

export interface JewelleryLine {
  lineNo: number; pieceId: string | null; tagNo: number | null; name: string; metal: Metal; purity: number; gross: number; stone: number; net: number
  ratePerGram: number; metalValue: number; wastagePercent: number; wastageValue: number; makingType: MakingType; makingValue: number; makingAmount: number
  stoneValue: number; hallmarkCharge: number; huid: string | null; fixedPrice: boolean; taxable: number; gst: number
  /** Rupees off this piece, before GST; `taxable` is after it. */
  discount?: number
  /** On a bill: the piece has come back (a credit note took it). */
  returned?: boolean
}

export interface OldMetal { description: string | null; metal: Metal; gross: number; reading: number; fine: number; ratePerGram: number; deductionPercent: number; deduction: number; value: number; lessWeight?: number; testedBy?: string | null; buybackTag?: number | null }

export interface JewelleryQuote {
  lines: JewelleryLine[]; taxable: number; gst: number; roundOff: number; total: number; oldMetal: OldMetal[]; oldMetalValue: number; toPay: number
  panNeeded: boolean; cashLimit: number; problems: string[]; schemeDiscount: number; khataAdvance: number
  gstCharged: boolean; gstRegistered: boolean
  /** The 3% is inside the prices quoted: each line's `taxable` + `gst` is its price. */ gstIncluded?: boolean
}

export interface JewelleryBill { billId: string; pan: string | null; moneyPaid: number; mode: string; oldMetalValue: number; lines: JewelleryLine[]; oldMetal: OldMetal[]; depositValue?: number }

/** 916 → "22K"; silver shows its fineness (925). */
export function karat(metal: Metal, purity: number) {
  if (metal !== 'gold') return String(purity)
  return ({ 999: '24K', 995: '24K', 916: '22K', 750: '18K', 585: '14K' } as Record<number, string>)[purity] ?? String(purity)
}

/** Grams to 3 decimals, as a jewellery bill shows them. */
export const grams = (g: number) => `${g.toFixed(3)} g`

/** The tag's code: J12 (Code 128 on the tag); the bill's search reads it back. */
export const tagCode = (tagNo: number) => `J${tagNo}`

export interface JewelleryEstimateLine { pieceId: string | null; ratePerGram: number | null; makingValue: number | null; wastagePercent: number | null; discount?: number | null }
export interface JewelleryEstimateOld { description: string | null; metal: Metal; gross: number; reading: number; deductionPercent: number | null; ratePerGram: number | null; lessWeight?: number | null; testedBy?: string | null; buybackTag?: number | null }
export interface JewelleryEstimate {
  id: string; number: number; customerId: string | null; total: number; validUntil: string; billId: string | null; status: 'open' | 'billed' | 'cancelled' | 'expired'
  request: { lines: JewelleryEstimateLine[] | null; oldMetal: JewelleryEstimateOld[] | null; withoutGst?: boolean; gstIncluded?: boolean }
  quote: JewelleryQuote
}

/** How GST goes on a jewellery bill: 3% added on top, already inside the prices, or none. */
export type GstWay = 'plus' | 'in' | 'none'
export const gstBody = (way: GstWay) => ({ withoutGst: way === 'none', gstIncluded: way === 'in' })

/** The GST that sat inside a saved line's price: what its parts come to beyond its taxable value. 0 when GST was added on top. */
export function gstInside(l: JewelleryLine): number {
  if (l.fixedPrice) return 0
  const price = l.metalValue + l.wastageValue + l.makingAmount + l.stoneValue + l.hallmarkCharge - (l.discount ?? 0)
  return Math.max(0, Math.round((price - l.taxable) * 100) / 100)
}

/** What the pieces come to as quoted at the counter: with GST inside when that is the choice, else before it is added. */
export const priceBeforeTax = (q: Pick<JewelleryQuote, 'taxable' | 'gst' | 'gstIncluded'>) => Math.round((q.taxable + (q.gstIncluded ? q.gst : 0)) * 100) / 100
