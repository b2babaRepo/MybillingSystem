import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { code128Modules } from '../lib/barcode'
import { karat, tagCode, type JewelleryPiece } from '../lib/jewellery'
import { rollWidth, type LabelSheet } from '../lib/labels'
import { priceInCode, qrShown, type TagFields, type TagLook } from '../lib/jewelleryTag'

function Bars({ code }: { code: string }) {
  const bits = code128Modules(code)
  if (!bits) return <span className="font-mono">{code}</span>
  const quiet = 6
  const width = bits.length + quiet * 2
  return (
    <svg viewBox={`0 0 ${width} 30`} preserveAspectRatio="none" className="h-full w-full" role="img" aria-label={code}>
      {bits.split('').map((b, i) => (b === '1' ? <rect key={i} x={quiet + i} y={0} width={1.02} height={30} fill="#000" /> : null))}
    </svg>
  )
}

/** A hallmarked piece's HUID as a small QR on the tag: the customer scans it to read the code, then checks it in BIS CARE. */
function HuidQr({ huid, size }: { huid: string; size: number }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => { let live = true; void QRCode.toDataURL(huid, { margin: 0, width: 160 }).then((d) => { if (live) setSrc(d) }); return () => { live = false } }, [huid])
  return src ? <img src={src} alt={`HUID ${huid}`} style={{ width: `${size}mm`, height: `${size}mm` }} className="shrink-0" /> : null
}

/**
 * One tag: the left half with the item and weights, the right half with the tag number as a barcode the bill scans, and
 * the HUID as a QR beside it on hallmarked pieces. By weight: weight and purity only (the price moves with the day's
 * rate). Fixed price: the MRP, or the shop's price code.
 */
export function JewelleryTag({ p, look }: { p: JewelleryPiece; look: TagLook }) {
  const { sheet: { w, h }, design, shopName, code } = look
  const on = (k: keyof TagFields) => look.fields[k]
  const text = Math.min(2.6, h * 0.17)
  const big = { fontSize: `${text * 1.45}mm` }
  const purity = p.metal === 'gold' ? karat(p.metal, p.purity) : `S${p.purity}`
  const price = on('price') && p.fixedPrice != null ? <b>{priceInCode(p.fixedPrice, code)}</b> : null
  const qr = qrShown(look, p)
  return (
    <div className="flex overflow-hidden bg-white text-black" style={{ width: `${w}mm`, height: `${h}mm`, padding: '0.8mm 1.2mm', fontSize: `${text}mm`, lineHeight: 1.15 }}>
      <div className="flex w-1/2 min-w-0 flex-col justify-center">
        {design === 'weight' && <>
          <b className="truncate">{p.name}</b>
          <span className="truncate">{purity}{on('gross') && ` · G ${p.gross.toFixed(3)}`}</span>
          {on('net') && <span className="truncate">{p.stone ? `St ${p.stone.toFixed(3)} · ` : ''}N {p.net.toFixed(3)}</span>}
          {(price || (on('huid') && p.huid) || on('shop')) && <span className="truncate">{price ?? (on('huid') && p.huid ? `HUID ${p.huid}` : on('shop') ? shopName : '')}</span>}
        </>}
        {design === 'hallmark' && <>
          <b className="truncate" style={big}>{purity}{p.metal === 'gold' && ` ${p.purity}`}</b>
          {on('huid') && p.huid && <b className="truncate">HUID {p.huid}</b>}
          <span className="truncate">{[on('gross') && `G ${p.gross.toFixed(3)}`, on('net') && `N ${p.net.toFixed(3)}`].filter(Boolean).join(' · ')}</span>
          {(price || on('shop')) && <span className="truncate">{price ?? shopName}</span>}
        </>}
        {design === 'big' && <>
          <b className="truncate" style={big}>{on('net') ? `${p.net.toFixed(3)} g` : p.name}</b>
          <span className="truncate">{purity}{on('net') && ` · ${p.name}`}</span>
          {(price || on('shop')) && <span className="truncate">{price ?? shopName}</span>}
        </>}
      </div>
      <div className="flex w-1/2 min-w-0 items-center gap-1 pl-1">
        <div className="flex h-full min-w-0 flex-1 flex-col items-center justify-center">
          <div className="min-h-0 w-full flex-1"><Bars code={tagCode(p.tagNo)} /></div>
          <b>J-{p.tagNo}</b>
        </div>
        {qr > 0 && <HuidQr huid={p.huid!} size={qr} />}
      </div>
    </div>
  )
}

/** The tags as they print: A4 sheets with the sheet's own margins, or one row of the roll per page. */
export function TagPages({ list, look }: { list: (JewelleryPiece | null)[][]; look: TagLook }) {
  const sheet: LabelSheet = look.sheet
  return (
    <>
      {list.map((page, n) => (
        <div key={n} data-light className="label-page overflow-hidden bg-white" style={{
          // A hair under the page's height: rounded up by the browser, a page exactly as tall spills onto a new one.
          width: `${sheet.roll ? rollWidth(sheet) : 210}mm`, height: `${(sheet.roll ? sheet.h : 297) - 0.4}mm`, paddingTop: `${sheet.roll ? 0 : sheet.top}mm`, paddingLeft: `${sheet.left}mm`,
          display: 'grid', alignContent: 'start', gridTemplateColumns: `repeat(${sheet.cols}, ${sheet.w}mm)`, gridAutoRows: `${sheet.h}mm`, columnGap: `${sheet.gapX}mm`, rowGap: `${sheet.gapY}mm`,
        }}>
          {page.map((p, i) => (p ? <JewelleryTag key={i} p={p} look={look} /> : <span key={i} />))}
        </div>
      ))}
    </>
  )
}
