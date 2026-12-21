/**
 * Label stock shops buy: A4 sticker sheets (the common 65, 40 and 24 per sheet) and thermal label rolls (50x25 and
 * 38x25 mm, one label across). Sizes in mm; each counter remembers its own choice, like its bill paper.
 */
export interface LabelSheet {
  id: string
  /** Label size. */
  w: number
  h: number
  /** Labels across and down, the paper's top/left margins and the gaps between labels. Rolls: 1 down. */
  cols: number
  rows: number
  top: number
  left: number
  gapX: number
  gapY: number
  /** A roll: each row of labels is its own page. */
  roll: boolean
  /** The shop's own size: what it called it. */
  name?: string
}

const a4 = (id: string, w: number, h: number, cols: number, rows: number, top: number, left: number, gapX: number, gapY = 0): LabelSheet =>
  ({ id, w, h, cols, rows, top, left, gapX, gapY, roll: false })
const roll = (id: string, w: number, h: number): LabelSheet => ({ id, w, h, cols: 1, rows: 1, top: 0, left: 0, gapX: 0, gapY: 0, roll: true })

export const LABEL_SHEETS: LabelSheet[] = [
  a4('a4-65', 38.1, 21.2, 5, 13, 10.7, 4.7, 2.5),
  a4('a4-40', 52.5, 29.7, 4, 10, 0, 0, 0),
  a4('a4-24', 63.5, 33.9, 3, 8, 12.9, 7.2, 2.5),
  roll('roll-50x25', 50, 25),
  roll('roll-38x25', 38, 25),
]

/** The shop's own size as the server keeps it. */
export interface OwnSize { id: string; name: string; roll: boolean; width: number; height: number; across: number; down: number; top: number; left: number; gapX: number; gapY: number }

export const ownSheet = (s: OwnSize): LabelSheet => ({ id: s.id, name: s.name, w: s.width, h: s.height, cols: s.across, rows: s.roll ? 1 : s.down, top: s.top, left: s.left, gapX: s.gapX, gapY: s.gapY, roll: s.roll })

/** How wide a roll's page is: its labels, the gaps between them and the edge on both sides. */
export const rollWidth = (s: LabelSheet) => Math.round((s.cols * s.w + (s.cols - 1) * s.gapX + s.left * 2) * 10) / 10

/** Why these labels can't print on their paper, or null. The server checks the same. */
export function sizeProblem(s: Omit<OwnSize, 'id' | 'name'>): 'size' | 'across' | 'tooWide' | 'offSheet' | null {
  if (!(s.width >= 10 && s.width <= 210 && s.height >= 8 && s.height <= 297)) return 'size'
  if (![s.top, s.left].every((n) => n >= 0 && n <= 60) || ![s.gapX, s.gapY].every((n) => n >= 0 && n <= 30)) return 'size'
  if (!(Number.isInteger(s.across) && s.across >= 1 && s.across <= (s.roll ? 4 : 10))) return 'across'
  if (!s.roll && !(Number.isInteger(s.down) && s.down >= 1 && s.down <= 30)) return 'across'
  const wide = s.across * s.width + (s.across - 1) * s.gapX + s.left * (s.roll ? 2 : 1)
  if (s.roll) return wide > 120 ? 'tooWide' : null
  return wide > 210.5 || s.down * s.height + (s.down - 1) * s.gapY + s.top > 297.5 ? 'offSheet' : null
}

/** What a label shows and how it is laid out. "simple" is the plain barcode label. */
export const LABEL_DESIGNS = ['simple', 'price', 'clothes', 'medicine', 'packed'] as const
export type LabelDesign = (typeof LABEL_DESIGNS)[number]

/** The least height (mm) a design needs for every line and a barcode that scans. */
export const DESIGN_HEIGHT: Record<LabelDesign, number> = { simple: 15, price: 20, clothes: 24, medicine: 20, packed: 25 }

