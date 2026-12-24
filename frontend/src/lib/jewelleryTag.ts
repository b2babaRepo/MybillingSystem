import { code128Modules } from './barcode'
import { tagCode, type JewelleryPiece } from './jewellery'
import { LABEL_SHEETS, type LabelSheet } from './labels'

/** How a jewellery tag looks: item and weights, purity and HUID large, or the net weight large. */
export const TAG_DESIGNS = ['weight', 'hallmark', 'big'] as const
export type TagDesign = (typeof TAG_DESIGNS)[number]

export interface TagFields { shop: boolean; gross: boolean; net: boolean; huid: boolean; qr: boolean; price: boolean }
/** What each design can show. */
export const TAG_TICKS: Record<TagDesign, (keyof TagFields)[]> = {
  weight: ['shop', 'gross', 'net', 'huid', 'qr', 'price'], hallmark: ['shop', 'gross', 'net', 'huid', 'qr', 'price'], big: ['shop', 'net', 'qr', 'price'],
}
export interface TagLook { design: TagDesign; sheet: LabelSheet; fields: TagFields; shopName: string; /** The shop's price code word. */ code: string | null }

const dumbbell = (w: number, h: number): LabelSheet => ({ id: `jwl-${w}x${h}`, w, h, cols: 1, rows: 1, top: 0, left: 0, gapX: 0, gapY: 0, roll: true })

/** Dumbbell (barbell) tags on a thermal roll, by the size of their printable flap, then the papers every shop prints on. */
export const TAG_SHEETS: LabelSheet[] = [dumbbell(55, 13), dumbbell(60, 15), dumbbell(50, 12), ...LABEL_SHEETS]

/** A fixed price in the shop's code word: JEWLORSTAX turns 1250 into JEOX. Null word: the price itself. */
export function priceInCode(price: number, word: string | null) {
  if (!word || word.length !== 10) return `₹${Math.round(price)}`
  return String(Math.round(price)).split('').map((d) => word[d === '0' ? 9 : Number(d) - 1]).join('')
}

/** The QR's side in mm, or 0 for none. */
export const qrShown = (look: Pick<TagLook, 'fields' | 'sheet'>, p: Pick<JewelleryPiece, 'huid'>) =>
  (look.fields.qr && p.huid ? Math.min(look.sheet.h - 1.6, look.sheet.w / 4) : 0)

/** The thinnest bar in mm on this piece's tag: half the tag, less the QR beside it. */
export function tagBar(look: Pick<TagLook, 'fields' | 'sheet'>, p: Pick<JewelleryPiece, 'huid' | 'tagNo'>): number {
  const qr = qrShown(look, p)
  return ((look.sheet.w - 2.4) / 2 - 1.1 - (qr ? qr + 1.1 : 0)) / ((code128Modules(tagCode(p.tagNo))?.length ?? 0) + 12)
}

const KEY = 'gk-jwl-paper'

/** The tag paper this counter used last; the size it had chosen before papers were kept whole; else the common 55 × 13 mm. */
export function getTagSheet(): LabelSheet {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved?.startsWith('{')) {
      const own = JSON.parse(saved) as LabelSheet
      if (own.w > 0 && own.h > 0 && own.cols > 0 && own.rows > 0) return own
    }
    const id = saved ?? `jwl-${localStorage.getItem('gk-jwl-tag')}`
    return TAG_SHEETS.find((s) => s.id === id) ?? (id === 'jwl-a4' ? LABEL_SHEETS[0] : TAG_SHEETS[0])
  } catch {
    return TAG_SHEETS[0]
  }
}

export function setTagSheet(sheet: LabelSheet) {
  try { localStorage.setItem(KEY, TAG_SHEETS.some((s) => s.id === sheet.id) ? sheet.id : JSON.stringify(sheet)) } catch { /* private window */ }
}

/** The piece a scan or a typed tag number names: "J51", "J-51" or "51", or its HUID. */
export function pieceFor<T extends Pick<JewelleryPiece, 'tagNo' | 'huid'>>(pieces: T[], typed: string): T | undefined {
  const text = typed.trim().toUpperCase()
  const no = text.match(/^J?-?(\d+)$/)?.[1]
  return (no && pieces.find((p) => p.tagNo === Number(no))) || (text.length === 6 ? pieces.find((p) => p.huid === text) : undefined)
}
