import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { navigate } from '../router'
import { code128Modules } from '../lib/barcode'
import { karat, tagCode, type JewelleryPiece } from '../lib/jewellery'

// Dumbbell (barbell) jewellery tags on a thermal roll: the printable flap of a common 55 × 13 mm tag. The size can be
// changed for other rolls. Weights and purity, not the price: the price moves with the day's rate.
const SIZES = [{ id: '55x13', w: 55, h: 13 }, { id: '60x15', w: 60, h: 15 }, { id: '50x12', w: 50, h: 12 }, { id: 'a4', w: 0, h: 0 }]

/** A fixed price in the shop's code word: JEWLORSTAX turns 1250 into JWOX. Null word: the price itself. */
export function priceInCode(price: number, word: string | null) {
  if (!word || word.length !== 10) return `₹${Math.round(price)}`
  return String(Math.round(price)).split('').map((d) => word[d === '0' ? 9 : Number(d) - 1]).join('')
}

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

/** One tag: the left half with the item and weights, the right half with the tag number as a barcode the bill scans,
 * and the HUID as a QR beside it on hallmarked pieces. By weight: weight and purity only (the price moves with the day's
 * rate). Fixed price: the MRP, or the shop's price code. */
function Tag({ p, shopName, w, h, code }: { p: JewelleryPiece; shopName: string; w: number; h: number; code: string | null }) {
  const text = `${Math.min(2.2, h * 0.17)}mm`
  return (
    <div data-light className="label-page flex overflow-hidden bg-white text-black" style={{ width: `${w}mm`, height: `${h}mm`, padding: '0.8mm 1.2mm', fontSize: text, lineHeight: 1.15 }}>
      <div className="flex w-1/2 min-w-0 flex-col justify-center">
        <b className="truncate">{p.name}</b>
        <span className="truncate">{p.metal === 'gold' ? karat(p.metal, p.purity) : `S${p.purity}`} · G {p.gross.toFixed(3)}</span>
        <span className="truncate">{p.stone ? `St ${p.stone.toFixed(3)} · ` : ''}N {p.net.toFixed(3)}</span>
        <span className="truncate">{p.fixedPrice != null ? <b>{priceInCode(p.fixedPrice, code)}</b> : p.huid ? `HUID ${p.huid}` : shopName}</span>
      </div>
      <div className="flex w-1/2 min-w-0 items-center gap-1 pl-1">
        <div className="flex h-full min-w-0 flex-1 flex-col items-center justify-center">
          <div className="min-h-0 w-full flex-1"><Bars code={tagCode(p.tagNo)} /></div>
          <b>J-{p.tagNo}</b>
        </div>
        {p.huid && <HuidQr huid={p.huid} size={h - 1.6} />}
      </div>
    </div>
  )
}

type View = 'recent' | 'byDay' | 'search'

/**
 * Tag printing: pick pieces (newest, by the day they came in, or by search), see each tag as it prints, then print on a
 * thermal tag roll or an A4 label sheet. Printed pieces are marked, so "Not printed yet" lists only what still needs a tag.
 */
