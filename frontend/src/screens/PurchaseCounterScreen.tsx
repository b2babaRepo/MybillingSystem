import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { PurchaseGrid } from '../components/PurchaseGrid'
import { NetworkError, api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { useBillParty } from '../lib/billParty'
import { useProducts } from '../lib/data'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'
import { enqueue } from '../lib/outbox'
import { costEach, emptyPurchaseRow, isReady, lineTotal, repeatOf, schemeOf, type PurchaseRow } from '../lib/purchaseRow'
import { shopTypes, useShopSettings } from '../lib/reports'
import { navigate } from '../router'

interface Entry { kind: string; cancelled: boolean; note: string | null; occurredAt: string }
interface Detail { supplier: { id: string; name: string; gstin?: string | null }; entries: Entry[] }

/**
 * The purchase counter: a supplier's bill typed in as one grid, the way the sale counter takes a sale. The supplier is
 * picked in the bill header (name, phone or GSTIN); their bill number warns when it is already entered; each row can
 * set the item's new selling price as the stock comes in. F12 saves; with no network the bill waits in the outbox.
 */
export function PurchaseCounterScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { products } = useProducts(shopId)
  const medical = shopTypes(useShopSettings(shopId).data).includes('medical')
  const supplierId = useBillParty().supplierId
  const detail = useQuery({ queryKey: [shopId, 'suppliers', supplierId], queryFn: () => api<Detail>(`/v1/suppliers/${supplierId}`), enabled: !!supplierId })
  const [rows, setRows] = useState<PurchaseRow[]>([emptyPurchaseRow()])
  const [billNo, setBillNo] = useState('')
  const [billDate, setBillDate] = useState('')
  const [inclusive, setInclusive] = useState(false)
  const [extra, setExtra] = useState('')
  const [printed, setPrinted] = useState('')
  const [paid, setPaid] = useState('')
  const [mode, setMode] = useState<'cash' | 'upi' | 'bank'>('cash')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const billNoBox = useRef<HTMLInputElement>(null)


  // A row always waits empty at the bottom, so the next item is typed straight in.
  const withTail = (list: PurchaseRow[]) => (list[list.length - 1]?.productId ? [...list, emptyPurchaseRow()] : list)
  const choosable = products.filter((p) => !p.isService)
  const ready = rows.filter((r) => isReady(r, medical))
  const total = Math.round((ready.reduce((s, r) => s + lineTotal(r, inclusive), 0) + (Number(extra) || 0)) * 100) / 100
  const printedOff = Number(printed) > 0 && Math.abs(Number(printed) - total) > 1
  const repeat = repeatOf(detail.data?.entries ?? [], billNo)
  const priceChanges = ready.filter((r) => { const p = products.find((x) => x.id === r.productId); return !!p && Number(r.saleRate) > 0 && Number(r.saleRate) !== p.sellingPrice }).length

  const set = (i: number, key: keyof PurchaseRow, value: string) => setRows((now) => now.map((r, x) => (x === i ? { ...r, [key]: value } : r)))
  const nameOf = (r: PurchaseRow) => r.text ?? products.find((p) => p.id === r.productId)?.name ?? ''
  /** As Marg does: a new line starts with the item's GST and MRP and the rate last paid (this supplier's first), all editable. */
  const pickItem = (i: number, text: string) => {
    const id = choosable.find((p) => p.name.toLowerCase() === text.trim().toLowerCase())?.id ?? ''
    const was = rows[i]?.productId
    setRows((now) => withTail(now.map((r, x) => (x === i ? { ...r, text, productId: id } : r))))
    if (!id || id === was) return
    const p = products.find((x) => x.id === id)
    const fill = (from: Partial<PurchaseRow>) => setRows((now) => now.map((r, x) => (x === i && r.productId === id
      ? { ...r, ...Object.fromEntries(Object.entries(from).filter(([k, v]) => v !== '' && !r[k as keyof PurchaseRow])) } : r)))
    fill({ gst: p?.gstRate != null ? String(p.gstRate) : '', mrp: p?.mrp ? String(p.mrp) : '' })
    const ptr = p?.ptr ? String(p.ptr) : ''
    void api<{ supplier: string; rate: number; mrp: number | null; discountPercent: number; quantity: number; free: number }[]>(`/v1/suppliers/item-purchases/${id}`).then((past) => {
      // Marg's "remember this discount": this supplier's own discount and free scheme come back; another supplier's don't.
      const own = past.find((x) => x.supplier === detail.data?.supplier.name)
      const last = own ?? past[0]
      fill(last ? {
        unitCost: String(last.rate), mrp: last.mrp ? String(last.mrp) : '',
        ...(own ? { discount: own.discountPercent ? String(own.discountPercent) : '', scheme: schemeOf(own.quantity, own.free) } : {}),
      } : { unitCost: ptr })
    }).catch(() => fill({ unitCost: ptr }))
  }

  const clear = () => { setRows([emptyPurchaseRow()]); setBillNo(''); setBillDate(''); setExtra(''); setPrinted(''); setPaid(''); setInclusive(false) }

  const save = async () => {
    if (busy) return
    setMessage('')
    if (!supplierId) { setMessage(t('purchaseCounter.pickSupplier')); document.getElementById('bill-party')?.focus(); return }
    if (ready.length === 0) { setMessage(t('purchaseCounter.noRows')); return }
    if (repeat && !(await confirmAsk(t('supplier2.repeatBill', { no: billNo.trim() })))) { billNoBox.current?.focus(); return }
    if (printedOff && !(await confirmAsk(t('buyCheck.confirm', { printed: formatRupees(Number(printed)), total: formatRupees(total) })))) return
    const path = '/v1/suppliers/purchases'
    const body = {
      id: crypto.randomUUID(), supplierId, billNo: billNo.trim() || null, paidAmount: Number(paid) || 0, paymentMode: mode, billDate: billDate || null, extra: Number(extra) || 0,
      lines: ready.map((r) => ({
        productId: r.productId, quantity: Number(r.quantity), unitCost: Math.round(costEach(r, inclusive) * 10000) / 10000, freeQuantity: Number(r.free) || 0,
        discountPercent: Number(r.discount) || 0, discount2Percent: Number(r.disc2) || 0, saleRate: Number(r.saleRate) > 0 ? Number(r.saleRate) : null,
        rateB: Number(r.rateB) > 0 ? Number(r.rateB) : null, rateC: Number(r.rateC) > 0 ? Number(r.rateC) : null, gstRate: r.gst === '' ? null : Number(r.gst),
        ...(r.barcode?.trim() ? { barcode: r.barcode.trim() } : {}),
        ...(medical && r.batchNo.trim() ? { batchNo: r.batchNo.trim(), expiryMonth: r.expiry, mrp: Number(r.mrp) } : Number(r.mrp) > 0 ? { mrp: Number(r.mrp) } : {}),
      })),
    }
    setBusy(true)
    try {
      let queued = false
      let over: { limit: number; owed: number } | null | undefined
      try {
        over = (await api<{ overCreditLimit?: { limit: number; owed: number } | null } | null>(path, 'POST', body))?.overCreditLimit
      } catch (e) {
        if (!(e instanceof NetworkError)) throw e
        await enqueue({ id: crypto.randomUUID(), shopId, kind: 'supplier', path, body, label: `${detail.data?.supplier.name ?? ''} · ${formatRupees(total)}` })
        queued = true
      }
      setMessage(queued ? t('suppliers.queued') : over ? t('supplierLimit.over', { owed: formatRupees(over.owed), limit: formatRupees(over.limit) }) : t('purchaseCounter.saved', { amount: formatRupees(total), count: ready.length }))
      clear()
      void queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers'] })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      billNoBox.current?.focus()
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  // The counter's keys: F12 saves, Alt+N jumps to the empty row's item box.
  const saveRef = useRef(save)
  useEffect(() => { saveRef.current = save })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F12') { e.preventDefault(); void saveRef.current() }
      else if (e.altKey && !e.shiftKey && e.code === 'KeyN') {
        e.preventDefault()
        const boxes = document.querySelectorAll<HTMLInputElement>('[data-item] input')
        boxes[boxes.length - 1]?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const box = 'h-10 rounded-lg border border-line bg-white px-3 text-sm'
  return (
    <div className="flex flex-col gap-3 p-4">
      <section className="flex flex-wrap items-end gap-3 rounded-xl bg-white p-3 shadow-sm">
        <label className="flex flex-col gap-1 text-xs text-muted">{t('purchaseCounter.billNo')}
          <input ref={billNoBox} value={billNo} onChange={(e) => setBillNo(e.target.value)} maxLength={40} className={`${box} w-40 ${repeat ? 'border-due bg-due-soft' : ''}`} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">{t('supplier2.billDate')}
          <input type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} className={box} />
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={inclusive} onChange={(e) => setInclusive(e.target.checked)} />{t('purchaseCounter.inclusive')}</label>
        {repeat && <p role="alert" className="w-full rounded-lg bg-due-soft px-3 py-2 text-sm font-semibold text-due">⚠ {t('purchaseCounter.repeat', { no: billNo.trim(), date: new Date(repeat.occurredAt).toLocaleDateString() })}</p>}
        {!supplierId && <p className="w-full text-sm text-muted">{t('purchaseCounter.pickSupplier')}</p>}
      </section>

      <PurchaseGrid shopId={shopId} supplierGstin={detail.data?.supplier.gstin} rows={rows} products={products} choosable={choosable} nameOf={nameOf} pickItem={pickItem}
        set={set} lineTotal={(r) => lineTotal(r, inclusive)} notes={() => null} medical={medical}
        onRemove={(i) => setRows((now) => withTail(now.length > 1 ? now.filter((_, x) => x !== i) : [emptyPurchaseRow()]))} />

      <section className="flex flex-wrap items-end gap-3 rounded-xl bg-white p-3 shadow-sm">
        <label className="flex flex-col gap-1 text-xs text-muted">{t('supplier2.extra')}
          <input value={extra} onChange={(e) => setExtra(e.target.value)} inputMode="decimal" className={`${box} w-32`} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">{t('buyCheck.printed')}
          <input value={printed} onChange={(e) => setPrinted(e.target.value)} inputMode="decimal" className={`${box} w-32 ${printedOff ? 'border-due' : ''}`} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">{t('purchaseCounter.paid')}
          <input value={paid} onChange={(e) => setPaid(e.target.value)} inputMode="decimal" className={`${box} w-32`} />
        </label>
        <div role="group" aria-label={t('suppliers.mode')} className="flex gap-1">
          {(['cash', 'upi', 'bank'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
              className={`h-10 rounded-lg px-3 text-sm font-semibold ${mode === m ? 'border-2 border-brand bg-brand-soft text-brand' : 'border border-line bg-white'}`}>{t(m)}</button>
          ))}
        </div>
        <div className="ml-auto flex flex-col items-end">
          <span className="text-xs text-muted">{t('purchaseCounter.total', { count: ready.length })}</span>
          <span className="text-2xl font-extrabold tabular-nums">{formatRupees(total)}</span>
        </div>
        <button type="button" onClick={clear} className="h-11 rounded-xl border border-line px-4 text-sm">{t('purchaseCounter.clear')}</button>
        <button type="button" onClick={() => void save()} disabled={busy} className="h-11 rounded-xl bg-brand px-5 text-base font-bold text-white disabled:opacity-40">
          {t('purchaseCounter.save')} <span className="text-xs opacity-70">F12</span>
        </button>
        {(printed !== '' && !printedOff && Number(printed) > 0) && <p className="w-full text-sm text-brand">{t('buyCheck.match')}</p>}
        {printedOff && <p className="w-full text-sm font-semibold text-due">{t('buyCheck.off', { diff: formatRupees(Math.round(Math.abs(Number(printed) - total) * 100) / 100) })}</p>}
        {priceChanges > 0 && <p className="w-full text-sm text-muted">{t('purchaseCounter.priceChanges', { count: priceChanges })}</p>}
        {message && <p role="status" className="w-full rounded-lg bg-brand-soft p-2 text-sm font-semibold text-brand-deep">{message}</p>}
        <p className="w-full text-xs text-muted">
          {t('purchaseCounter.keys')} ·{' '}
          <button type="button" onClick={() => navigate('/suppliers')} className="underline">{t('purchaseCounter.fullForm')}</button>
        </p>
      </section>
    </div>
  )
}
