import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { decimalText } from '../lib/decimalText'
import { formatRupees } from '../lib/format'
import { GOLD_PURITIES, SILVER_PURITIES, karat, type MakingType, type Metal } from '../lib/jewellery'
import { shownError } from '../lib/notify'

interface Supplier { id: string; name: string; isActive?: boolean }
interface LotPiece { id: string; tagNo: number; name: string; gross: number; cost: number; sold: boolean }
export interface JewelleryLot {
  id: string; number: number; supplierId: string; supplierName: string; billNo: string | null; billDate: string; metal: Metal; purity: number
  gross: number; fine: number; cost: number; gst: number; total: number; pieces: LotPiece[]; sold: number
}

type Row = { name: string; gross: string; huid: string }
const blank: Row = { name: '', gross: '', huid: '' }
const box = 'h-11 min-w-0 rounded-xl border border-line bg-white px-3 outline-none focus:border-brand-line'
/** The tags may differ from the bill's weight by this much (as the server checks). */
const TOLERANCE = 0.01
const g3 = (n: number) => Math.round(n * 1000) / 1000

/**
 * A supplier's bill for finished jewellery: enter the lot once (supplier, bill no., metal, purity, weight and cost),
 * then cut it into tags. The tags must weigh what the bill says; each keeps its share of the cost, and the bill goes
 * on the supplier's khata.
 */
