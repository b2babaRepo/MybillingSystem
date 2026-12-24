import { DataTable } from '../components/DataTable'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { NewSupplierSheet } from '../components/SupplierForm'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { decimalText } from '../lib/decimalText'
import { formatRupees } from '../lib/format'
import { GOLD_PURITIES, SILVER_PURITIES, karat, type JewelleryPiece, type MakingType, type Metal } from '../lib/jewellery'
import { lotReasons, lotTolerance, type LotReason } from '../lib/lotWeight'
import { shownError } from '../lib/notify'
import { navigate } from '../router'

interface Supplier { id: string; name: string; isActive?: boolean }
interface LotPiece { id: string; tagNo: number; name: string; gross: number; cost: number; sold: boolean }
export interface JewelleryLot {
  id: string; number: number; supplierId: string; supplierName: string; billNo: string | null; billDate: string; metal: Metal; purity: number
  gross: number; fine: number; cost: number; gst: number; total: number; pieces: LotPiece[]; sold: number
  taggedGross?: number | null; billedPieces?: number | null; differenceReason?: LotReason | null
  item?: string | null
  /** Pieces of the bill not weighed and tagged yet. */
  waiting?: { pieces: number; gross: number; cost: number } | null
}

type Row = { name: string; gross: string; huid: string }
const blank: Row = { name: '', gross: '', huid: '' }
const box = 'h-11 min-w-0 rounded-xl border border-line bg-white px-3 outline-none focus:border-brand-line'
const WHY: Record<LotReason, string> = { scale: 'jwl8.whyScale', thread: 'jwl8.whyThread', short: 'jwl8.whyShort', returned: 'jwl8.whyReturned' }
const g3 = (n: number) => Math.round(n * 1000) / 1000

