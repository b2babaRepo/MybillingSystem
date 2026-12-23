import type { ReactNode } from 'react'
import { code128Modules, ean13Digits, ean13Modules } from '../lib/barcode'
import { formatRupees } from '../lib/format'
import { dayText, expiryText, netText, packedText, rollWidth, type LabelDesign, type LabelSheet } from '../lib/labels'
import { variantLabel } from '../lib/styles'
import type { Product } from '../lib/types'

/** The bars of a code, "1" for black: EAN-13 for pack and shop codes, Code 128 for any other. */
export const modulesOf = (code: string) => { const digits = ean13Digits(code); return digits ? ean13Modules(digits) : code128Modules(code) }

/** A barcode as SVG bars stretched to the space it is given, so whatever the item carries scans at the counter. */
function Bars({ code, showText }: { code: string; showText: boolean }) {
  const bits = modulesOf(code)
  if (!bits) return <p className="text-center font-mono text-[2.4mm]">{code}</p>
  // A quiet zone of 10 modules each side: scanners need the blank space to find the code.
  const quiet = 10
  const width = bits.length + quiet * 2
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <svg viewBox={`0 0 ${width} 30`} preserveAspectRatio="none" className="min-h-0 w-full flex-1" role="img" aria-label={code}>
        {bits.split('').map((b, i) => (b === '1' ? <rect key={i} x={quiet + i} y={0} width={1.02} height={30} fill="#000" /> : null))}
      </svg>
      {showText && <p className="text-center font-mono text-[2.2mm] leading-none tracking-[0.3mm]">{ean13Digits(code) ?? code}</p>}
    </div>
  )
}

export interface LabelFields { shop: boolean; name: boolean; mrp: boolean; price: boolean; code: boolean }
/** Typed for one item: its batch and expiry, or how much is in the pack. */
export interface LabelExtra { batch?: string; expiry?: string; net?: string }
/** Typed once for every label of the print. */
export interface LabelDates { packedOn: string; bestBefore: string; packer: string }
export interface LabelLook { design: LabelDesign; sheet: LabelSheet; shopName: string; fields: LabelFields; extras: Record<string, LabelExtra>; dates: LabelDates }