export function JewelleryTagsScreen({ shopId, shopName, ids }: { shopId: string; shopName: string; ids: string[] }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const all = useQuery({ queryKey: [shopId, 'jewellery', 'pieces', 'all-for-tags'], queryFn: () => api<JewelleryPiece[]>('/v1/jewellery/pieces') }).data
  const code = useQuery({ queryKey: [shopId, 'jewellery', 'settings'], queryFn: () => api<{ priceCode: string | null }>('/v1/jewellery/settings') }).data?.priceCode ?? null
  const [picked, setPicked] = useState<string[]>(ids)
  const [view, setView] = useState<View>('recent')
  const [notPrinted, setNotPrinted] = useState(ids.length === 0)
  const [day, setDay] = useState('')
  const [q, setQ] = useState('')
  const [size, setSize] = useState(() => { try { return localStorage.getItem('gk-jwl-tag') ?? '55x13' } catch { return '55x13' } })
  const [across, setAcross] = useState(() => { try { return Number(localStorage.getItem('gk-jwl-across')) || 3 } catch { return 3 } })
  const [down, setDown] = useState(() => { try { return Number(localStorage.getItem('gk-jwl-down')) || 10 } catch { return 10 } })
  const [done, setDone] = useState('')
  const sheet = size === 'a4'
  const s = sheet ? { w: Math.floor(200 / across), h: Math.floor(285 / down) } : SIZES.find((x) => x.id === size) ?? SIZES[0]
  const pageRule = sheet ? '@page { size: A4; margin: 6mm 5mm }' : `@page { size: ${s.w}mm ${s.h}mm; margin: 0 }`

  const pieces = all ?? []
  const days = useMemo(() => [...new Set(pieces.map((p) => p.createdAt.slice(0, 10)))].sort().reverse(), [pieces])
  const shown = pieces.filter((p) => {
    if (view === 'recent') return !notPrinted || !p.tagPrintedAt
    if (view === 'byDay') return p.createdAt.slice(0, 10) === (day || days[0])
    const text = q.trim().toLowerCase().replace(/^j-?/, '')
    return !text || String(p.tagNo) === text || p.name.toLowerCase().includes(text) || (p.huid ?? '').toLowerCase().includes(text)
  }).slice(0, 200)
  const chosen = picked.map((id) => pieces.find((p) => p.id === id)).filter((p): p is JewelleryPiece => !!p)
  const allOn = shown.length > 0 && shown.every((p) => picked.includes(p.id))
  const toggle = (id: string) => setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]))

  async function print() {
    window.print()
    try {
      await api('/v1/jewellery/pieces/tags-printed', 'POST', { ids: chosen.map((p) => p.id) })
      await qc.invalidateQueries({ queryKey: [shopId, 'jewellery', 'pieces'] })
      setDone(t('tagPrint.marked', { count: chosen.length }))
      setPicked([])
    } catch { /* printed anyway; the mark is only a reminder */ }
  }
  const keep = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private window */ } }
  const tags = (cls: string) => sheet
    ? <div className={`${cls} grid content-start`} style={{ gridTemplateColumns: `repeat(${across}, ${s.w}mm)`, gridAutoRows: `${s.h}mm` }}>{chosen.map((p) => <div key={p.id} className="sheet-tag outline outline-1 outline-dashed outline-gray-300 print:outline-none"><Tag p={p} shopName={shopName} w={s.w} h={s.h} code={code} /></div>)}</div>
    : <div className={cls}>{chosen.map((p) => <Tag key={p.id} p={p} shopName={shopName} w={s.w} h={s.h} code={code} />)}</div>
  const tab = (v: View, label: string) => <button onClick={() => setView(v)} className={`min-h-11 border-b-2 px-4 font-semibold ${view === v ? 'border-brand text-brand' : 'border-transparent text-muted'}`}>{label}</button>

  return (
    <div className="flex flex-col gap-3 p-4">
      <style>{`${pageRule} @media print { body > *:not(.gk-labels) { display: none !important; } ${sheet ? '' : '.label-page { break-after: page; } .label-page:last-child { break-after: auto; }'} }`}</style>
      <div className="flex flex-wrap items-end justify-between gap-2 print:hidden">
        <div><h1 className="text-2xl font-extrabold">{t('jwl.tagsTitle')}</h1><p className="text-sm text-muted">{t('tagPrint.subtitle')}</p></div>
        <button onClick={() => { navigate('/jewellery'); setTimeout(() => document.getElementById('price-code')?.scrollIntoView({ behavior: 'smooth' }), 600) }} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>{t('tagPrint.priceCodeLink')}</button>
      </div>
      <div className="flex border-b border-line print:hidden">{tab('recent', t('tagPrint.recent'))}{tab('byDay', t('tagPrint.byDay'))}{tab('search', t('tagPrint.search'))}</div>
      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr] print:hidden">
        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-white p-3 shadow-sm">
            {view === 'recent' && <label className="flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" checked={notPrinted} onChange={(e) => setNotPrinted(e.target.checked)} className="h-5 w-5" />{t('tagPrint.notPrinted')}</label>}
            {view === 'byDay' && <select aria-label={t('tagPrint.byDay')} value={day || days[0] || ''} onChange={(e) => setDay(e.target.value)} className="h-11 rounded-xl border border-line bg-white px-2">
              {days.map((d) => <option key={d} value={d}>{new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {pieces.filter((p) => p.createdAt.startsWith(d)).length}</option>)}</select>}
            {view === 'search' && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('tagPrint.searchHint')} className="h-11 flex-1 rounded-xl border border-line bg-white px-3" />}
            <button onClick={() => setPicked((now) => (allOn ? now.filter((id) => !shown.some((p) => p.id === id)) : [...new Set([...now, ...shown.map((p) => p.id)])]))} className="min-h-11 px-2 font-semibold text-brand">{allOn ? t('tagPrint.unselectAll') : t('tagPrint.selectAll')}</button>
          </div>
          <div className="overflow-x-auto rounded-card bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-[#f6faf9] text-left"><tr>
                <th className="w-10 p-2" /><th className="p-2">{t('tagPrint.tagNo')}</th><th className="p-2">{t('tagPrint.name')}</th>
                <th className="p-2 text-right">{t('jwl.gross')}</th><th className="p-2 text-right">{t('jwl.net')}</th><th className="p-2">HUID</th><th className="p-2">{t('tagPrint.onTag')}</th>
              </tr></thead>
              <tbody>
                {all === undefined && <tr><td colSpan={7} className="p-4 text-center text-muted">…</td></tr>}
                {all && shown.length === 0 && <tr><td colSpan={7} className="p-4 text-center text-muted">{t('tagPrint.none')}</td></tr>}
                {shown.map((p) => (
                  <tr key={p.id} onClick={() => toggle(p.id)} className={`cursor-pointer border-t border-line ${picked.includes(p.id) ? 'bg-[#eef6f4]' : ''}`}>
                    <td className="p-2"><input type="checkbox" readOnly checked={picked.includes(p.id)} aria-label={`J-${p.tagNo}`} className="h-5 w-5" /></td>
                    <td className="p-2 font-bold">J-{p.tagNo}{p.tagPrintedAt && <span className="block text-xs font-normal text-muted">{t('tagPrint.printedOn', { date: new Date(p.tagPrintedAt).toLocaleDateString() })}</span>}</td>
                    <td className="p-2">{p.name}<span className="block text-xs text-muted">{p.metal === 'gold' ? karat(p.metal, p.purity) : `S${p.purity}`}{p.category ? ` · ${p.category}` : ''}</span></td>
                    <td className="p-2 text-right">{p.gross.toFixed(3)} g</td><td className="p-2 text-right">{p.net.toFixed(3)} g</td>
                    <td className="p-2">{p.huid ?? '—'}</td>
                    <td className="p-2">{p.fixedPrice != null ? (code ? t('tagPrint.priceCoded', { code: priceInCode(p.fixedPrice, code) }) : t('tagPrint.mrp')) : t('tagPrint.weightPurity')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="flex flex-col gap-3 self-start rounded-card bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold">{t('tagPrint.preview')}</h2>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.tagSize')}
            <select value={size} onChange={(e) => { setSize(e.target.value); keep('gk-jwl-tag', e.target.value) }} className="h-11 rounded-xl border border-line bg-white px-2">
              {SIZES.map((x) => <option key={x.id} value={x.id}>{x.id === 'a4' ? t('tagPrint.a4Sheet') : `${t('tagPrint.roll')} ${x.w} × ${x.h} mm`}</option>)}
            </select></label>
          {sheet && <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1 text-sm font-semibold">{t('tagPrint.across')}<input type="number" min={1} max={6} value={across} onChange={(e) => { const v = Math.min(6, Math.max(1, Number(e.target.value) || 1)); setAcross(v); keep('gk-jwl-across', String(v)) }} className="h-11 rounded-xl border border-line px-2" /></label>
            <label className="flex flex-1 flex-col gap-1 text-sm font-semibold">{t('tagPrint.down')}<input type="number" min={1} max={20} value={down} onChange={(e) => { const v = Math.min(20, Math.max(1, Number(e.target.value) || 1)); setDown(v); keep('gk-jwl-down', String(v)) }} className="h-11 rounded-xl border border-line px-2" /></label>
          </div>}
          <div className="max-h-96 overflow-auto rounded-xl border border-line bg-[#f6faf9] p-2 [&_.label-page]:shadow [&_.label-page]:ring-1 [&_.label-page]:ring-gray-300">
            {chosen.length === 0 ? <p className="p-6 text-center text-sm text-muted">{t('tagPrint.pickSome')}</p> : tags(sheet ? '' : 'flex flex-wrap gap-2')}
          </div>
          <p className="text-sm text-muted">{t('tagPrint.rule')}</p>
          <button onClick={() => void print()} disabled={chosen.length === 0} className={`h-12 rounded-xl ${btn.solid}`}>{t('jwl.printTagsNow', { count: chosen.length })}</button>
          {done && <p role="status" className="text-sm font-semibold text-brand-deep">{done}</p>}
        </section>
      </div>
      {createPortal(tags('gk-labels hidden print:grid'), document.body)}
    </div>
  )
}