/** The lots whose bill is in but whose pieces still need weighing and tagging, each opening to be tagged. */
export function LotsWaiting({ lots, onOpen }: { lots: JewelleryLot[]; onOpen: (lot: JewelleryLot) => void }) {
  const { t } = useTranslation()
  if (lots.length === 0) return null
  return (
    <section className="flex flex-col gap-1 rounded-card bg-warn-soft p-4 text-warn-ink">
      <h2 className="font-extrabold">{t('jwl8.waitTitle')}</h2>
      <ul className="divide-y divide-current/15">
        {lots.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
            <span className="min-w-0 flex-1 basis-56"><b>L-{l.number}{l.item && ` · ${l.item}`}</b>
              <span className="block text-sm">{t('jwl8.waitLine', { n: l.waiting!.pieces, g: l.waiting!.gross.toFixed(3) })} · {l.supplierName}{l.billNo && ` · ${l.billNo}`}</span></span>
            <button type="button" onClick={() => onOpen(l)} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{t('jwl8.tagNow')}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

interface Saved { text: string; tags: string[] }

/**
 * A supplier's bill for finished jewellery: enter the lot once (supplier, bill no., metal, purity, weight and cost),
 * then cut it into tags, now or later. The tags must weigh what the bill says; each keeps its share of the cost, and
 * the whole bill goes on the supplier's khata as it is saved.
 */
export function JewelleryLotPanel({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const lots = useQuery({ queryKey: [shopId, 'jewellery', 'lots'], queryFn: () => api<JewelleryLot[]>('/v1/jewellery/lots') }).data ?? []
  const stock = useQuery({ queryKey: [shopId, 'jewellery', 'pieces', 'in', ''], queryFn: () => api<JewelleryPiece[]>('/v1/jewellery/pieces?status=in&q=') }).data ?? []
  const names = [...new Set(stock.map((p) => p.name))].sort()
  const [tagging, setTagging] = useState<JewelleryLot | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)
  const waiting = lots.filter((l) => l.waiting)
  const done = (s: Saved | null) => { setSaved(s); setTagging(null); if (s) window.scrollTo({ top: 0, behavior: 'smooth' }) }

  return (
    <div className="flex flex-col gap-3">
      <datalist id="jwl-lot-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      {saved && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-card bg-[#e3f2ee] p-3 font-semibold text-[#0b5e4f]">
          <p className="min-w-0 flex-1 basis-60">{saved.text}</p>
          {saved.tags.length > 0 && <button type="button" onClick={() => navigate(`/jewellery/tags/${saved.tags.join(',')}`)} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{t('jwl8.printThese', { n: saved.tags.length })}</button>}
        </div>
      )}
      {!tagging && <LotsWaiting lots={waiting} onOpen={(l) => { setSaved(null); setTagging(l) }} />}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        {/* A bill half typed is kept while a waiting lot is tagged. */}
        <div hidden={!!tagging}><LotForm shopId={shopId} onSaved={done} /></div>
        {tagging && <LotForm key={tagging.id} shopId={shopId} lot={tagging} like={stock.find((p) => tagging.pieces.some((x) => x.id === p.id))} onSaved={done} />}
        <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
          <h2 className="font-extrabold">{t('jwl8.recentLots')}</h2>
          {lots.length === 0 && <p className="text-sm text-muted">{t('jwl8.noLots')}</p>}
          {lots.length > 0 && <DataTable label={t('jwl8.recentLots')} rows={lots} rowKey={(l) => l.id}
            columns={[
              { key: 'no', header: '#', sortValue: (l) => l.number, render: (l) => <b className="whitespace-nowrap">L-{l.number}</b> },
              { key: 'supplier', narrow: 'lead', header: t('poTable.supplier'), sortValue: (l) => l.supplierName, render: (l) => <b>{l.supplierName}</b> },
              { key: 'bill', header: t('jwlTable.bill'), render: (l) => l.billNo || '—' },
              { key: 'date', header: t('cashTable.date'), sortValue: (l) => l.billDate, render: (l) => new Date(`${l.billDate}T00:00:00`).toLocaleDateString() },
              { key: 'purity', header: t('jwl.purity'), render: (l) => (l.metal === 'gold' ? karat(l.metal, l.purity) : `${t('jwl.silver')} ${l.purity}`) },
              { key: 'tags', header: t('jwl.tag'), render: (l) => <span title={l.pieces.map((p) => `J-${p.tagNo}`).join(', ')}>{t('jwl8.lotTags', { count: l.pieces.length, sold: l.sold })}{l.waiting && <span className="block text-xs text-warn-ink">{t('jwl8.waitLine', { n: l.waiting.pieces, g: l.waiting.gross.toFixed(3) })}</span>}</span> },
              { key: 'gross', header: t('jwl.gross'), align: 'right', sortValue: (l) => l.gross, render: (l) => <>{l.gross.toFixed(3)} g{l.differenceReason && <span className="block text-xs text-warn-ink">{l.taggedGross != null && `${t('jwl8.tagged', { g: l.taggedGross.toFixed(3) })} · `}{t(WHY[l.differenceReason])}</span>}</> },
              { key: 'total', header: t('expense.amount'), align: 'right', sortValue: (l) => l.total, render: (l) => <b>{formatRupees(l.total)}</b> },
            ]} />}
        </section>
      </div>
    </div>
  )
}

/** The bill and its tags; or, given a lot, only the tags a waiting lot still needs. */
function LotForm({ shopId, lot, like, onSaved }: { shopId: string; lot?: JewelleryLot; /** A tag already made from the lot: the rest start with its selling terms. */ like?: JewelleryPiece; onSaved: (saved: Saved | null) => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const suppliers = (useQuery({ queryKey: [shopId, 'suppliers', 'list'], queryFn: () => api<Supplier[]>('/v1/suppliers'), enabled: !lot }).data ?? []).filter((s) => s.isActive !== false)
  const [supplierId, setSupplierId] = useState('')
  const [addingSupplier, setAddingSupplier] = useState(false)
  const [billNo, setBillNo] = useState('')
  const [billDate, setBillDate] = useState('')
  /** What the bill is for: every tag below is called this, unless it is given its own name. */
  const [item, setItem] = useState(lot?.item ?? like?.name ?? '')
  const [metal, setMetal] = useState<Metal>(lot?.metal ?? 'gold')
  const [purity, setPurity] = useState(lot?.purity ?? 916)
  const [gross, setGross] = useState('')
  /** How many pieces the bill's weight holds: that many tags are laid out below, to weigh one by one. */
  const [count, setCount] = useState('')
  const [reason, setReason] = useState<LotReason | ''>('')
  const [cost, setCost] = useState('')
  const [gstPercent, setGstPercent] = useState('3')
  const [makingType, setMakingType] = useState<MakingType>(like?.makingType ?? 'per_gram')
  const [making, setMaking] = useState(like?.makingValue ? String(like.makingValue) : '')
  const [wastage, setWastage] = useState(like?.wastagePercent ? String(like.wastagePercent) : '')
  const [tray, setTray] = useState(like?.tray ?? '')
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: lot?.waiting?.pieces ?? 1 }, () => ({ ...blank })))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  /** What there is to tag: the bill's weight, or what earlier tags left of it. */
  const lotGross = g3(lot?.waiting?.gross ?? Number(gross || 0))
  const before = lot?.pieces.length ?? 0
  const tagged = g3(rows.reduce((s, r) => s + Number(r.gross || 0), 0))
  const diff = g3(tagged - lotGross)
  const tolerance = lotTolerance(before + rows.length)
  const near = lotGross > 0 && Math.abs(diff) <= tolerance
  const gst = Math.round(Number(cost || 0) * Number(gstPercent || 0)) / 100
  const nameOf = (r: Row) => r.name.trim() || item.trim()
  const pieces = lot?.waiting?.pieces ?? (Number(count) || 0)
  const layOut = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 3)
    setCount(digits)
    const want = Math.min(200, Number(digits) || 0)
    if (!want) return
    setRows((all) => {
      if (all.length < want) return [...all, ...Array.from({ length: want - all.length }, () => ({ ...blank }))]
      // Fewer: only empty tags are taken away, so a weight already typed is never lost.
      const keep = [...all]
      while (keep.length > want && !Object.values(keep.at(-1)!).some(Boolean)) keep.pop()
      return keep
    })
  }
  const setTags = (next: Row[]) => { setRows(next); if (count && next.length > pieces) setCount(String(next.length)) }
  /** Fewer tags than the bill has pieces: some did not come, or went back. */
  const missing = pieces > rows.length
  const matches = near && !missing
  const unweighed = rows.filter((r) => !(Number(r.gross) > 0)).length
  const left = g3(lotGross - tagged)
  // Everything here is weighed and still not what the bill says: the owner may save it with a reason.
  const differs = lotGross > 0 && unweighed === 0 && !matches && rows.length <= (pieces || rows.length)
  const reasons = differs ? lotReasons(near ? 0 : diff, missing) : []
  const why = reasons.find((r) => r === reason) ?? null
  const notHere = why === 'short' || why === 'returned'
  const filled = rows.filter((r) => nameOf(r) && Number(r.gross) > 0)
  const billed = !!lot || (!!supplierId && Number(cost) > 0 && lotGross > 0)
  const ready = billed && (matches || why) && filled.length === rows.length && (!pieces || pieces >= rows.length)
  // Some of them now and the rest later: only what is weighed becomes tags.
  const weighed = rows.filter((r) => Number(r.gross) > 0)
  const later = pieces - weighed.length
  const strayHuid = rows.some((r) => r.huid.trim() && !(Number(r.gross) > 0))
  const canWait = billed && later > 0 && tagged < lotGross && weighed.every(nameOf) && !strayHuid && (!lot || weighed.length > 0)
  const owed = lot ? lot.total / lot.gross : lotGross > 0 ? (Number(cost) + gst) / lotGross : 0
  const set = (i: number, patch: Partial<Row>) => setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const purities = metal === 'gold' ? GOLD_PURITIES : SILVER_PURITIES

  async function save(tagLater: boolean) {
    setBusy(true); setError('')
    try {
      const tags = (tagLater ? weighed : rows).map((r) => ({
        name: nameOf(r), metal, purity, gross: Number(r.gross), makingType, makingValue: Number(making) || 0, wastagePercent: Number(wastage) || 0,
        huid: r.huid.trim() || null, tray: tray.trim() || null,
      }))
      const differenceReason = tagLater ? null : why
      const now = lot
        ? await api<JewelleryLot>(`/v1/jewellery/lots/${lot.id}/tags`, 'POST', { pieces: tags, tagsBefore: before, tagLater, differenceReason })
        : await api<JewelleryLot>('/v1/jewellery/lots', 'POST', {
          id: crypto.randomUUID(), supplierId, billNo: billNo.trim() || null, billDate: billDate || null, metal, purity, gross: lotGross,
          cost: Number(cost), gstPercent: Number(gstPercent || 0), billedPieces: pieces || null, item: item.trim() || null, tagLater, differenceReason, pieces: tags,
        })
      const made = now.pieces.filter((p) => !lot?.pieces.some((x) => x.id === p.id))
      const numbers = made.map((p) => p.tagNo)
      setRows([{ ...blank }]); setItem(''); setBillNo(''); setGross(''); setCount(''); setReason(''); setCost('')
      onSaved({
        tags: made.map((p) => p.id),
        text: [
          t(lot ? 'jwl8.lotUpdated' : 'jwl8.billSaved', { number: now.number, amount: formatRupees(now.total), supplier: now.supplierName }),
          made.length > 0 && t('jwl8.tagsMade', { tags: made.length > 1 ? `J-${Math.min(...numbers)} – J-${Math.max(...numbers)}` : `J-${numbers[0]}` }),
          now.waiting && t('jwl8.stillWait', { n: now.waiting.pieces, g: now.waiting.gross.toFixed(3) }),
        ].filter(Boolean).join(' '),
      })
      void qc.invalidateQueries({ queryKey: [shopId] })
    } catch (e) {
      setError(shownError(e))
    } finally { setBusy(false) }
  }

  return (
      <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
        {lot ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0"><h2 className="text-lg font-extrabold">{t('jwl8.tagging', { number: lot.number })}{lot.item && ` · ${lot.item}`}</h2>
              <p className="text-sm text-muted">{lot.supplierName}{lot.billNo && ` · ${lot.billNo}`} · {metal === 'gold' ? karat(metal, purity) : `${t('jwl.silver')} ${purity}`} · {t('jwl8.waitLine', { n: pieces, g: lotGross.toFixed(3) })}</p></div>
            <button type="button" onClick={() => onSaved(null)} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>{t('cancel')}</button>
          </div>
        ) : <p className="text-sm text-muted">{t('jwl8.lotHint')} {t('jwl8.laterHint')}</p>}
        {addingSupplier && <NewSupplierSheet shopId={shopId} onClose={() => setAddingSupplier(false)} onSaved={(id) => { setSupplierId(id); void qc.invalidateQueries({ queryKey: [shopId, 'suppliers'] }) }} />}
        {!lot && <div className="grid gap-2 sm:grid-cols-3">
          <div className="flex flex-col items-start gap-1.5">
          <label className="flex w-full flex-col gap-1 text-sm font-semibold">{t('jwl8.supplier')}
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={box}>
              <option value="">{t('jwl8.chooseSupplier')}</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
            <button type="button" onClick={() => setAddingSupplier(true)} className={`min-h-11 rounded-xl px-4 text-sm ${btn.outline}`}>+ {t('supForm.title')}</button>
          </div>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.billNo')}<input value={billNo} onChange={(e) => setBillNo(e.target.value)} maxLength={40} className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.billDate')}<input type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.lotItem')}
            <input value={item} onChange={(e) => setItem(e.target.value)} list="jwl-lot-names" placeholder={t('jwl.namePlaceholder')} maxLength={80} className={`${box} font-normal`} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.metal')}
            <select value={metal} onChange={(e) => { const m = e.target.value as Metal; setMetal(m); setPurity(m === 'gold' ? 916 : 925) }} className={box}>
              <option value="gold">{t('jwl.gold')}</option><option value="silver">{t('jwl.silver')}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.purity')}
            <select value={purity} onChange={(e) => setPurity(Number(e.target.value))} className={box}>
              {purities.map((p) => <option key={p} value={p}>{metal === 'gold' ? `${karat(metal, p)} (${p})` : p}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.lotGross')}<input value={gross} onChange={(e) => setGross(decimalText(e.target.value))} inputMode="decimal" className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.lotPieces')}<input value={count} onChange={(e) => layOut(e.target.value)} inputMode="numeric" className={box} />
            {pieces > 0 && lotGross > 0 && <span className="text-xs font-normal text-muted">{t('jwl8.eachAbout', { g: (lotGross / pieces).toFixed(3) })}</span>}</label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.cost')}<input value={cost} onChange={(e) => setCost(decimalText(e.target.value))} inputMode="decimal" className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.gstPercent')}<input value={gstPercent} onChange={(e) => setGstPercent(decimalText(e.target.value))} inputMode="decimal" className={box} /></label>
          <p className="self-end pb-2 text-sm sm:col-span-1">{t('jwl8.gstAmount', { gst: formatRupees(gst), total: formatRupees(Number(cost || 0) + gst) })}</p>
        </div>}

        <h2 className="font-extrabold">{t('jwl8.sellingTerms')}</h2>
        <div className="grid gap-2 sm:grid-cols-4">
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.makingType')}
            <select value={makingType} onChange={(e) => setMakingType(e.target.value as MakingType)} className={box}>
              {(['per_gram', 'per_gram_gross', 'percent', 'per_piece'] as const).map((m) => <option key={m} value={m}>{t(`jwl.makingKind.${m}`)}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.making')}<input value={making} onChange={(e) => setMaking(decimalText(e.target.value))} inputMode="decimal" className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl.wastagePct')}<input value={wastage} onChange={(e) => setWastage(decimalText(e.target.value))} inputMode="decimal" className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.tray')}<input value={tray} onChange={(e) => setTray(e.target.value)} maxLength={30} className={box} /></label>
        </div>

        <h2 className="font-extrabold">{t('jwl8.tags')}</h2>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[1.25rem_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-2">
            <span className="text-right text-sm text-muted tabular-nums">{i + 1}</span>
            <input aria-label={t('jwl.name')} list="jwl-lot-names" placeholder={item.trim() || t('jwl.namePlaceholder')} value={r.name} onChange={(e) => set(i, { name: e.target.value })} maxLength={80} className={box} />
            <input aria-label={t('jwl.grossG')} placeholder={t('jwl.grossG')} value={r.gross} onChange={(e) => set(i, { gross: decimalText(e.target.value) })} inputMode="decimal" className={box} />
            <input aria-label="HUID" placeholder="HUID" value={r.huid} onChange={(e) => set(i, { huid: e.target.value.toUpperCase() })} maxLength={6} className={box} />
            <button aria-label={t('jwl8.removeTag')} onClick={() => setTags(rows.filter((_, j) => j !== i))} disabled={rows.length === 1 && before === 0} className={`h-11 rounded-xl ${btn.outline}`}>×</button>
          </div>
        ))}
        <button onClick={() => setTags([...rows, { ...blank }])} disabled={rows.length >= (lot ? pieces : 200)} className="h-11 rounded-xl border-2 border-dashed border-brand-line font-bold text-brand">{t('jwl8.addTag')}</button>
        <p role="status" className={`rounded-xl p-2 text-sm font-semibold ${lotGross <= 0 || (unweighed > 0 && left > 0) ? 'bg-[#edf2f1]' : matches ? 'bg-[#e3f2ee] text-[#0b5e4f]' : 'bg-due-soft text-due'}`}>
          {t('jwl8.weighs', { tagged: tagged.toFixed(3), lot: lotGross.toFixed(3) })}{lotGross > 0 && unweighed > 0 && left > 0 ? ` · ${t('jwl8.toWeigh', { count: unweighed, g: left.toFixed(3) })}` : near && diff !== 0 ? ` · ${t('jwl8.allowed', { g: Math.abs(diff).toFixed(3), max: tolerance.toFixed(3) })}` : lotGross > 0 && !near ? ` · ${t(diff > 0 ? 'jwl8.over' : 'jwl8.short', { g: Math.abs(diff).toFixed(3) })}` : ''}
        </p>
        {lotGross > 0 && tagged > 0 && unweighed > 0 && rows.length > 1 && <p className="text-sm text-muted">{t('jwl8.pieceGone')}</p>}
        {reasons.length > 0 && (
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.why')}
            <select value={why ?? ''} onChange={(e) => setReason(e.target.value as LotReason | '')} className={box}>
              <option value="">{t('jwl8.choose')}</option>
              {reasons.map((r) => <option key={r} value={r}>{t(WHY[r])}</option>)}
            </select>
            {notHere && owed > 0 && <span className="rounded-xl bg-warn-soft p-2 text-sm font-normal text-warn-ink">{t('jwl8.owedHint', { amount: formatRupees(Math.round(owed * (lotGross - tagged))) })}</span>}
          </label>
        )}
        {pieces > 0 && pieces !== rows.length && !why && !canWait && <p role="alert" className="rounded-xl bg-due-soft p-2 text-sm font-semibold text-due">{t('jwl8.wrongCount', { tags: rows.length, count: pieces })}</p>}
        {strayHuid && later > 0 && <p className="text-sm text-muted">{t('jwl8.huidNoWeight')}</p>}
        {(!canWait || ready) && <button type="button" onClick={() => void save(false)} disabled={!ready || busy} className={`min-h-12 rounded-xl px-3 ${btn.solid}`}>{lot ? t(rows.length > 0 ? 'jwl8.finish' : 'jwl8.closeLot', { n: rows.length }) : t('jwl8.saveLot', { count: rows.length })}</button>}
        {canWait && <button type="button" onClick={() => void save(true)} disabled={busy} className={`min-h-12 rounded-xl px-3 ${ready ? btn.outline : btn.solid}`}>{t(weighed.length > 0 ? 'jwl8.tagSome' : 'jwl8.tagLater', { tags: weighed.length, n: later })}</button>}
        {error && <p role="alert" className="rounded-xl bg-due-soft p-2 text-sm font-semibold text-due">{error}</p>}
      </section>
  )
}
