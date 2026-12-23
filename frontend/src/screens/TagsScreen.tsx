import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Label, modulesOf, Sheets, type LabelDates, type LabelExtra, type LabelFields, type LabelLook } from '../components/LabelView'
import { OwnLabelSize } from '../components/OwnLabelSize'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { btn } from '../lib/buttonStyles'
import { itemForBarcode } from '../lib/barcode'
import { useProducts } from '../lib/products'
import { formatRupees } from '../lib/format'
import { uuidv7 } from '../lib/ids'
import { barWidth, expiryText, getSheet, heightNeeded, LABEL_DESIGNS, LABEL_SHEETS, labelPageRule, netText, ownSheet, pages, rollWidth, setSheet, THIN_BAR, type LabelDesign, type LabelSheet, type OwnSize } from '../lib/labels'
import { shownDone, shownError } from '../lib/notify'
import { useShopSettings } from '../lib/reports'
import { shownLocale } from '../i18n'
import { variantLabel } from '../lib/styles'
import type { Product } from '../lib/types'

interface StockBatch { batchId: string; productId: string; batchNo: string; expiry: string; quantity: number }
interface Setup { sheet: LabelSheet; fields: LabelFields; extras: Record<string, LabelExtra>; dates: LabelDates }
interface PastPrint { id: string; at: string; by: string | null; design: LabelDesign; paper: string; labels: number; lines: { productId: string; name: string; count: number }[]; setup: Partial<Setup> }

const DESIGN_KEY = 'gk-label-design', PACKER_KEY = 'gk-label-packer'
const kept = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value) } catch { /* private window */ } }
const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10)

/** Which ticks each design has: a medicine or packed label shows its MRP, never another price. */
const TICKS: Record<LabelDesign, (keyof LabelFields)[]> = {
  simple: ['shop', 'name', 'mrp', 'price', 'code'], price: ['shop', 'name', 'mrp', 'price', 'code'], clothes: ['shop', 'name', 'mrp', 'price', 'code'],
  medicine: ['shop', 'name', 'mrp', 'code'], packed: ['shop', 'name', 'mrp', 'code'],
}

/** A made-up item for the small pictures of each design. */
const SAMPLE = {
  simple: { name: 'Item name', sellingPrice: 90, mrp: 100 }, price: { name: 'Item name', sellingPrice: 90, mrp: 100 },
  clothes: { name: 'Men jeans', styleName: 'Men jeans', size: '32', colour: 'Blue', sellingPrice: 899, mrp: 1299 },
  medicine: { name: 'Tablet 500 mg', sellingPrice: 30, mrp: 30 }, packed: { name: 'Besan', sellingPrice: 60, mrp: 60, packSize: 500, packUnit: 'g' },
} as Record<LabelDesign, Partial<Product>>
const SAMPLE_SHEET: LabelSheet = { id: 'sample', w: 50, h: 30, cols: 1, rows: 1, top: 0, left: 0, gapX: 0, gapY: 0, roll: true }

/** A label's size on the screen: 96 pixels to the inch, as the browser draws a millimetre. */
const PX = 96 / 25.4

/** One numbered step of the page. */
function Step({ n, title, hint, children, className = '' }: { n: number; title: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 rounded-card bg-white p-4 shadow-sm ${className}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand font-bold text-white">{n}</span>
        <div className="min-w-0"><h2 className="text-lg leading-tight font-bold">{title}</h2>{hint && <p className="text-sm text-muted">{hint}</p>}</div>
      </div>
      {children}
    </section>
  )
}

/** A label drawn `width` pixels wide, whatever its real size. */
function Scaled({ p, look, width }: { p: Product; look: LabelLook; width: number }) {
  const k = Math.min(width / (look.sheet.w * PX), 3)
  return (
    <span className="block overflow-hidden rounded border border-line" style={{ width: look.sheet.w * PX * k, height: look.sheet.h * PX * k }}>
      <span className="block origin-top-left text-left font-normal" style={{ transform: `scale(${k})`, width: `${look.sheet.w}mm` }}><Label p={p} look={look} /></span>
    </span>
  )
}

