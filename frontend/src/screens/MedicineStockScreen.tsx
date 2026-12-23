import { shownLocale } from '../i18n'
import { formatStripQty } from '../lib/stripQty'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Field } from '../components/ui'
import { api } from '../lib/api'
import { useProducts } from '../lib/products'
import { formatRupees } from '../lib/format'
import { DataTable } from '../components/DataTable'
import { shownError } from '../lib/notify'
import { RETURN_SUPPLIER_KEY } from '../lib/returnReasons'
import { navigate } from '../router'

interface Batch { id: string; batchNo: string; expiry: string; mrp: number; costPrice: number | null; quantity: number; expired: boolean; daysLeft: number }
interface Expiring { id: string; productId: string; productName: string; batchNo: string; expiry: string; quantity: number; value: number; expired: boolean; daysLeft: number }

const month = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(shownLocale(), { month: 'short', year: 'numeric' })
const select = 'h-12 w-full rounded-xl border border-line bg-white px-3'

/** Medicines by batch: receive a batch (batch no., expiry, MRP, cost, free units), see each medicine's batches, and what is expiring. */
export function MedicineStockScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [days, setDays] = useState(180)
  const expiring = useQuery({ queryKey: [shopId, 'batches', 'expiring', days], queryFn: () => api<Expiring[]>(`/v1/batches/expiring?days=${days}`) }).data ?? []
  const lost = expiring.filter((e) => e.expired).reduce((s, e) => s + e.value, 0)
  const perPack = new Map(useProducts(shopId).products.map((p) => [p.id, p.unitsPerPack]))
  const shown = (e: Expiring) => formatStripQty(e.quantity, perPack.get(e.productId))
  return (
    <div className="flex flex-col gap-3 p-4 pb-28 lg:mx-auto lg:w-full lg:max-w-none">
      <Receive shopId={shopId} />
      <OpeningGrid shopId={shopId} />
      <BySupplier shopId={shopId} />
      <BatchAnalysis shopId={shopId} />
      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold">{t('batches.expiring')}</h3>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label={t('batches.within')} className="h-10 rounded-xl border border-line bg-white px-2 text-sm">
            {[30, 90, 180, 365].map((d) => <option key={d} value={d}>{t('batches.days', { count: d })}</option>)}
          </select>
        </div>
        <p className="text-xs text-muted">{t('batches.expiringHint')}</p>
        {lost > 0 && <p className="rounded-xl bg-due-soft p-2 text-sm font-semibold text-due">{t('batches.expiredValue', { value: formatRupees(lost) })}</p>}
        {expiring.length === 0 && <p className="text-sm text-muted">{t('batches.noneExpiring')}</p>}
        {expiring.length > 0 && (
          <div className="hidden lg:block">
            <DataTable label={t('batches.expiring')} rows={expiring} rowKey={(e) => e.id} download={`expiring-${days}-days`} defaultSort={{ key: 'expiry', dir: 1 }}
              columns={[
                { key: 'name', header: t('batches.medicine'), sortValue: (e) => e.productName, filter: { kind: 'text', value: (e) => e.productName }, render: (e) => <span className="font-semibold">{e.productName}</span>, csv: (e) => e.productName },
                { key: 'batch', header: t('batches.batchNo'), width: 'w-32', sortValue: (e) => e.batchNo, filter: { kind: 'text', value: (e) => e.batchNo }, render: (e) => <span className="font-mono text-xs">{e.batchNo}</span>, csv: (e) => e.batchNo },
                { key: 'expiry', header: t('batches.expiry'), width: 'w-28', sortValue: (e) => e.expiry, render: (e) => month(e.expiry), csv: (e) => e.expiry },
                { key: 'qty', header: t('batches.quantity'), align: 'right', width: 'w-20', sortValue: (e) => e.quantity, render: (e) => shown(e), csv: (e) => e.quantity },
                { key: 'value', header: t('stockTable.value'), align: 'right', width: 'w-28', sortValue: (e) => e.value, render: (e) => <b>{formatRupees(e.value)}</b>, csv: (e) => e.value },
                { key: 'left', header: t('reorderTable.daysLeft'), width: 'w-36', sortValue: (e) => e.daysLeft,
                  filter: { kind: 'select', value: (e) => (e.expired ? 'expired' : e.daysLeft <= 30 ? 'soon' : 'later'), options: (['expired', 'soon', 'later'] as const).map((k) => ({ value: k, label: t(`medTable.${k}`) })) },
                  render: (e) => <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${e.expired ? 'bg-due-soft text-due' : e.daysLeft <= 30 ? 'bg-warn-soft text-warn' : 'bg-[#edf2f1] text-muted'}`}>{e.expired ? t('batches.expired') : t('batches.daysLeft', { count: e.daysLeft })}</span>, csv: (e) => (e.expired ? -1 : e.daysLeft) },
              ]}
              footer={[t('supTable.items', { count: expiring.length }), '', '', String(expiring.reduce((n, e) => n + e.quantity, 0)), formatRupees(expiring.reduce((n, e) => n + e.value, 0)), '']} />
          </div>
        )}
        {expiring.map((e) => (
          <div key={e.id} className={`lg:hidden flex justify-between gap-2 rounded-xl p-2 text-sm ${e.expired ? 'bg-due-soft' : e.daysLeft <= 30 ? 'bg-warn-soft' : 'bg-ground'}`}>
            <span><b>{e.productName}</b><span className="block text-xs">{t('batches.batchLine', { batch: e.batchNo, month: month(e.expiry), qty: shown(e) })} · {e.expired ? t('batches.expired') : t('batches.daysLeft', { count: e.daysLeft })}</span></span>
            <span className="shrink-0 font-semibold">{formatRupees(e.value)}</span>
          </div>
        ))}
      </section>
    </div>
  )
}

function Receive({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const medicines = useProducts(shopId).products.filter((p) => !p.isService)
  const [productId, setProductId] = useState('')
  const batches = useQuery({ queryKey: [shopId, 'batches', productId], enabled: !!productId, queryFn: () => api<Batch[]>(`/v1/products/${productId}/batches`) }).data ?? []
  const blank = { batchNo: '', expiry: '', mrp: '', cost: '', quantity: '', free: '' }
  const [d, setD] = useState(blank)
  const [message, setMessage] = useState('')
  const set = (key: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [key]: e.target.value })
  const paid = Number(d.quantity) || 0
  const free = Number(d.free) || 0
  const realCost = Number(d.cost) > 0 && paid > 0 ? (Number(d.cost) * paid) / (paid + free) : null

  async function save() {
    setMessage('')
    try {
      await api(`/v1/products/${productId}/batches`, 'POST', {
        id: crypto.randomUUID(), batchNo: d.batchNo.trim(), expiryMonth: d.expiry, mrp: Number(d.mrp) || 0, costPrice: d.cost ? Number(d.cost) : null, quantity: paid, freeQuantity: free,
      })
      setD(blank)
      setMessage(t('batches.received'))
      void queryClient.invalidateQueries({ queryKey: [shopId] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-3">
      <h3 className="font-bold">{t('batches.receive')}</h3>
      <select value={productId} onChange={(e) => setProductId(e.target.value)} aria-label={t('batches.medicine')} className={select}>
        <option value="">{t('batches.chooseMedicine')}</option>{medicines.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {productId && (
        <>
          {batches.length > 0 && (
            <table className="w-full border-collapse overflow-hidden rounded-xl text-sm">
              <thead className="bg-brand-soft text-left text-xs uppercase tracking-wide">
                <tr><th className="px-2 py-1.5">{t('batches.batchNo')}</th><th className="px-2 py-1.5">{t('batches.expiry')}</th><th className="px-2 py-1.5 text-right">{t('batches.quantity')}</th>
                  <th className="px-2 py-1.5 text-right">MRP</th><th className="px-2 py-1.5 text-right">{t('batches.cost')}</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {batches.map((b) => (
                  <tr key={b.id} className={b.expired ? 'bg-due-soft text-due' : b.daysLeft <= 30 ? 'bg-warn-soft' : ''}>
                    <td className="px-2 py-1.5 font-mono text-xs">{b.batchNo}</td>
                    <td className="px-2 py-1.5">{month(b.expiry)}{b.expired ? ` · ${t('batches.expired')}` : ''}</td>
                    <td className="px-2 py-1.5 text-right">{formatStripQty(b.quantity, medicines.find((p) => p.id === productId)?.unitsPerPack)}</td>
                    <td className="px-2 py-1.5 text-right">{formatRupees(b.mrp)}</td>
                    <td className="px-2 py-1.5 text-right">{b.costPrice != null ? formatRupees(b.costPrice) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('batches.batchNo')} value={d.batchNo} onChange={set('batchNo')} />
            <Field label={t('batches.expiry')} type="month" value={d.expiry} onChange={set('expiry')} />
            <Field label="MRP" value={d.mrp} onChange={set('mrp')} inputMode="decimal" />
            <Field label={t('batches.cost')} value={d.cost} onChange={set('cost')} inputMode="decimal" />
            <Field label={t('batches.quantity')} value={d.quantity} onChange={set('quantity')} inputMode="decimal" />
            <Field label={t('batches.free')} value={d.free} onChange={set('free')} inputMode="decimal" placeholder="0" />
          </div>
          {realCost !== null && free > 0 && <p className="text-xs text-muted">{t('batches.realCost', { cost: formatRupees(Math.round(realCost * 100) / 100) })}</p>}
          <Button disabled={!d.batchNo.trim() || !d.expiry || !(Number(d.mrp) > 0) || !(paid > 0)} onClick={() => void save()}>{t('batches.save')}</Button>
        </>
      )}
      {message && <p className="text-sm font-semibold text-brand-deep">{message}</p>}
    </section>
  )
}

interface OpeningRow { productId: string; batchNo: string; expiry: string; mrp: string; cost: string; quantity: string }
const blankRow = (): OpeningRow => ({ productId: '', batchNo: '', expiry: '', mrp: '', cost: '', quantity: '' })
const cell = 'h-10 w-full rounded-lg border border-line bg-white px-2 text-sm'

/** Day one: the shelf as it stands, many medicines and batches in one grid, saved as opening stock (not as purchases). */
function OpeningGrid({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { products } = useProducts(shopId)
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<OpeningRow[]>([blankRow(), blankRow(), blankRow()])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const set = (i: number, patch: Partial<OpeningRow>) => setRows((all) => {
    const next = all.map((r, j) => (j === i ? { ...r, ...patch } : r))
    // A new empty row appears once the last one is used, so typing never stops for a button.
    return next[next.length - 1].productId ? [...next, blankRow()] : next
  })
  const ready = rows.filter((r) => r.productId && r.batchNo.trim() && r.expiry && Number(r.mrp) > 0 && Number(r.quantity) > 0)
  const save = async () => {
    setBusy(true); setMessage(null)
    const failed: OpeningRow[] = []
    let errorText = ''
    for (const r of ready) {
      try {
        await api(`/v1/products/${r.productId}/batches`, 'POST', { id: crypto.randomUUID(), batchNo: r.batchNo.trim(), expiryMonth: r.expiry, mrp: Number(r.mrp), costPrice: r.cost ? Number(r.cost) : null, quantity: Number(r.quantity), opening: true })
      } catch (e) { failed.push(r); errorText = shownError(e) }
    }
    setBusy(false)
    await queryClient.invalidateQueries({ queryKey: [shopId] })
    // Saved rows leave the grid; any the server refused stay, with why.
    setRows([...failed, blankRow()])
    setMessage(failed.length ? `${t('openingGrid.saved', { count: ready.length - failed.length })} · ${errorText}` : t('openingGrid.saved', { count: ready.length }))
  }
  if (!open) return <Button tone="plain" onClick={() => setOpen(true)}>{t('openingGrid.open')}</Button>
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-3">
      <h3 className="font-bold">{t('openingGrid.title')}</h3>
      <p className="text-xs text-muted">{t('openingGrid.hint')}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr className="text-left text-xs text-muted">
            <th className="w-[34%] p-1">{t('batches.medicine')}</th><th className="p-1">{t('batches.batchNo')}</th><th className="p-1">{t('batches.expiry')}</th>
            <th className="p-1">MRP</th><th className="p-1">{t('openingGrid.cost')}</th><th className="p-1">{t('batches.quantity')}</th>
          </tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="p-1"><select aria-label={t('batches.medicine')} value={r.productId} onChange={(e) => set(i, { productId: e.target.value, mrp: r.mrp || String(products.find((p) => p.id === e.target.value)?.mrp ?? '') })} className={cell}>
                  <option value="">—</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select></td>
                <td className="p-1"><input aria-label={t('batches.batchNo')} value={r.batchNo} onChange={(e) => set(i, { batchNo: e.target.value })} className={cell} /></td>
                <td className="p-1"><input aria-label={t('batches.expiry')} type="month" value={r.expiry} onChange={(e) => set(i, { expiry: e.target.value })} className={cell} /></td>
                <td className="p-1"><input aria-label="MRP" inputMode="decimal" value={r.mrp} onChange={(e) => set(i, { mrp: e.target.value })} className={cell} /></td>
                <td className="p-1"><input aria-label={t('openingGrid.cost')} inputMode="decimal" value={r.cost} onChange={(e) => set(i, { cost: e.target.value })} className={cell} /></td>
                <td className="p-1"><input aria-label={t('batches.quantity')} inputMode="decimal" value={r.quantity} onChange={(e) => set(i, { quantity: e.target.value })} className={cell} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {message && <p className="text-sm font-semibold">{message}</p>}
      <Button onClick={() => void save()} disabled={busy || ready.length === 0}>{t('openingGrid.save', { count: ready.length })}</Button>
    </section>
  )
}

interface AnalysisRow { batchId: string; medicine: string; batchNo: string; expiry: string; mrp: number; cost: number | null; received: number; sold: number; inHand: number; value: number; supplier: string | null; daysLeft: number }
interface SupplierGroup { supplier: string; supplierId: string | null; value: number; batches: AnalysisRow[] }

/** Near-expiry stock by the supplier it came from: what to send back to whom, most value first. */
function BySupplier({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const groups = useQuery({ queryKey: [shopId, 'batches', 'by-supplier'], queryFn: () => api<SupplierGroup[]>('/v1/batches/expiring-by-supplier?days=90') }).data ?? []
  if (groups.length === 0) return null
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-3">
      <h3 className="font-bold">{t('batchReport.bySupplier')}</h3>
      <p className="text-xs text-muted">{t('batchReport.bySupplierHint')}</p>
      {groups.map((g) => (
        <details key={g.supplier} className="rounded-xl bg-ground p-2 text-sm">
          <summary className="flex cursor-pointer justify-between gap-2"><b>{g.supplier || t('batchReport.noSupplier')}</b><span className="font-semibold">{formatRupees(g.value)} · {t('supTable.items', { count: g.batches.length })}</span></summary>
          {g.batches.map((b) => (
            <div key={b.batchId} className="mt-1 flex justify-between gap-2 border-t border-line pt-1">
              <span>{b.medicine}<span className="block text-xs text-muted">{t('batches.batchLine', { batch: b.batchNo, month: month(b.expiry), qty: b.inHand })} · {b.daysLeft < 0 ? t('batches.expired') : t('batches.daysLeft', { count: b.daysLeft })}</span></span>
              <span className="shrink-0">{formatRupees(b.value)}</span>
            </div>
          ))}
          {g.supplierId && (
            <Button tone="plain" className="mt-2 h-10" onClick={() => { sessionStorage.setItem(RETURN_SUPPLIER_KEY, g.supplierId!); navigate('/medical/returns') }}>{t('returnAll.send')}</Button>
          )}
        </details>
      ))}
    </section>
  )
}

/** Batch-wise stock and sales (Marg's analysis): received, sold in the period, in hand, value at cost, supplier. */
function BatchAnalysis({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const rows = useQuery({ queryKey: [shopId, 'batches', 'analysis'], queryFn: () => api<AnalysisRow[]>('/v1/batches/analysis') }).data ?? []
  if (rows.length === 0) return null
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-3">
      <h3 className="font-bold">{t('batchReport.title')}</h3>
      <p className="text-xs text-muted">{t('batchReport.hint')}</p>
      <DataTable label={t('batchReport.title')} rows={rows} rowKey={(r) => r.batchId} download="batch-stock-sales" defaultSort={{ key: 'name', dir: 1 }}
        columns={[
          { key: 'name', header: t('batches.medicine'), sortValue: (r) => r.medicine, filter: { kind: 'text', value: (r) => r.medicine }, render: (r) => <span className="font-semibold">{r.medicine}</span>, csv: (r) => r.medicine },
          { key: 'batch', header: t('batches.batchNo'), width: 'w-24', sortValue: (r) => r.batchNo, render: (r) => <span className="font-mono text-xs">{r.batchNo}</span>, csv: (r) => r.batchNo },
          { key: 'expiry', header: t('batches.expiry'), width: 'w-40', sortValue: (r) => r.expiry, render: (r) => <span className={`whitespace-nowrap ${r.daysLeft < 0 ? 'font-semibold text-due' : r.daysLeft < 180 ? 'font-semibold text-warn' : ''}`}>{month(r.expiry)}{r.daysLeft < 0 ? <span className="ml-1 rounded bg-due/10 px-1 text-[10px]">{t('batches.expired')}</span> : r.inHand > 0 && r.daysLeft < 180 ? <span className="ml-1 rounded bg-warn-soft px-1 text-[10px]">{t('nearExpiry.short')}</span> : null}</span>, csv: (r) => r.expiry },
          { key: 'mrp', header: 'MRP', align: 'right', width: 'w-20', sortValue: (r) => r.mrp, render: (r) => formatRupees(r.mrp), csv: (r) => r.mrp },
          { key: 'in', header: t('batchReport.received'), align: 'right', width: 'w-20', sortValue: (r) => r.received, render: (r) => r.received, csv: (r) => r.received },
          { key: 'sold', header: t('batchReport.sold'), align: 'right', width: 'w-24', sortValue: (r) => r.sold, render: (r) => r.sold, csv: (r) => r.sold },
          { key: 'hand', header: t('batchReport.inHand'), align: 'right', width: 'w-20', sortValue: (r) => r.inHand, render: (r) => <b>{r.inHand}</b>, csv: (r) => r.inHand },
          { key: 'value', header: t('stockTable.value'), align: 'right', width: 'w-24', sortValue: (r) => r.value, render: (r) => formatRupees(r.value), csv: (r) => r.value },
          { key: 'supplier', header: t('batchReport.supplier'), width: 'w-32', sortValue: (r) => r.supplier ?? '', filter: { kind: 'text', value: (r) => r.supplier ?? '' }, render: (r) => r.supplier ?? '—', csv: (r) => r.supplier ?? '' },
        ]}
        footer={[t('supTable.items', { count: rows.length }), '', '', '', String(rows.reduce((n, r) => n + r.received, 0)), String(rows.reduce((n, r) => n + r.sold, 0)), String(rows.reduce((n, r) => n + r.inHand, 0)), formatRupees(rows.reduce((n, r) => n + r.value, 0)), '']} />
    </section>
  )
}