export function JewelleryLotPanel({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const suppliers = (useQuery({ queryKey: [shopId, 'suppliers', 'list'], queryFn: () => api<Supplier[]>('/v1/suppliers') }).data ?? []).filter((s) => s.isActive !== false)
  const lots = useQuery({ queryKey: [shopId, 'jewellery', 'lots'], queryFn: () => api<JewelleryLot[]>('/v1/jewellery/lots') }).data ?? []
  const [supplierId, setSupplierId] = useState('')
  const [billNo, setBillNo] = useState('')
  const [billDate, setBillDate] = useState('')
  const [metal, setMetal] = useState<Metal>('gold')
  const [purity, setPurity] = useState(916)
  const [gross, setGross] = useState('')
  const [cost, setCost] = useState('')
  const [gstPercent, setGstPercent] = useState('3')
  const [makingType, setMakingType] = useState<MakingType>('per_gram')
  const [making, setMaking] = useState('')
  const [wastage, setWastage] = useState('')
  const [tray, setTray] = useState('')
  const [rows, setRows] = useState<Row[]>([{ ...blank }])
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const lotGross = g3(Number(gross || 0))
  const tagged = g3(rows.reduce((s, r) => s + Number(r.gross || 0), 0))
  const diff = g3(tagged - lotGross)
  const matches = lotGross > 0 && Math.abs(diff) <= TOLERANCE
  const gst = Math.round(Number(cost || 0) * Number(gstPercent || 0)) / 100
  const filled = rows.filter((r) => r.name.trim() && Number(r.gross) > 0)
  const ready = supplierId && Number(cost) > 0 && matches && filled.length === rows.length
  const set = (i: number, patch: Partial<Row>) => setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const purities = metal === 'gold' ? GOLD_PURITIES : SILVER_PURITIES

  async function save() {
    setBusy(true); setMessage(null)
    try {
      const lot = await api<JewelleryLot>('/v1/jewellery/lots', 'POST', {
        id: crypto.randomUUID(), supplierId, billNo: billNo.trim() || null, billDate: billDate || null, metal, purity, gross: lotGross,
        cost: Number(cost), gstPercent: Number(gstPercent || 0),
        pieces: rows.map((r) => ({
          name: r.name.trim(), metal, purity, gross: Number(r.gross), makingType, makingValue: Number(making) || 0, wastagePercent: Number(wastage) || 0,
          huid: r.huid.trim() || null, tray: tray.trim() || null,
        })),
      })
      const tags = lot.pieces.map((p) => p.tagNo)
      setMessage({ ok: true, text: t('jwl8.lotSaved', { number: lot.number, from: Math.min(...tags), to: Math.max(...tags), count: tags.length, amount: formatRupees(lot.total), supplier: lot.supplierName }) })
      setRows([{ ...blank }]); setBillNo(''); setGross(''); setCost('')
      void qc.invalidateQueries({ queryKey: [shopId] })
    } catch (e) {
      setMessage({ ok: false, text: shownError(e) })
    } finally { setBusy(false) }
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
        <p className="text-sm text-muted">{t('jwl8.lotHint')}</p>
        {suppliers.length === 0 && <p className="rounded-xl bg-due-soft p-2 text-sm text-due">{t('jwl8.noSuppliers')}</p>}
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.supplier')}
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={box}>
              <option value="">{t('jwl8.chooseSupplier')}</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.billNo')}<input value={billNo} onChange={(e) => setBillNo(e.target.value)} maxLength={40} className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.billDate')}<input type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} className={box} /></label>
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
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.cost')}<input value={cost} onChange={(e) => setCost(decimalText(e.target.value))} inputMode="decimal" className={box} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('jwl8.gstPercent')}<input value={gstPercent} onChange={(e) => setGstPercent(decimalText(e.target.value))} inputMode="decimal" className={box} /></label>
          <p className="self-end pb-2 text-sm">{t('jwl8.gstAmount', { gst: formatRupees(gst), total: formatRupees(Number(cost || 0) + gst) })}</p>
        </div>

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
          <div key={i} className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-2">
            <input aria-label={t('jwl.name')} placeholder={t('jwl.namePlaceholder')} value={r.name} onChange={(e) => set(i, { name: e.target.value })} maxLength={80} className={box} />
            <input aria-label={t('jwl.grossG')} placeholder={t('jwl.grossG')} value={r.gross} onChange={(e) => set(i, { gross: decimalText(e.target.value) })} inputMode="decimal" className={box} />
            <input aria-label="HUID" placeholder="HUID" value={r.huid} onChange={(e) => set(i, { huid: e.target.value.toUpperCase() })} maxLength={6} className={box} />
            <button aria-label={t('jwl8.removeTag')} onClick={() => setRows((all) => all.filter((_, j) => j !== i))} disabled={rows.length === 1} className={`h-11 rounded-xl ${btn.outline}`}>×</button>
          </div>
        ))}
        <button onClick={() => setRows((all) => [...all, { ...blank }])} disabled={rows.length >= 200} className="h-11 rounded-xl border-2 border-dashed border-brand-line font-bold text-brand">{t('jwl8.addTag')}</button>
        <p role="status" className={`rounded-xl p-2 text-sm font-semibold ${lotGross <= 0 ? 'bg-[#edf2f1]' : matches ? 'bg-[#e3f2ee] text-[#0b5e4f]' : 'bg-due-soft text-due'}`}>
          {t('jwl8.weighs', { tagged: tagged.toFixed(3), lot: lotGross.toFixed(3) })}{lotGross > 0 && !matches ? ` · ${t(diff > 0 ? 'jwl8.over' : 'jwl8.short', { g: Math.abs(diff).toFixed(3) })}` : ''}
        </p>
        <button onClick={() => void save()} disabled={!ready || busy} className={`h-12 rounded-xl ${btn.solid}`}>{t('jwl8.saveLot', { count: rows.length })}</button>
        {message && <p role="status" className={`rounded-xl p-2 text-sm font-semibold ${message.ok ? 'bg-[#e3f2ee] text-[#0b5e4f]' : 'bg-due-soft text-due'}`}>{message.text}</p>}
      </section>

      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
        <h2 className="font-extrabold">{t('jwl8.recentLots')}</h2>
        {lots.length === 0 && <p className="text-sm text-muted">{t('jwl8.noLots')}</p>}
        {lots.map((l) => (
          <div key={l.id} className="flex items-start justify-between gap-2 border-b border-line py-2 text-sm last:border-0">
            <div className="min-w-0">
              <b>L-{l.number} · {l.supplierName}</b>{l.billNo && <span className="text-muted"> · {l.billNo}</span>}
              <p className="text-muted">{l.metal === 'gold' ? karat(l.metal, l.purity) : `${t('jwl.silver')} ${l.purity}`} · {l.gross.toFixed(3)} g · {t('jwl8.lotTags', { count: l.pieces.length, sold: l.sold })}</p>
              <p className="text-muted">{l.pieces.map((p) => `J-${p.tagNo}`).join(', ')}</p>
            </div>
            <span className="shrink-0 text-right font-bold">{formatRupees(l.total)}<span className="block text-xs font-normal text-muted">{new Date(`${l.billDate}T00:00:00`).toLocaleDateString()}</span></span>
          </div>
        ))}
      </section>
    </div>
  )
}