/** What a paper looks like: a roll, a sheet with its stickers, or a ruler for another size. */
function PaperPicture({ sheet }: { sheet: LabelSheet | null }) {
  if (!sheet) return <svg aria-hidden="true" width="64" height="50" fill="none" stroke="currentColor" strokeWidth="2"><rect x="10" y="6" width="44" height="26" rx="3" /><path d="M10 42h44M10 38v8M54 38v8" /></svg>
  if (sheet.roll) return <svg aria-hidden="true" width="70" height="66" fill="none" stroke="currentColor" strokeWidth="2"><path d="M43 24v38H20V43" /><circle cx="24" cy="24" r="19" /><circle cx="24" cy="24" r="7" /><path d="M24 52h15" /></svg>
  const w = 42 / sheet.cols, h = 62 / sheet.rows
  return (
    <svg aria-hidden="true" width="50" height="70" fill="none" stroke="currentColor"><rect x="1" y="1" width="48" height="68" rx="2" strokeWidth="2" />
      {Array.from({ length: sheet.cols * sheet.rows }, (_, i) => <rect key={i} x={4 + (i % sheet.cols) * w} y={4 + Math.floor(i / sheet.cols) * h} width={w - 1.5} height={h - 1.5} strokeWidth="0.8" />)}
    </svg>
  )
}

/**
 * Tags to print and stick on, in four steps: the items and how many (one per piece in stock to start with), one of the
 * ready designs, the sticker paper (A4 sheets, a label roll or the shop's own size), then check the big tag and print.
 * Items without a barcode get a shop barcode as they print, so the counter scans every tag into the bill. Past prints can
 * be printed again.
 */