/** Text size in mm on a packed-goods label, which has the most lines. */
export const packedText = (h: number) => Math.min(2.4, h * 0.084)

/** The height (mm) this label needs: a long "Packed by" (address, phone, FSSAI number) wraps, never cut, so it needs more. */
export function heightNeeded(design: LabelDesign, sheet: Pick<LabelSheet, 'w' | 'h'>, packer = ''): number {
  if (design !== 'packed' || !packer) return DESIGN_HEIGHT[design]
  const size = packedText(sheet.h) * 0.85
  const lines = Math.ceil((packer.length + 11) / ((sheet.w - 3.2) / (size * 0.55)))
  return Math.ceil(DESIGN_HEIGHT.packed + Math.max(0, lines - 2) * size * 1.3)
}

/** The thinnest bar in mm for a code of this many modules: label printers and scanners need about 0.17 mm. */
export const barWidth = (labelWidth: number, modules: number) => (labelWidth - 3.2) / (modules + 20)
export const THIN_BAR = 0.17

const day = (iso: string) => iso.slice(0, 10).split('-')
/** "2027-03-31" on a medicine label: 03/2027. */
export const expiryText = (iso: string) => (/^\d{4}-\d{2}/.test(iso) ? `${day(iso)[1]}/${day(iso)[0]}` : iso)
/** "2026-12-22" on a packed item: 22/12/2026. */
export const dayText = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? day(iso).reverse().join('/') : iso)

/** How much is in the pack: its pack size, else the size its name ends with ("Besan 500 g"). */
export function netText(p: { name: string; packSize?: number | null; packUnit?: string | null }): string {
  const unit = { kg: 'kg', g: 'g', litre: 'L', ml: 'ml' }[p.packUnit ?? '']
  if (p.packSize && unit) return `${p.packSize} ${unit}`
  const m = p.name.match(/(\d+(?:\.\d+)?)\s*(kg|gm|g|ltr|litre|l|ml)\b(?!.*\d\s*(?:kg|gm|g|ltr|litre|l|ml)\b)/i)
  if (!m) return ''
  const u = m[2].toLowerCase()
  return `${m[1]} ${u === 'gm' ? 'g' : u === 'ltr' || u === 'litre' || u === 'l' ? 'L' : u}`
}

const KEY = 'gk-labels'

/** The paper this counter used last: one of the common ones, or the shop's own (kept whole, so it works before the list loads). */
export function getSheet(): LabelSheet {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved?.startsWith('{')) {
      const own = JSON.parse(saved) as LabelSheet
      if (own.w > 0 && own.h > 0 && own.cols > 0 && own.rows > 0) return own
    }
    return LABEL_SHEETS.find((s) => s.id === saved) ?? LABEL_SHEETS[0]
  } catch {
    return LABEL_SHEETS[0]
  }
}

export function setSheet(sheet: LabelSheet) {
  try { localStorage.setItem(KEY, LABEL_SHEETS.some((s) => s.id === sheet.id) ? sheet.id : JSON.stringify(sheet)) } catch { /* private window */ }
}

/** The labels page by page: a sheet's worth each, skipping `skip` spots already used on the first sheet. */
export function pages<T>(labels: T[], sheet: LabelSheet, skip = 0): (T | null)[][] {
  const per = sheet.cols * sheet.rows
  const spots: (T | null)[] = [...Array<null>(per === 1 ? 0 : Math.min(Math.max(skip, 0), per - 1)).fill(null), ...labels]
  const out: (T | null)[][] = []
  for (let i = 0; i < spots.length; i += per) out.push(spots.slice(i, i + per))
  return out
}

/** The print rule: page size, no browser margins (the sheet's own margins are drawn), so labels land on the stickers. */
export function labelPageRule(sheet: LabelSheet): string {
  return sheet.roll ? `@page { size: ${rollWidth(sheet)}mm ${sheet.h}mm; margin: 0; }` : '@page { size: A4; margin: 0; }'
}
