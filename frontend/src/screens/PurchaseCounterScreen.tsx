import { emptyRef, isRefWay, refProblem, refText, type PayRef } from '../lib/payRef'
import { PaymentRefBox } from '../components/PaymentRefBox'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { NewSupplierForm } from '../components/NewSupplierForm'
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
interface Detail { supplier: { id: string; name: string; gstin?: string | null; due?: number }; entries: Entry[] }

/**
 * The purchase counter: a supplier's bill typed in as one grid, the way the sale counter takes a sale. The supplier is
 * picked in the bill header (name, phone or GSTIN); their bill number warns when it is already entered; each row can
 * set the item's new selling price as the stock comes in. F12 saves; with no network the bill waits in the outbox.
 */
export function PurchaseCounterScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { products } = useProducts(shopId)
  const settings = useShopSettings(shopId).data
  const medical = shopTypes(settings).includes('medical')
  const shopState = settings?.gstin && settings.gstin.length === 15 ? settings.gstin.slice(0, 2) : null
  const [adding, setAdding] = useState(false)
  const supplierId = useBillParty().supplierId
  const detail = useQuery({ queryKey: [shopId, 'suppliers', supplierId], queryFn: () => api<Detail>(`/v1/suppliers/${supplierId}`), enabled: !!supplierId })
  const [rows, setRows] = useState<PurchaseRow[]>([emptyPurchaseRow()])
  const [billNo, setBillNo] = useState('')
  const [billDate, setBillDate] = useState('')
  const [inclusive, setInclusive] = useState(false)
  const [extra, setExtra] = useState('')
  const [printed, setPrinted] = useState('')
  const [paid, setPaid] = useState('')
  const [mode, setMode] = useState<'cash' | 'upi' | 'bank' | 'cheque'>('cash')
  const [payRef, setPayRef] = useState<PayRef>(emptyRef)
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
  // What saving does, said before it is done: stock in, money out, what is owed after, GST kept for the return.
  const pieces = ready.reduce((n, r) => n + (Number(r.quantity) || 0) + (Number(r.free) || 0), 0)
  const inputGst = Math.round(ready.reduce((n, r) => { const tot = lineTotal(r, inclusive); const g = Number(r.gst) || 0; return n + (tot - tot / (1 + g / 100)) }, 0) * 100) / 100
  const owedBefore = detail.data?.supplier.due ?? 0
  const paidNow = Math.min(Number(paid) || 0, total)
  const owedAfter = Math.round((owedBefore + total - paidNow) * 100) / 100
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

  const clear = () => { setRows([emptyPurchaseRow()]); setBillNo(''); setBillDate(''); setExtra(''); setPrinted(''); setPaid(''); setPayRef(emptyRef()); setInclusive(false) }

  const save = async () => {
    if (busy) return
    setMessage('')
    if (!supplierId) { setMessage(t('purchaseCounter.pickSupplier')); document.getElementById('bill-party')?.focus(); return }
    if (ready.length === 0) { setMessage(t('purchaseCounter.noRows')); return }
    if (repeat && !(await confirmAsk(t('supplier2.repeatBill', { no: billNo.trim() })))) { billNoBox.current?.focus(); return }
    if (printedOff && !(await confirmAsk(t('buyCheck.confirm', { printed: formatRupees(Number(printed)), total: formatRupees(total) })))) return
    const refWrong = Number(paid) > 0 && isRefWay(mode) ? refProblem(mode, payRef) : null
    if (refWrong) { setMessage(t(`payRef.${refWrong}`)); return }
    const path = '/v1/suppliers/purchases'
    const body = {
      id: crypto.randomUUID(), supplierId, billNo: billNo.trim() || null, paidAmount: Number(paid) || 0, paymentMode: mode === 'cheque' ? 'bank' : mode, paymentReference: Number(paid) > 0 ? refText(mode, payRef) : null, billDate: billDate || null, extra: Number(extra) || 0,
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
  const steps = [
    { label: t('purchaseClear.s1'), done: !!supplierId },
    { label: t('purchaseClear.s2'), done: !!supplierId && billNo.trim() !== '' },
    { label: t('purchaseClear.s3'), done: ready.length > 0 },
    { label: t('purchaseClear.s4'), done: false },
  ]
  const nowAt = steps.findIndex((s) => !s.done)
  const head = (n: number, title: string, hint: string, right?: ReactNode) => (
    <div className="mb-3 flex items-start gap-3">
      <span aria-hidden className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${steps[n - 1].done ? 'bg-brand text-white' : 'bg-brand-soft text-brand-strong'}`}>{steps[n - 1].done ? '✓' : n}</span>
      <div className="min-w-0 flex-1"><h2 className="text-base font-bold">{title}</h2><p className="text-sm text-muted">{hint}</p></div>
      {right}
    </div>
  )
  return (
    <div className="flex flex-col gap-3 p-4">
      {/* Where the bill stands: 1 supplier → 2 their bill → 3 items → 4 check and pay. */}
      <ol aria-label={t('purchaseClear.progress')} className="flex flex-wrap gap-2">
        {steps.map((s, i) => (
          <li key={i} aria-current={i === nowAt ? 'step' : undefined}
            className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm ${i === nowAt ? 'border-brand font-semibold' : s.done ? 'border-line' : 'border-line text-muted'} bg-white`}>
            <span aria-hidden className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${s.done ? 'bg-brand text-white' : i === nowAt ? 'bg-brand-strong text-white' : 'bg-ground text-muted'}`}>{s.done ? '✓' : i + 1}</span>{s.label}
          </li>
        ))}
      </ol>

      <section aria-labelledby="pc-s1" className="rounded-xl bg-white p-3 shadow-sm">
        {head(1, t('purchaseClear.s1Title'), supplierId ? t('purchaseClear.s1Picked') : t('purchaseClear.s1Hint'),
          supplierId && detail.data ? (
            <div className="text-right text-sm"><span className="block text-xs text-muted">{t('purchaseClear.oldBalance')}</span>
              <b className={owedBefore > 0 ? 'text-due' : ''}>{owedBefore > 0 ? t('purchaseClear.youOwe', { amount: formatRupees(owedBefore) }) : t('purchaseClear.nothingOwed')}</b></div>
          ) : undefined)}
        <span id="pc-s1" className="sr-only">{t('purchaseClear.s1Title')}</span>
        {adding
          ? <NewSupplierForm shopId={shopId} shopState={shopState} onDone={() => setAdding(false)} />
          : (
            <div className="flex flex-wrap items-center gap-2">
              {detail.data && <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-deep">{detail.data.supplier.name}</span>}
              <button type="button" onClick={() => document.getElementById('bill-party')?.focus()} className="h-11 rounded-xl border border-line px-4 text-sm">{supplierId ? t('purchaseClear.change') : t('purchaseClear.find')}</button>
              <button type="button" onClick={() => setAdding(true)} className="h-11 rounded-xl border border-brand px-4 text-sm font-semibold text-brand-strong">{t('purchaseClear.newSupplier')}</button>
            </div>
          )}
      </section>

      <section className="rounded-xl bg-white p-3 shadow-sm">
        {head(2, t('purchaseClear.s2Title'), t('purchaseClear.s2Hint'))}
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted">{t('purchaseCounter.billNo')}
            <input ref={billNoBox} value={billNo} onChange={(e) => setBillNo(e.target.value)} maxLength={40} className={`${box} w-40 ${repeat ? 'border-due bg-due-soft' : ''}`} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">{t('supplier2.billDate')}
            <input type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} className={box} />
          </label>
          <label className="flex min-h-11 max-w-md cursor-pointer items-start gap-2 rounded-lg border border-line px-3 py-2 text-sm">
            <input type="checkbox" checked={inclusive} onChange={(e) => setInclusive(e.target.checked)} className="mt-1" />
            <span>{t('purchaseClear.inclusive')}<small className="block text-xs text-muted">{inclusive ? t('purchaseClear.inclusiveOn') : t('purchaseClear.inclusiveOff')}</small></span>
          </label>
          {repeat && <p role="alert" className="w-full rounded-lg bg-due-soft px-3 py-2 text-sm font-semibold text-due">⚠ {t('purchaseCounter.repeat', { no: billNo.trim(), date: new Date(repeat.occurredAt).toLocaleDateString() })}</p>}
        </div>
      </section>

      <section className="rounded-xl bg-white p-3 shadow-sm">
        {head(3, t('purchaseClear.s3Title'), supplierId ? t('purchaseClear.s3Hint') : t('purchaseClear.s3Locked'),
          ready.length > 0 ? <span className="text-sm text-muted">{t('purchaseCounter.total', { count: ready.length })}</span> : undefined)}
        {/* Items wait for the supplier: their GSTIN decides local or IGST, and their last rates fill the lines. */}
        <div className={supplierId ? '' : 'pointer-events-none opacity-40'} aria-disabled={!supplierId}>
          <PurchaseGrid shopId={shopId} supplierGstin={detail.data?.supplier.gstin} rows={rows} products={products} choosable={choosable} nameOf={nameOf} pickItem={pickItem}
            set={set} lineTotal={(r) => lineTotal(r, inclusive)} notes={() => null} medical={medical}
            onRemove={(i) => setRows((now) => withTail(now.length > 1 ? now.filter((_, x) => x !== i) : [emptyPurchaseRow()]))} />
        </div>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
          <span><b className="text-ink">{t('purchaseClear.costTerm')}</b> = {t('purchaseClear.costMeans')}</span>
          <span><b className="text-ink">{t('purchaseGrid.free')}</b> = {t('purchaseClear.freeMeans')}</span>
          <span><b className="text-ink">{t('purchaseGrid.margin')}</b> = {t('purchaseClear.marginMeans')}</span>
          <span><b className="text-ink">B / C</b> = {t('purchaseClear.bcMeans')}</span>
        </p>
      </section>

      <section className="rounded-xl bg-white p-3 shadow-sm">
        {head(4, t('purchaseClear.s4Title'), t('purchaseClear.s4Hint'))}
        <div className="flex flex-wrap items-start gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted">{t('supplier2.extra')}
            <input value={extra} onChange={(e) => setExtra(e.target.value)} inputMode="decimal" className={`${box} w-36`} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">{t('purchaseClear.printed')}
            <input value={printed} onChange={(e) => setPrinted(e.target.value)} inputMode="decimal" className={`${box} w-36 ${printedOff ? 'border-due' : ''}`} />
            <small>{t('purchaseClear.printedWhy')}</small>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">{t('purchaseCounter.paid')}
            <input value={paid} onChange={(e) => setPaid(e.target.value)} inputMode="decimal" className={`${box} w-36`} />
          </label>
          <div role="group" aria-label={t('suppliers.mode')} className="flex gap-1 self-end">
            {(['cash', 'upi', 'bank', 'cheque'] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setPayRef(emptyRef()) }}
                className={`h-10 rounded-lg px-3 text-sm font-semibold ${mode === m ? 'border-2 border-brand bg-brand-soft text-brand' : 'border border-line bg-white'}`}>{t(m)}</button>
            ))}
          </div>
          <div className="ml-auto flex flex-col items-end self-end">
            <span className="text-xs text-muted">{t('purchaseCounter.total', { count: ready.length })}</span>
            <span className="text-2xl font-extrabold tabular-nums">{formatRupees(total)}</span>
          </div>
        </div>
        {Number(paid) > 0 && isRefWay(mode) && <div className="mt-3 max-w-md"><PaymentRefBox way={mode} value={payRef} onChange={setPayRef} /></div>}
        {(printed !== '' && !printedOff && Number(printed) > 0) && <p className="mt-2 rounded-lg bg-brand-soft px-3 py-2 text-sm font-semibold text-brand-deep">{t('buyCheck.match')}</p>}
        {printedOff && <p className="mt-2 rounded-lg bg-due-soft px-3 py-2 text-sm font-semibold text-due">{t('buyCheck.off', { diff: formatRupees(Math.round(Math.abs(Number(printed) - total) * 100) / 100) })}</p>}

        {ready.length > 0 && supplierId && (
          <div className="mt-3 rounded-lg bg-ground p-3 text-sm">
            <p className="mb-1 font-semibold">{t('purchaseClear.whenSave')}</p>
            <ul className="list-disc space-y-0.5 pl-5">
              <li>{t('purchaseClear.stockIn', { count: pieces })}</li>
              <li>{paidNow > 0 ? t('purchaseClear.payToday', { amount: formatRupees(paidNow), mode: t(mode) }) : t('purchaseClear.payNothing')}</li>
              <li>{owedAfter > 0 ? t('purchaseClear.owedAfter', { name: detail.data?.supplier.name ?? '', amount: formatRupees(owedAfter) }) : t('purchaseClear.allPaid')}</li>
              {inputGst > 0 && <li>{t('purchaseClear.gstKept', { amount: formatRupees(inputGst) })}</li>}
              {priceChanges > 0 && <li>{t('purchaseCounter.priceChanges', { count: priceChanges })}</li>}
            </ul>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void save()} disabled={busy} className="h-12 rounded-xl bg-brand px-6 text-base font-bold text-white disabled:opacity-40">
            {t('purchaseCounter.save')} <span className="text-xs opacity-70">F12</span>
          </button>
          <button type="button" onClick={clear} className="h-12 rounded-xl border border-line px-4 text-sm">{t('purchaseCounter.clear')}</button>
          <span className="text-xs text-muted lg:ml-auto">
            {t('purchaseCounter.keys')} ·{' '}
            <button type="button" onClick={() => navigate('/suppliers')} className="underline">{t('purchaseCounter.fullForm')}</button>
          </span>
        </div>
        {message && <p role="status" className="mt-2 rounded-lg bg-brand-soft p-2 text-sm font-semibold text-brand-deep">{message}</p>}
      </section>
    </div>
  )
}
