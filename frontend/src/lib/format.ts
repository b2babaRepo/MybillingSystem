import { shownLocale } from '../i18n'
import type { Product, Unit } from './types'
const wholeRupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const withPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** ₹2,640 for whole rupees, ₹2,640.50 only when there are paise. */
export const formatRupees = (amount: number) => (Number.isInteger(amount) ? wholeRupees : withPaise).format(amount)

/** "+919876543210" → "98765 43210": the way people say and read numbers here. */
export function formatPhone(phone: string | null | undefined) {
  if (!phone) return ''
  const digits = phone.replace(/\D/g, '')
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  return local.length === 10 ? `${local.slice(0, 5)} ${local.slice(5)}` : phone
}

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(shownLocale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** wa.me link with a prefilled message. The shopkeeper taps send in WhatsApp themself. */
export function whatsAppLink(phone: string | null, text: string) {
  let digits = phone?.replace(/\D/g, '') ?? ''
  // WhatsApp needs the country code: an Indian mobile typed as 10 digits (or 0 + 10) gets 91 in front.
  if (/^0?[6-9]\d{9}$/.test(digits)) digits = `91${digits.slice(-10)}`
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

/** Today in India, "2026-11-09", whatever the phone's own time zone. */
export const indiaToday = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10)

// Sizes of sheets, lengths and timber for lines sold by measure. They live here, in a file the bill, item, supplier and
// print screens already share, so they add no file of their own to what the app loads first.

/**
 * The size of each piece on a line sold by measure, and how many pieces: 3 sheets of 8×4 ft, 10 lengths of beading at
 * 7 ft, 6 planks of 12 ft × 6 in × 2 in. Lengths and sheet sides in feet; timber width and thickness in inches. The
 * server works it out the same way (SheetSizes.Measure) and refuses a line whose quantity doesn't match.
 */
export interface LineSize {
  pieces: number
  length: number
  width?: number | null
  thickness?: number | null
  /** A round log's girth in inches (cft by the Hoppus rule), instead of width × thickness. */
  girth?: number | null
}

/** Cft of a round log by the Hoppus rule: (girth in inches ÷ 4)² × length in feet ÷ 144. */
export const hoppus = (length: number, girth: number) => ((girth / 4) * (girth / 4) * length) / 144

/** The units a line can be measured in by size. */
export const sizedUnits: Unit[] = ['sq_ft', 'running_ft', 'cft', 'metre']

/** Sheet sizes a ply shop sells most, in feet. */
export const SHEET_SIZES: [number, number][] = [[8, 4], [7, 4], [8, 3], [7, 3], [6, 4], [6, 3]]

const n = (v: number) => String(Math.round(v * 100) / 100)
const ok = (v: number | null | undefined, most: number): v is number => typeof v === 'number' && v > 0 && v <= most && Math.round(v * 100) / 100 === v

/** One piece in the line's unit, and the size as printed ("8×4", "7 ft", "12′×6″×2″"); null when the size is incomplete. */
export function measure(unit: Unit, size: LineSize): { perPiece: number; label: string } | null {
  if (!(size.pieces > 0) || !ok(size.length, 200)) return null
  switch (unit) {
    case 'sq_ft': return ok(size.width, 200) ? { perPiece: size.length * size.width, label: `${n(size.length)}×${n(size.width)}` } : null
    case 'running_ft': return { perPiece: size.length, label: `${n(size.length)} ft` }
    case 'metre': return { perPiece: size.length, label: `${n(size.length)} m` }
    case 'cft':
      if (size.girth != null) return ok(size.girth, 600) ? { perPiece: hoppus(size.length, size.girth), label: `${n(size.length)}′ G${n(size.girth)}″` } : null
      return ok(size.width, 120) && ok(size.thickness, 120)
      ? { perPiece: (size.length * size.width * size.thickness) / 144, label: `${n(size.length)}′×${n(size.width)}″×${n(size.thickness)}″` } : null
    default: return null
  }
}

/** What the pieces come to in the unit, to three decimals (3 × 8×4 = 96 sq ft). */
export function sizedQuantity(unit: Unit, size: LineSize): number | null {
  const m = measure(unit, size)
  return m ? Math.round(size.pieces * m.perPiece * 1000) / 1000 : null
}

/** The size still fits the quantity (nobody typed a different one since). */
export const sizeFits = (unit: Unit, quantity: number, size: LineSize | null | undefined) =>
  !!size && Math.abs((sizedQuantity(unit, size) ?? -1) - quantity) <= 0.01

/** Whether an item is sold by a measure that sizes apply to. */
export const sheetSized = (p: Pick<Product, 'unit' | 'isService'>) => !p.isService && sizedUnits.includes(p.unit)

/** Ply grades, typed in the size grid's colour box: each thickness × grade becomes its own item, with its own price. */
export const PLY_GRADES = 'MR, BWR, BWP, Marine'
