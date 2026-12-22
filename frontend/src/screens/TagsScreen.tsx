import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Label, modulesOf, Sheets, type LabelDates, type LabelExtra, type LabelFields, type LabelLook } from '../components/LabelView'
import { OwnLabelSize } from '../components/OwnLabelSize'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { btn } from '../lib/buttonStyles'
import { useProducts } from '../lib/data'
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

/**
 * Barcode labels to print and stick on: on A4 sticker sheets, a thermal label roll or the shop's own paper, in one of the
 * ready designs, so the counter scans them into the bill. Items without a code get a shop code first. One label per piece
 * in stock to start with; change any count, add more items, then print. Past prints can be printed again.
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
  const [printNow, setPrintNow] = useState(false)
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
  const matches = search.trim().length < 2 ? [] : products.filter((p) => !picked.includes(p.id) && p.name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 8)
  const paperName = (s: LabelSheet) => s.name ?? t(`labels.sheets.${s.id}`)
  const nameOf = (p: Product) => (variantLabel(p) ? `${p.styleName || p.name} · ${variantLabel(p)}` : p.name)
  const setExtra = (id: string, patch: LabelExtra) => setExtras((x) => ({ ...x, [id]: { ...shownExtras[id], ...patch } }))
  const need = heightNeeded(design, sheet, dates.packer)
  const mine = own.find((s) => s.id === sheet.id)

  function choosePaper(next: LabelSheet) { setSheet(next); setPaper(next) }
  function chooseDesign(next: LabelDesign) { keep(DESIGN_KEY, next); setDesign(next) }

  async function makeCodes() {
    setBusy(true)
    setMessage('')
    let made = 0
    try {
      for (const p of noCode) { await api(`/v1/products/${p.id}/barcode/new`, 'POST', {}); made++ }
      setMessage(shownDone(t('labels.made', { count: made })))
    } catch (err) {
      setMessage(`${t('labels.made', { count: made })} ${shownError(err)}`)
    } finally {
      await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      setBusy(false)
    }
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

  function print() {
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
    if (now) setPrintNow(true)
    else window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  // After the labels brought back are on the page.
  useEffect(() => {
    if (!printNow) return
    const wait = setTimeout(() => { setPrintNow(false); print() }, 200)
    return () => clearTimeout(wait)
  })

  const toggle = (key: keyof LabelFields) => (
    <label key={key} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={fields[key]} onChange={(e) => setFields({ ...fields, [key]: e.target.checked })} className="h-5 w-5" />{t(`labels.field.${key}`)}</label>
  )
  const box = 'h-11 min-w-0 rounded-xl border border-line px-2'

  return (
    <div className="flex flex-col gap-3 p-4">
      <style>{`${labelPageRule(sheet)} @media print { html, body { margin: 0 !important; padding: 0 !important; } body > *:not(.gk-labels) { display: none !important; } .label-page { break-after: page; break-inside: avoid; } .label-page:last-child { break-after: auto; } }`}</style>
      <section className="flex flex-col gap-2 rounded-card bg-white p-3 print:hidden">
        <h2 className="font-bold">{t('labels.title')}</h2>
        <p className="text-sm text-muted">{t('labels.hint')}</p>
        <h3 className="text-sm font-semibold">{t('labels.design')}</h3>
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1" role="radiogroup" aria-label={t('labels.design')}>
          {LABEL_DESIGNS.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={design === d} onClick={() => chooseDesign(d)}
              className={`flex w-[136px] shrink-0 flex-col items-center gap-1 rounded-xl border-2 p-1.5 text-sm font-semibold ${design === d ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line'}`}>
              <span aria-hidden className="block h-[72px] w-[118px] overflow-hidden rounded border border-line">
                <span className="block origin-top-left text-left font-normal" style={{ transform: 'scale(0.62)', width: '50mm' }}>
                  <Label p={{ id: 'sample', unit: 'piece', stock: 1, barcode: '8901234567894', ...SAMPLE[d] } as Product} look={{
                    design: d, sheet: SAMPLE_SHEET, shopName, fields: { shop: true, name: true, mrp: true, price: true, code: false },
                    extras: { sample: { batch: 'B123', expiry: '2027-12-31' } }, dates: { packedOn: '2026-12-22', bestBefore: '2027-03-22', packer: '' },
                  }} />
                </span>
              </span>
              {t(`labels.designs.${d}`)}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-sm font-semibold">{t('labels.sheet')}
          <select value={sheet.id} onChange={(e) => {
            const chosen = own.find((s) => s.id === e.target.value)
            choosePaper(chosen ? ownSheet(chosen) : LABEL_SHEETS.find((s) => s.id === e.target.value) ?? sheet)
          }} className="h-11 rounded-xl border border-line bg-white px-2">
            {LABEL_SHEETS.map((s) => <option key={s.id} value={s.id}>{t(`labels.sheets.${s.id}`)}</option>)}
            {own.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.width} x {s.height} mm{s.across > 1 ? ` · ${t('labels.acrossShort', { count: s.across })}` : ''})</option>)}
            {sheet.name && !mine && <option value={sheet.id}>{sheet.name}</option>}
          </select>
        </label>
        {editing === null ? (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setEditing('new')} className={`min-h-11 ${btn.link}`}>+ {t('labels.ownSize')}</button>
            {mine && <>
              <button type="button" onClick={() => setEditing(mine)} className={`min-h-11 ${btn.link}`}>{t('labels.editSize')}</button>
              <button type="button" onClick={() => void deleteSize(mine)} className={`min-h-11 ${btn.danger}`}>{t('labels.deleteSize')}</button>
            </>}
          </div>
        ) : (
          <OwnLabelSize size={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={async (saved) => {
            choosePaper(ownSheet(saved))
            setEditing(null)
            await queryClient.invalidateQueries({ queryKey: [shopId, 'label-sizes'] })
          }} />
        )}
        {sheet.cols * sheet.rows > 1 && (
          <label className="flex items-center justify-between gap-2 text-sm">{t(sheet.roll ? 'labels.skipRow' : 'labels.skip')}
            <input value={skip} onChange={(e) => setSkip(e.target.value)} inputMode="numeric" className="h-11 w-20 rounded-lg border border-line text-center" /></label>
        )}
        <div className="flex flex-wrap gap-x-4">{TICKS[design].map(toggle)}</div>
        {design === 'packed' && (
          <div className="grid grid-cols-2 gap-2 text-sm">
            <label className="flex min-w-0 flex-col gap-1">{t('labels.packedOn')}<input type="date" value={typed.packedOn} onChange={(e) => setTyped({ ...typed, packedOn: e.target.value })} className={box} /></label>
            <label className="flex min-w-0 flex-col gap-1">{t('labels.bestBefore')}<input type="date" value={typed.bestBefore} min={typed.packedOn} onChange={(e) => setTyped({ ...typed, bestBefore: e.target.value })} className={box} /></label>
            <label className="col-span-2 flex flex-col gap-1">{t('labels.packer')}
              <input value={dates.packer} maxLength={140} onChange={(e) => { setPackerTouched(true); setTyped({ ...typed, packer: e.target.value }); keep(PACKER_KEY, e.target.value) }} className={box} /></label>
            <p className="col-span-2 text-xs text-muted">{t('labels.packedHint')}</p>
          </div>
        )}
        {sheet.h < need && <p role="status" className="rounded-xl bg-warn-soft p-2 text-sm text-warn-ink">{t('labels.tooShort', { need })}</p>}
        {thin && <p role="status" className="rounded-xl bg-warn-soft p-2 text-sm text-warn-ink">{t('labels.thinBars')}</p>}
      </section>

      <section className="flex flex-col gap-2 rounded-card bg-white p-3 print:hidden">
        {items.length > 1 && (
          <label className="flex items-center justify-between gap-2 border-b border-line pb-2 text-sm font-semibold">{t('labels.same')}
            <input value={same} onChange={(e) => {
              const n = e.target.value.replace(/\D/g, '').slice(0, 3)
              setSame(n)
              setCounts(n === '' ? {} : Object.fromEntries(picked.map((id) => [id, n])))
            }} inputMode="numeric" className="h-11 w-20 rounded-lg border border-line text-center" /></label>
        )}
        {items.map((p) => (
          <div key={p.id} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 flex-1 truncate">{nameOf(p)}{p.barcode ? '' : <span className="text-due"> · {t('tags.noBarcode')}</span>}</span>
              <input value={counts[p.id] ?? String(Math.max(1, Math.floor(p.stock)))} onChange={(e) => { setSame(''); setCounts({ ...counts, [p.id]: e.target.value }) }} inputMode="numeric"
                aria-label={`${t('tags.count')}: ${p.name}`} className="h-11 w-20 rounded-lg border border-line text-center" />
              <button onClick={() => setPicked(picked.filter((id) => id !== p.id))} aria-label={`${t('labels.remove')}: ${p.name}`} className="h-11 w-11 rounded-lg border border-line">✕</button>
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
          </div>
        ))}
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('labels.add')} aria-label={t('labels.add')} className="h-11 rounded-xl border border-line px-3" />
        {matches.map((p) => (
          <button key={p.id} onClick={() => { setPicked([...picked, p.id]); if (same) setCounts({ ...counts, [p.id]: same }); setSearch('') }} className="min-h-11 rounded-lg px-2 text-left hover:bg-[#f6faf9]">+ {nameOf(p)}</button>
        ))}
        {noCode.length > 0 && (
          <button disabled={busy} onClick={() => void makeCodes()} className={`min-h-11 px-3 rounded-xl ${btn.outline}`}>{t('labels.makeCodes', { count: noCode.length })}</button>
        )}
        {message && <p role="status" className="text-sm font-semibold">{message}</p>}
        <button onClick={print} disabled={labels.length === 0} className={`h-12 rounded-xl ${btn.solid}`}>
          {t('labels.print', { count: labels.length, pages: list.length })}</button>
        <p className="text-xs text-muted">{t(sheet.roll ? 'labels.rollTip' : 'labels.sheetTip', { w: rollWidth(sheet), h: sheet.h })}</p>
      </section>

      {/* Preview at real size; the print copy goes straight onto the page, outside the app's layout. */}
      {list.length > 0 && (
        <div className="overflow-x-auto print:hidden">
          <div className="flex w-max flex-col gap-3 [&_.label-page]:shadow [&_.label-page]:ring-1 [&_.label-page]:ring-gray-300">
            <Sheets list={list.slice(0, 3)} look={look} />
          </div>
          {list.length > 3 && <p className="mt-2 text-sm text-muted">{t('labels.morePages', { count: list.length - 3 })}</p>}
        </div>
      )}

      {past.length > 0 && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-3 print:hidden">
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
      {createPortal(<div className="gk-labels hidden print:block"><Sheets list={list} look={look} /></div>, document.body)}
    </div>
  )
}