/** One label at its real size. The words on it stay in English, as on any pack. */
export function Label({ p, look }: { p: Product | null; look: LabelLook }) {
  const { design, sheet, shopName, extras, dates } = look
  const box = { width: `${sheet.w}mm`, height: `${sheet.h}mm` }
  if (!p) return <div style={box} />
  // Text sized from the label's height, so the same layout fits 21 mm stickers and 34 mm ones.
  const small = Math.min(2.6, sheet.h * 0.1)
  const size = (n: number) => ({ fontSize: `${n}mm` })
  const variant = variantLabel(p)
  // 0 means "price not set yet": a label never says ₹0.
  const fields = { ...look.fields, price: look.fields.price && p.sellingPrice > 0 }
  const extra = extras[p.id] ?? {}
  const mrp = p.mrp || (p.sellingPrice > 0 ? p.sellingPrice : null)
  const off = !!p.mrp && p.mrp > p.sellingPrice && p.sellingPrice > 0
  const shop = fields.shop && <span style={size(small)} className="truncate font-semibold">{shopName}</span>
  const bars = p.barcode ? <Bars code={p.barcode} showText={fields.code} /> : <span className="flex-1" />
  // data-light: a label is white paper with black ink, in dark mode too.
  const frame = (children: ReactNode) => <div data-light style={{ ...box, padding: '1.2mm 1.6mm', breakInside: 'avoid' }} className="flex flex-col overflow-hidden bg-white leading-tight text-black">{children}</div>

  if (design === 'price') return frame(<>
    {shop}
    {fields.name && <span style={size(small)} className="truncate font-bold">{p.styleName || p.name}{variant ? ` · ${variant}` : ''}</span>}
    {fields.price && <span className="flex items-baseline gap-[1.5mm] truncate">
      <b style={size(Math.min(7, sheet.h * 0.24))} className="leading-none">{formatRupees(p.sellingPrice)}</b>
      {fields.mrp && off && <s style={size(small)}>MRP {formatRupees(p.mrp!)}</s>}
    </span>}
    {bars}
  </>)
  if (design === 'clothes') return frame(<>
    {shop}
    {fields.name && <span style={size(small)} className="truncate font-bold">{p.styleName || p.name}</span>}
    <span className="flex items-center justify-between gap-[1mm]">
      <span style={size(small)} className="min-w-0 truncate">{p.colour}</span>
      {p.size && <b style={size(Math.min(5, sheet.h * 0.18))} className="shrink-0 border-[0.3mm] border-black px-[1mm] leading-none">{p.size}</b>}
    </span>
    <span style={size(small)} className="truncate">
      {fields.mrp && !!p.mrp && (fields.price && off ? <s>MRP {formatRupees(p.mrp)}</s> : <>MRP {formatRupees(p.mrp)}</>)}
      {fields.price && (!fields.mrp || !p.mrp || off) && <b style={size(small * 1.3)}> {formatRupees(p.sellingPrice)}</b>}
    </span>
    {bars}
  </>)
  if (design === 'medicine') return frame(<>
    {shop}
    {fields.name && <span style={size(small)} className="truncate font-bold">{p.name}</span>}
    <span style={size(small)} className="flex justify-between gap-[1mm]">
      <span className="min-w-0 truncate">{extra.batch ? `Batch ${extra.batch}` : ''}</span>{extra.expiry && <b className="shrink-0">Exp {expiryText(extra.expiry)}</b>}
    </span>
    {fields.mrp && mrp && <span style={size(small)} className="truncate">MRP {formatRupees(mrp)}{p.rack ? ` · Rack ${p.rack}` : ''}</span>}
    {bars}
  </>)
  if (design === 'packed') {
    const net = extra.net ?? netText(p)
    // Many lines: smaller text, and the packer's line stands for the shop's name, so the barcode keeps its height.
    const tight = packedText(sheet.h)
    return frame(<>
      {!dates.packer && shop}
      {fields.name && <span style={size(tight * 1.15)} className="truncate font-bold">{p.name}</span>}
      <span style={size(tight)} className="flex justify-between gap-[1mm]"><span className="min-w-0 truncate">{net && <>Net Qty <b>{net}</b></>}</span>{dates.packedOn && <span className="shrink-0">Packed {dayText(dates.packedOn)}</span>}</span>
      {fields.mrp && mrp && <span style={size(tight)} className="truncate"><b>MRP {formatRupees(mrp)}</b> incl. of all taxes</span>}
      {dates.bestBefore && <span style={size(tight)} className="truncate">Best before {dayText(dates.bestBefore)}</span>}
      {dates.packer && <span style={size(tight * 0.85)} className="shrink-0 leading-[1.15]">Packed by: {dates.packer}</span>}
      {bars}
    </>)
  }
  return frame(<>
    {shop}
    {fields.name && <span style={size(small)} className="truncate font-bold">{p.styleName || p.name}{variant ? ` · ${variant}` : ''}</span>}
    {(fields.mrp && p.mrp) || fields.price ? (
      <span style={size(small)} className="truncate">
        {fields.mrp && p.mrp ? (fields.price && off ? <s>MRP {formatRupees(p.mrp)}</s> : <>MRP {formatRupees(p.mrp)}</>) : null}
        {fields.price && (!fields.mrp || !p.mrp || off) && <b style={size(Math.min(3.4, sheet.h * 0.135))}> {formatRupees(p.sellingPrice)}</b>}
      </span>
    ) : null}
    {bars}
  </>)
}

/** The sheets or roll labels as they print: A4 with the sheet's own margins, or one row of roll labels per page. */
export function Sheets({ list, look }: { list: (Product | null)[][]; look: LabelLook }) {
  const { sheet } = look
  return (
    <>
      {list.map((page, n) => (
        <div key={n} data-light className="label-page overflow-hidden bg-white" style={{
          // A hair under the page's height: rounded up by the browser, a page exactly as tall spills its last line onto a new page.
          width: `${sheet.roll ? rollWidth(sheet) : 210}mm`, height: `${(sheet.roll ? sheet.h : 297) - 0.4}mm`, paddingTop: `${sheet.roll ? 0 : sheet.top}mm`, paddingLeft: `${sheet.left}mm`,
          display: 'grid', alignContent: 'start', gridTemplateColumns: `repeat(${sheet.cols}, ${sheet.w}mm)`, gridAutoRows: `${sheet.h}mm`, columnGap: `${sheet.gapX}mm`, rowGap: `${sheet.gapY}mm`,
        }}>
          {page.map((p, i) => <Label key={i} p={p} look={look} />)}
        </div>
      ))}
    </>
  )
}