export function TagsScreen({ shopId, shopName, ids }: { shopId: string; shopName: string; ids: string[] }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { products } = useProducts(shopId)
  const settings = useShopSettings(shopId).data
  const own = useQuery({ queryKey: [shopId, 'label-sizes'], queryFn: () => api<OwnSize[]>('/v1/label-sizes'), retry: false }).data ?? []
  const past = useQuery({ queryKey: [shopId, 'label-prints'], queryFn: () => api<PastPrint[]>('/v1/label-prints'), retry: false }).data ?? []
  const [picked, setPicked] = useState<string[]>(ids)
  const [search, setSearch] = useState('')
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [same, setSame] = useState('')
  const [sheet, setPaper] = useState<LabelSheet>(getSheet)
  const [editing, setEditing] = useState<OwnSize | 'new' | null>(null)
  const [design, setDesign] = useState<LabelDesign>(() => LABEL_DESIGNS.find((d) => d === kept(DESIGN_KEY)) ?? 'simple')
  const [skip, setSkip] = useState('0')
  const [fields, setFields] = useState<LabelFields>({ shop: true, name: true, mrp: true, price: true, code: true })
  const [extras, setExtras] = useState<Record<string, LabelExtra>>({})
  const [typed, setTyped] = useState<LabelDates>(() => ({ packedOn: today(), bestBefore: '', packer: kept(PACKER_KEY) ?? '' }))
  const [packerTouched, setPackerTouched] = useState(false)
  const [showPast, setShowPast] = useState(5)
  // What the printer gets: every tag, or one to try. `printNow` waits for the page to hold it.
  const [printNow, setPrintNow] = useState<'all' | 'test' | null>(null)
  const [printing, setPrinting] = useState<'all' | 'test'>('all')
  const [bare, setBare] = useState(false)
  const [viewed, setViewed] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const batches = useQuery({ queryKey: [shopId, 'batches', 'in-stock'], queryFn: () => api<StockBatch[]>('/v1/batches/in-stock'), enabled: design === 'medicine', retry: false }).data ?? []

  // The shop's address stands in until the shop types who packed it.
  const dates: LabelDates = { ...typed, packer: typed.packer || packerTouched ? typed.packer : [shopName, settings?.address].filter(Boolean).join(', ') }
  const batchesOf = (id: string) => batches.filter((b) => b.productId === id).sort((a, b) => a.expiry.localeCompare(b.expiry))
  const items = picked.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p)
  // Unless one is chosen, a medicine's label shows the batch that expires first.
  const shownExtras: Record<string, LabelExtra> = design !== 'medicine' ? extras : Object.fromEntries(items.map((p) => {
    const first = batchesOf(p.id)[0]
    return [p.id, extras[p.id]?.batch != null || extras[p.id]?.expiry != null ? extras[p.id] : first ? { batch: first.batchNo, expiry: first.expiry } : {}]
  }))
  const look: LabelLook = { design, sheet, shopName, fields, extras: shownExtras, dates }
  const countOf = (id: string, stock: number) => Math.max(0, Math.min(500, Math.floor(Number(counts[id] ?? Math.max(1, stock)) || 0)))
  const labels = items.flatMap((p) => Array.from({ length: countOf(p.id, p.stock) }, () => p))
  const list = pages(labels, sheet, Number(skip) || 0)
  const noCode = items.filter((p) => !p.barcode)
  const thin = items.some((p) => { const bits = p.barcode ? modulesOf(p.barcode) : null; return !!bits && barWidth(sheet.w, bits.length) < THIN_BAR })
  const nameOf = (p: Product) => (variantLabel(p) ? `${p.styleName || p.name} · ${variantLabel(p)}` : p.name)
  // Before anything is typed: what sells most, of the items on the shelf (of all items, in a shop that keeps no shelf count).
  const find = search.trim().toLowerCase()
  const free = products.filter((p) => !picked.includes(p.id) && !p.isService)
  const matches = find.length < 2 ? [...free].filter((p) => p.noShelf || p.stock > 0).sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || (b.dailySales ?? 0) - (a.dailySales ?? 0)).slice(0, 5) : free.filter((p) => nameOf(p).toLowerCase().includes(find)).slice(0, 8)
  const paperName = (s: LabelSheet) => s.name ?? t(`labels.sheets.${s.id}`)
  const setExtra = (id: string, patch: LabelExtra) => setExtras((x) => ({ ...x, [id]: { ...shownExtras[id], ...patch } }))
  const need = heightNeeded(design, sheet, dates.packer)
  const mine = own.find((s) => s.id === sheet.id)
  // The big tag: the item tapped, or the first; a made-up one before any is chosen.
  const shown = items.find((p) => p.id === viewed) ?? items[0] ?? ({ id: 'sample', unit: 'piece', stock: 1, barcode: '8901234567894', ...SAMPLE[design] } as Product)
  const papers = [...LABEL_SHEETS, ...own.map(ownSheet), ...(sheet.name && !mine ? [sheet] : [])]
  const paperTitle = (s: LabelSheet) => s.name ?? t(s.roll ? 'labels.make.rollName' : 'labels.make.a4Name')
  const paperSize = (s: LabelSheet) => (s.roll ? t('labels.make.rollSize', { w: s.w, h: s.h }) : t('labels.make.onSheet', { count: s.cols * s.rows, w: Math.round(s.w), h: Math.round(s.h) }))
  const step = (id: string, stock: number, by: number) => { setSame(''); setCounts({ ...counts, [id]: String(Math.max(0, Math.min(500, countOf(id, stock) + by))) }) }
  function add(p: Product) { setPicked([...picked, p.id]); if (same) setCounts({ ...counts, [p.id]: same }); setViewed(p.id); setSearch('') }

  function choosePaper(next: LabelSheet) { setSheet(next); setPaper(next) }
  function chooseDesign(next: LabelDesign) { keep(DESIGN_KEY, next); setDesign(next) }

  /** Shop barcodes for the items without one; false when the server couldn't be reached or refused. */
  async function makeCodes(): Promise<boolean> {
    let made = 0
    try {
      for (const p of noCode) { await api(`/v1/products/${p.id}/barcode/new`, 'POST', {}); made++ }
      setMessage(shownDone(t('labels.made', { count: made })))
      return true
    } catch (err) {
      setMessage(`${shownError(err)} ${t('labels.make.codesFailed')}`)
      return false
    } finally {
      await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
    }
  }

  /** Prints every tag, or one to try, once the items without a barcode have theirs. */
  async function start(what: 'all' | 'test') {
    if (busy) return
    setBusy(true)
    setMessage('')
    const ready = noCode.length === 0 || bare || (await makeCodes())
    setBusy(false)
    setBare(!ready)
    if (!ready) return
    setPrinting(what)
    setPrintNow(what)
  }

  async function deleteSize(size: OwnSize) {
    if (!(await confirmAsk(t('labels.deleteAsk', { name: size.name })))) return
    try {
      await api(`/v1/label-sizes/${size.id}`, 'DELETE')
      choosePaper(LABEL_SHEETS[0])
    } catch (e) {
      setMessage(shownError(e))
    }
    await queryClient.invalidateQueries({ queryKey: [shopId, 'label-sizes'] })
  }

  function print(what: 'all' | 'test') {
    if (what === 'test') { window.print(); return }
    // Kept in the history; these items' labels now show their price, so they leave the reprint list.
    const setup: Setup = { sheet, fields, extras: Object.fromEntries(items.filter((p) => shownExtras[p.id]).map((p) => [p.id, shownExtras[p.id]])), dates }
    void api('/v1/label-prints', 'POST', {
      id: uuidv7(), design, paper: paperName(sheet), setup,
      lines: items.map((p) => ({ productId: p.id, name: nameOf(p).slice(0, 200), count: countOf(p.id, p.stock) })).filter((l) => l.count > 0),
    }).then(() => queryClient.invalidateQueries({ queryKey: [shopId, 'label-prints'] })).catch(() => undefined)
    window.print()
  }

  /** Puts a past print back as it was: same items, counts, paper, design and dates, at today's prices. */
  function bringBack(p: PastPrint, now: boolean) {
    const there = p.lines.filter((l) => products.some((x) => x.id === l.productId))
    setMessage(there.length < p.lines.length ? t('labels.gone', { names: p.lines.filter((l) => !there.includes(l)).map((l) => l.name).join(', ') }) : '')
    if (there.length === 0) return
    setPicked(there.map((l) => l.productId))
    setCounts(Object.fromEntries(there.map((l) => [l.productId, String(l.count)])))
    setSame('')
    if (p.setup.sheet?.w && p.setup.sheet.cols) setPaper(p.setup.sheet)
    if (p.setup.fields) setFields(p.setup.fields)
    setExtras(p.setup.extras ?? {})
    if (p.setup.dates) { setTyped(p.setup.dates); setPackerTouched(true) }
    setDesign(LABEL_DESIGNS.includes(p.design) ? p.design : 'simple')
    setSkip('0')
    setPrinting('all')
    if (now) setPrintNow('all')
    else window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  // After the labels brought back are on the page.
  useEffect(() => {
    if (!printNow) return
    const wait = setTimeout(() => { setPrintNow(null); print(printNow) }, 200)
    return () => clearTimeout(wait)
  })

  const toggle = (key: keyof LabelFields) => (
    <button key={key} type="button" aria-pressed={fields[key]} onClick={() => setFields({ ...fields, [key]: !fields[key] })}
      className={`min-h-11 rounded-xl border-[1.5px] px-3 text-sm font-semibold ${fields[key] ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line text-muted'}`}>{fields[key] && '✓ '}{t(`labels.field.${key}`)}</button>
  )
  const choice = (on: boolean) => `flex min-w-0 flex-col items-center gap-1 rounded-xl border-2 px-1.5 py-2 text-center text-sm font-semibold ${on ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line hover:bg-ground'}`
  const box = 'h-11 min-w-0 rounded-xl border border-line px-2'

  return (
    <div className="mx-auto w-full max-w-6xl p-4 max-lg:pb-28">
      <style>{`${labelPageRule(sheet)} @media print { html, body { margin: 0 !important; padding: 0 !important; } body > *:not(.gk-labels) { display: none !important; } .label-page { break-after: page; break-inside: avoid; } .label-page:last-child { break-after: auto; } }`}</style>
      <h1 className="mb-3 text-xl font-bold print:hidden">{t('tags.title')}</h1>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_380px] print:hidden">
        <div className="flex min-w-0 flex-col gap-3">
          {past.length > 0 && items.length === 0 && (
            <section className="flex flex-wrap items-center gap-3 rounded-card bg-white p-4 shadow-sm">
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-bold">{t('labels.make.lastTime', { what: `${t('labels.count', { count: past[0].labels })} · ${t(`labels.designs.${past[0].design}`)}` })}</p>
                <p className="line-clamp-1 text-sm text-muted">{past[0].lines.map((l) => `${l.name} × ${l.count}`).join(', ')}</p>
              </div>
              <button type="button" onClick={() => bringBack(past[0], false)} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>{t('labels.make.sameAgain')}</button>
            </section>
          )}

          <Step n={1} title={t('labels.make.step1')} hint={t('labels.make.step1Hint')}>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('labels.make.find')} aria-label={t('labels.make.find')}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || !find) return
                e.preventDefault()
                const hit = itemForBarcode(products, search) ?? (find.length >= 2 ? matches[0] : undefined)
                if (!hit) return
                // Scanned again: one more tag of it.
                if (picked.includes(hit.id)) { step(hit.id, hit.stock, 1); setViewed(hit.id); setSearch('') } else add(hit)
              }} className="h-12 rounded-2xl border-[1.5px] border-line px-3" />
            {matches.length > 0 && <div className="flex flex-wrap gap-2">
              {matches.map((p) => <button key={p.id} type="button" onClick={() => add(p)} className="min-h-11 rounded-xl border-[1.5px] border-line px-3 text-left text-sm font-semibold hover:bg-ground">+ {nameOf(p)}</button>)}
            </div>}
            {find.length >= 2 && matches.length === 0 && !itemForBarcode(products, search) && <p className="text-sm text-muted">{t('labels.make.nothing')}</p>}
            {items.length > 1 && (
              <label className="flex items-center justify-between gap-2 border-b border-line pb-2 text-sm font-semibold">{t('labels.same')}
                <input value={same} onChange={(e) => {
                  const n = e.target.value.replace(/\D/g, '').slice(0, 3)
                  setSame(n)
                  setCounts(n === '' ? {} : Object.fromEntries(picked.map((id) => [id, n])))
                }} inputMode="numeric" className="h-11 w-20 rounded-lg border border-line text-center" /></label>
            )}
            {items.length > 0 && <ul className="divide-y divide-line">
              {items.map((p) => (
                <li key={p.id} className="flex flex-col gap-2 py-3">
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setViewed(p.id)} className="min-h-11 min-w-0 flex-1 text-left">
                      <span className="block font-bold">{nameOf(p)}</span>
                      <span className="block text-sm text-muted">{p.sellingPrice > 0 ? formatRupees(p.sellingPrice) : <b className="font-semibold text-udhaar">{t('stock.noPrice')}</b>}{' · '}{t(p.barcode ? 'labels.make.hasCode' : 'tags.noBarcode')}</span>
                    </button>
                    <span className="flex shrink-0 overflow-hidden rounded-xl border-[1.5px] border-line">
                      <button type="button" onClick={() => step(p.id, p.stock, -1)} aria-label={t('labels.make.less', { name: nameOf(p) })} className="h-11 w-11 bg-brand-soft text-xl font-bold text-brand-strong">−</button>
                      <input value={counts[p.id] ?? String(Math.max(1, Math.floor(p.stock)))} onChange={(e) => { setSame(''); setCounts({ ...counts, [p.id]: e.target.value.replace(/\D/g, '').slice(0, 3) }) }} onFocus={(e) => e.target.select()} inputMode="numeric"
                        aria-label={`${t('tags.count')}: ${nameOf(p)}`} className="h-11 w-12 text-center font-bold" />
                      <button type="button" onClick={() => step(p.id, p.stock, 1)} aria-label={t('labels.make.more', { name: nameOf(p) })} className="h-11 w-11 bg-brand-soft text-xl font-bold text-brand-strong">+</button>
                    </span>
                    <button type="button" onClick={() => setPicked(picked.filter((id) => id !== p.id))} aria-label={`${t('labels.remove')}: ${nameOf(p)}`} className="h-11 w-11 shrink-0 rounded-xl border border-line">✕</button>
                  </div>
                  {design === 'medicine' && (batchesOf(p.id).length > 0 ? (
                    <select aria-label={`${t('labels.batch')}: ${p.name}`} value={shownExtras[p.id]?.batch ?? ''} onChange={(e) => {
                      const b = batchesOf(p.id).find((x) => x.batchNo === e.target.value)
                      if (b) setExtra(p.id, { batch: b.batchNo, expiry: b.expiry })
                    }} className={`${box} bg-white text-sm`}>
                      {batchesOf(p.id).map((b) => <option key={b.batchId} value={b.batchNo}>{t('labels.batch')} {b.batchNo} · {expiryText(b.expiry)}</option>)}
                    </select>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <input aria-label={`${t('labels.batch')}: ${p.name}`} placeholder={t('labels.batch')} maxLength={30} value={shownExtras[p.id]?.batch ?? ''} onChange={(e) => setExtra(p.id, { batch: e.target.value })} className={`${box} text-sm`} />
                      <input aria-label={`${t('labels.expiry')}: ${p.name}`} type="month" value={(shownExtras[p.id]?.expiry ?? '').slice(0, 7)} onChange={(e) => setExtra(p.id, { expiry: e.target.value })} className={`${box} text-sm`} />
                    </div>
                  ))}
                  {design === 'packed' && (
                    <input aria-label={`${t('labels.net')}: ${p.name}`} placeholder={t('labels.netPlaceholder')} maxLength={20} value={extras[p.id]?.net ?? netText(p)} onChange={(e) => setExtra(p.id, { net: e.target.value })} className={`${box} text-sm`} />
                  )}
                </li>
              ))}
            </ul>}
          </Step>

          <Step n={2} title={t('labels.make.step2')} hint={t('labels.make.step2Hint')}>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2" role="radiogroup" aria-label={t('labels.design')}>
              {LABEL_DESIGNS.map((d) => (
                <button key={d} type="button" role="radio" aria-checked={design === d} onClick={() => chooseDesign(d)} className={choice(design === d)}>
                  <span aria-hidden><Scaled width={112} p={{ id: 'sample', unit: 'piece', stock: 1, barcode: '8901234567894', ...SAMPLE[d] } as Product} look={{
                    design: d, sheet: SAMPLE_SHEET, shopName, fields: { shop: true, name: true, mrp: true, price: true, code: false },
                    extras: { sample: { batch: 'B123', expiry: '2027-12-31' } }, dates: { packedOn: '2026-12-22', bestBefore: '2027-03-22', packer: '' },
                  }} /></span>
                  {t(`labels.designs.${d}`)}
                  <span className="text-xs font-normal text-muted">{t(`labels.make.for.${d}`)}</span>
                </button>
              ))}
            </div>
            <p className="text-sm font-semibold">{t('labels.make.showOn')}</p>
            <div className="flex flex-wrap gap-2">{TICKS[design].map(toggle)}</div>
            {design === 'packed' && (
              <div className="grid grid-cols-2 gap-2 text-sm">
                <label className="flex min-w-0 flex-col gap-1">{t('labels.packedOn')}<input type="date" value={typed.packedOn} onChange={(e) => setTyped({ ...typed, packedOn: e.target.value })} className={box} /></label>
                <label className="flex min-w-0 flex-col gap-1">{t('labels.bestBefore')}<input type="date" value={typed.bestBefore} min={typed.packedOn} onChange={(e) => setTyped({ ...typed, bestBefore: e.target.value })} className={box} /></label>
                <label className="col-span-2 flex flex-col gap-1">{t('labels.packer')}
                  <input value={dates.packer} maxLength={140} onChange={(e) => { setPackerTouched(true); setTyped({ ...typed, packer: e.target.value }); keep(PACKER_KEY, e.target.value) }} className={box} /></label>
                <p className="col-span-2 text-xs text-muted">{t('labels.packedHint')}</p>
              </div>
            )}
          </Step>

          <Step n={3} title={t('labels.make.step3')} hint={t('labels.make.step3Hint')}>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2" role="radiogroup" aria-label={t('labels.sheet')}>
              {papers.map((s) => (
                <button key={s.id} type="button" role="radio" aria-checked={sheet.id === s.id} onClick={() => { choosePaper(s); setSkip('0'); setEditing(null) }} className={choice(sheet.id === s.id)}>
                  <span className="grid h-[74px] place-items-center text-brand"><PaperPicture sheet={s} /></span>
                  <span className="max-w-full break-words">{paperTitle(s)}</span>
                  <span className="text-xs font-normal text-muted">{paperSize(s)}</span>
                </button>
              ))}
              <button type="button" aria-expanded={editing === 'new'} onClick={() => setEditing('new')} className={`${choice(false)} border-dashed`}>
                <span className="grid h-[74px] place-items-center text-brand"><PaperPicture sheet={null} /></span>
                + {t('labels.make.ownNew')}
                <span className="text-xs font-normal text-muted">{t('labels.make.ownNote')}</span>
              </button>
            </div>
            {editing === null ? mine && (
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => setEditing(mine)} className={`min-h-11 ${btn.link}`}>{t('labels.editSize')}</button>
                <button type="button" onClick={() => void deleteSize(mine)} className={`min-h-11 ${btn.danger}`}>{t('labels.deleteSize')}</button>
              </div>
            ) : (
              <OwnLabelSize size={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={async (saved) => {
                choosePaper(ownSheet(saved))
                setEditing(null)
                await queryClient.invalidateQueries({ queryKey: [shopId, 'label-sizes'] })
              }} />
            )}
            {sheet.cols * sheet.rows > 1 && (
              <label className="flex items-center justify-between gap-2 text-sm font-semibold">{t(sheet.roll ? 'labels.skipRow' : 'labels.skip')}
                <input value={skip} onChange={(e) => setSkip(e.target.value.replace(/\D/g, '').slice(0, 3))} onFocus={(e) => e.target.select()} inputMode="numeric" className="h-11 w-20 rounded-xl border border-line text-center" /></label>
            )}
          </Step>
        </div>

        <Step n={4} title={t('labels.make.step4')} hint={t('labels.make.bigger', { paper: `${paperTitle(sheet)}, ${Math.round(sheet.w)} × ${Math.round(sheet.h)} mm` })} className="lg:sticky lg:top-4">
          {/* An item still without a barcode shows sample bars here: its own are made as it prints. */}
          <div className="grid place-items-center overflow-hidden rounded-xl bg-ground px-2 py-5"><Scaled p={shown.barcode ? shown : { ...shown, barcode: '2000000000008' }} look={items.length > 0 ? look : { ...look, extras: { sample: { batch: 'B123', expiry: '2027-12-31' } } }} width={290} /></div>
          {items.length > 1 && <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
            {items.map((p) => <button key={p.id} type="button" aria-pressed={p.id === shown.id} onClick={() => setViewed(p.id)} className={`min-h-11 shrink-0 rounded-xl border-[1.5px] px-3 text-sm font-semibold ${p.id === shown.id ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line'}`}>{nameOf(p)}</button>)}
          </div>}
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
            <dt>{t('labels.make.tags')}</dt><dd className="text-right font-bold">{labels.length}</dd>
            <dt>{t(sheet.roll ? 'labels.make.rollPaper' : 'labels.make.sheetsNeeded')}</dt><dd className="text-right font-bold">{sheet.roll ? paperTitle(sheet) : list.length}</dd>
          </dl>
          {sheet.h < need && <p role="status" className="rounded-xl bg-warn-soft p-2 text-sm text-warn-ink">{t('labels.tooShort', { need })}</p>}
          {thin && <p role="status" className="rounded-xl bg-warn-soft p-2 text-sm text-warn-ink">{t('labels.thinBars')}</p>}
          {noCode.length > 0 && <p className="rounded-xl bg-brand-soft p-2 text-sm text-brand-deep">{t('labels.make.noCode', { count: noCode.length })}</p>}
          {message && <p role="status" className="text-sm font-semibold">{message}</p>}
          <button type="button" disabled={busy || items.length === 0} onClick={() => void start('test')} className={`min-h-12 rounded-xl ${btn.outline} disabled:opacity-50`}>{t('labels.make.testOne')}</button>
          <div className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(68px+env(safe-area-inset-bottom))] max-lg:z-10 max-lg:border-t max-lg:border-line max-lg:bg-white max-lg:p-3">
            <button type="button" onClick={() => void start('all')} disabled={busy || labels.length === 0} className={`h-14 w-full rounded-xl text-lg ${btn.solid}`}>{labels.length > 0 ? t('labels.make.printAll', { count: labels.length }) : t('labels.make.pickFirst')}</button>
          </div>
          <details className="text-sm"><summary className="min-h-11 cursor-pointer content-center font-semibold">{t('labels.make.tips')}</summary>
            <p className="text-muted">{t(sheet.roll ? 'labels.rollTip' : 'labels.sheetTip', { w: rollWidth(sheet), h: sheet.h })}</p></details>
        </Step>
      </div>

      {/* The pages at real size; the print copy goes straight onto the page, outside the app's layout. */}
      {list.length > 0 && (
        <details className="mt-3 rounded-card bg-white p-4 shadow-sm print:hidden"><summary className="min-h-11 cursor-pointer content-center font-semibold">{t('labels.make.seeSheets')}</summary>
          <div className="overflow-x-auto"><div className="flex w-max flex-col gap-3 p-1 [&_.label-page]:shadow [&_.label-page]:ring-1 [&_.label-page]:ring-gray-300">
            <Sheets list={list.slice(0, 3)} look={look} />
          </div></div>
          {list.length > 3 && <p className="mt-2 text-sm text-muted">{t('labels.morePages', { count: list.length - 3 })}</p>}
        </details>
      )}

      {past.length > 0 && (
        <section className="mt-3 flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm print:hidden">
          <h2 className="font-bold">{t('labels.past')}</h2>
          <p className="text-xs text-muted">{t('labels.pastHint')}</p>
          <ul className="divide-y divide-line">
            {past.slice(0, showPast).map((p) => (
              <li key={p.id} className="flex flex-col gap-1 py-2">
                <p className="flex justify-between gap-2 text-sm"><b>{t('labels.count', { count: p.labels })} · {t(`labels.designs.${p.design}`)}</b>
                  <span className="shrink-0 text-muted">{new Date(p.at).toLocaleString(shownLocale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></p>
                <p className="line-clamp-2 text-sm">{p.lines.map((l) => `${l.name} × ${l.count}`).join(', ')}</p>
                <p className="text-xs text-muted">{p.paper}{p.by ? ` · ${p.by}` : ''}</p>
                <div className="flex gap-2">
                  <button onClick={() => bringBack(p, true)} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>{t('labels.again')}</button>
                  <button onClick={() => bringBack(p, false)} className={`min-h-11 px-2 ${btn.link}`}>{t('labels.change')}</button>
                </div>
              </li>
            ))}
          </ul>
          {past.length > showPast && <button onClick={() => setShowPast(past.length)} className={`min-h-11 ${btn.link}`}>{t('labels.morePast', { count: past.length - showPast })}</button>}
        </section>
      )}
      {createPortal(<div className="gk-labels hidden print:block"><Sheets list={printing === 'test' ? pages([shown], sheet, Number(skip) || 0) : list} look={look} /></div>, document.body)}
    </div>
  )
}
