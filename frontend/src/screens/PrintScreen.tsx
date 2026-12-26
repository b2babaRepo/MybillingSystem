import { readJustSaved } from '../lib/justSaved'
import type { DoneBill } from '../components/PrintPage'
import { useWide } from '../lib/useWide'
import { parseStripQty, typedQty } from '../lib/stripQty'
import { inPacks } from '../lib/packs'
import { NotFound } from '../components/NotFound'
import { JewelleryBreakdown } from '../components/JewelleryBreakdown'
import { btn } from '../lib/buttonStyles'
import { SendFromShop } from '../components/ShopWhatsApp'
import { ensureLanguage, localeOf, shownLocale } from '../i18n'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { AttachCustomer } from '../components/AttachCustomer'
import { Page } from '../components/PrintPage'
import type { ReceiptRow } from '../lib/escpos'
const BillSubsidy = lazy(() => import('./SubsidiesScreen').then((m) => ({ default: m.BillSubsidy })))
const BillDispatch = lazy(() => import('../components/BillDispatch').then((m) => ({ default: m.BillDispatch })))
const BillDueOn = lazy(() => import('./SubsidiesScreen').then((m) => ({ default: m.BillDueOn })))
const EwayBill = lazy(() => import('../components/EwayBill').then((m) => ({ default: m.EwayBill })))
import { stateLabel } from '../lib/states'
import { navigate } from '../router'
import { startExchange } from '../lib/exchange'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { PrescriptionPhoto } from './PharmacyAssistScreens'
import { I18nextProvider, useTranslation } from 'react-i18next'
import { api, ApiError, NetworkError } from '../lib/api'
import { chequesOnBill } from '../lib/cheques'
import { formatRupees, whatsAppLink } from '../lib/format'
import { rupeesInWords } from '../lib/inWords'
import { guarded } from '../lib/billPasscode'
import { gstSummary, gstUnsetAmount, storedSummary } from '../lib/gst'
import { enqueue, listOps } from '../lib/outbox'
import { cachedGet, useOutbox } from '../lib/data'
import { currentShift } from '../lib/shift'
import { getSession } from '../lib/session'
import { provisionalBill } from '../lib/provisionalBill'
import type { ProvisionalBill } from '../lib/provisionalBill'
import { billFormats, type BillFormat, type BillPart, type BillView, type Statement } from '../lib/types'
import { BillCommentLine, CompanyLines, LineDetails } from '../components/CompanyLines'
import { CompanyInvoice } from '../components/CompanyInvoice'
import { companyOf, useCompany } from '../lib/company'
import { detailLines } from '../lib/itemDetails'
import { DesignedInvoice } from '../components/DesignedInvoice'
import { TallyInvoice } from '../components/TallyInvoice'
import { karat, type JewelleryBill } from '../lib/jewellery'
import { ask, askSecret, confirmAsk, tell } from '../lib/ask'
import { monthOf, useGstFilings } from '../components/GstFiled'
import { shownError } from '../lib/notify'
import { reasonsFor, reasonText } from '../lib/returnReasons'
import { shopTypes, upiUri, useShopSettings } from '../lib/reports'
import { measure, sizeFits } from '../lib/format'
import { shortQty } from '../lib/loose'
import { packName, stripText } from '../lib/stripSale'
import { useProducts } from '../lib/products'
import type { Unit } from '../lib/types'


type Say = (key: string, options?: { count: number }) => string
/** "50 g" for 0.05 kg, as it was asked for at the counter; its rate then says what it is per ("₹240/kg"). */
/** Tablets in the strip, when the line is whole tablets of it (an old bill keeps its own figure if the strip changed since). */
const packOf = (l: { quantity: number; unitsPerPack?: number | null }) => { const n = l.unitsPerPack ?? 0; return n > 1 && l.quantity % 1 !== 0 && Math.abs(Math.round(Math.round(l.quantity * n) / n * 1000) / 1000 - l.quantity) < 1e-6 ? n : null }
const soldQty = (l: { quantity: number; unit: Unit; unitsPerPack?: number | null }, t: Say) => { const pack = packOf(l); if (pack) return stripText(l.quantity, pack, l.unit, t); const s = shortQty(l.quantity, l.unit); return `${s.n} ${t(`units.${s.unit}`, { count: s.n })}` }
const perOf = (l: { quantity: number; unit: Unit; unitsPerPack?: number | null }, t: Say) => (!packOf(l) && shortQty(l.quantity, l.unit).unit === l.unit ? '' : `/${t(`units.${packOf(l) ? packName(l.unit) : l.unit}`, { count: 1 })}`)
/** What the customer saved on a line. Under 50 paise is only the rate moved to make "₹15 worth" come to ₹15. */
const savedOn = (l: { listPrice?: number | null; unitPrice: number; quantity: number }) => { const off = l.listPrice != null && l.listPrice > l.unitPrice ? (l.listPrice - l.unitPrice) * l.quantity : 0; return off >= 0.5 ? off : 0 }

/**
 * Print-ready pages: the month-end khata statement and the cash memo. White, black text, no app chrome, so the
 * phone's "Print → Save as PDF" makes a clean PDF with Hindi rendered by the browser; a WhatsApp button sends a
 * short summary for customers without a printer.
 */
export function PrintScreen({ shopId, shopName, kind, id, month }: { shopId: string; shopName: string; kind: 'statement' | 'bill' | 'supplier' | 'slip'; id: string; month?: string }) {
  if (kind === 'slip') return <SlipPrint shopName={shopName} noteId={id} />
  if (kind === 'supplier') return <SupplierStatementPrint shopName={shopName} supplierId={id} />
  return kind === 'statement' ? <StatementPrint shopName={shopName} customerId={id} month={month!} /> : <BillPrint shopId={shopId} shopName={shopName} billId={id} />
}


function useServer<T>(key: unknown[], path: string) {
  return useQuery({ queryKey: key, queryFn: () => api<T>(path), retry: false })
}

function Problem({ error }: { error: Error }) {
  const { t } = useTranslation()
  return <p className="p-6 text-due">{error instanceof ApiError && error.status === 404 ? t('print.notSynced') : error.message}</p>
}

interface LedgerRow { key: string; date: string; details: string; debit: number; credit: number; balance: number | null; struck?: boolean }

/**
 * A party's account as owners and their CAs read it: money each way in its own column (Dr, Cr), never a minus sign,
 * a balance that says which way it stands, a totals row, and one closing line in words: who owes whom.
 * On a receipt roll each line takes two rows: the date and details, then the three amounts.
 */
function Ledger({ rows, debitLabel, creditLabel, balanceSide, closing }: {
  rows: LedgerRow[]; debitLabel: string; creditLabel: string; balanceSide: (balance: number) => string; closing: string
}) {
  const { t } = useTranslation()
  const money = (n: number) => (n ? formatRupees(n) : '')
  const totalDebit = rows.reduce((sum, r) => sum + r.debit, 0)
  const totalCredit = rows.reduce((sum, r) => sum + r.credit, 0)
  return (
    <>
      <table className="ledger w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b border-black text-left">
            <th className="py-1.5 pr-2">{t('ledger.date')}</th><th className="pr-2">{t('ledger.details')}</th>
            <th className="text-right">{debitLabel}</th><th className="pl-2 text-right">{creditLabel}</th><th className="pl-3 text-right">{t('ledger.balance')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`border-b border-gray-300 ${r.struck ? 'line-through' : ''}`}>
              <td className="py-1.5 pr-2 whitespace-nowrap">{r.date}</td>
              <td className="pr-2">{r.details}</td>
              <td className="text-right whitespace-nowrap">{money(r.debit)}</td>
              <td className="pl-2 text-right whitespace-nowrap">{money(r.credit)}</td>
              <td className="pl-3 text-right whitespace-nowrap">{r.balance == null ? '' : r.balance === 0 ? formatRupees(0) : `${formatRupees(Math.abs(r.balance))} ${balanceSide(r.balance)}`}</td>
            </tr>
          ))}
          <tr className="border-b border-black font-bold">
            <td className="py-1.5" /><td>{t('ledger.total')}</td>
            <td className="text-right whitespace-nowrap">{formatRupees(totalDebit)}</td><td className="pl-2 text-right whitespace-nowrap">{formatRupees(totalCredit)}</td><td />
          </tr>
        </tbody>
      </table>
      <p className="mt-4 border-t-2 border-black pt-2 text-xl font-extrabold">{closing}</p>
    </>
  )
}

/** Dr and Cr after a balance, the way the books write it. */
const side = (t: (key: string) => string, dr: boolean) => t(dr ? 'ledger.dr' : 'ledger.cr')

/** Everything between the shop and a supplier, oldest first: bills on the Cr side, payments on the Dr side. */
function SupplierStatementPrint({ shopName, supplierId }: { shopName: string; supplierId: string }) {
  const { t } = useTranslation()
  const { company, logo } = useCompany()
  const query = useServer<{
    supplier: { name: string; phone: string | null; due: number; gstin?: string | null }
    entries: { id: string; amount: number; note: string | null; occurredAt: string; kind: string; mode: string | null; reference: string | null; balance: number; cancelled: boolean }[]
  }>(['print', 'supplier', supplierId], `/v1/suppliers/${supplierId}`)
  if (query.isError) return <Problem error={query.error} />
  const s = query.data
  if (!s) return <p className="p-6">…</p>
  const name = s.supplier.name
  const due = s.supplier.due
  const rows: LedgerRow[] = [...s.entries].reverse().map((e) => {
    const kind = t(`supplier2.kind.${e.kind}`)
    // "Bill cancelled" is already in the line's kind; the note only repeats it.
    // Older credit notes stored "Credit note" in their note too.
    const text = e.note?.replace(/^Credit note\s*/, '')
    const note = text && e.kind !== 'bill_cancelled' && text !== kind ? ` ${text}` : ''
    return {
      key: e.id, date: new Date(e.occurredAt).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short', year: '2-digit' }),
      details: `${kind}${note}${e.mode ? ` · ${t(e.mode)}` : ''}${e.reference ? ` ${e.reference}` : ''}`,
      debit: e.amount < 0 ? -e.amount : 0, credit: e.amount > 0 ? e.amount : 0, balance: e.balance, struck: e.cancelled,
    }
  })
  const closing = due > 0 ? t('ledger.weMustPay', { name, amount: formatRupees(due) }) : due < 0 ? t('ledger.theyMustPay', { name, amount: formatRupees(-due) }) : t('ledger.settled')
  return (
    <Page title={shopName} subtitle={`${t('supplier2.statementTitle')} · ${name}${s.supplier.gstin ? ` · ${s.supplier.gstin}` : ''}`} phone={s.supplier.phone} logo={logo} details={<CompanyLines company={company} t={t} />}
      shareText={t('supplier2.share', { shop: shopName, name, amount: formatRupees(due) })}>
      {/* Owed to the supplier is a credit balance (Cr); owed by them, a debit (Dr). */}
      <Ledger rows={rows} debitLabel={t('ledger.paid')} creditLabel={t('ledger.bill')} balanceSide={(b) => side(t, b < 0)} closing={closing} />
    </Page>
  )
}

function StatementPrint({ shopName, customerId, month }: { shopName: string; customerId: string; month: string }) {
  const { t } = useTranslation()
  const { company, logo } = useCompany()
  const query = useServer<Statement>(['print', 'statement', customerId, month], `/v1/customers/${customerId}/statement?month=${month}`)
  if (query.isError) return <Problem error={query.error} />
  const s = query.data
  if (!s) return <p className="p-6">…</p>
  const monthLabel = new Date(`${month}-01T00:00:00Z`).toLocaleDateString(shownLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const share = t('print.statementShare', { shop: shopName, month: monthLabel, opening: s.openingBalance, closing: s.closingBalance })
  const name = s.customer.name
  const rows: LedgerRow[] = [
    { key: 'opening', date: '', details: t('print.openingBalance'), debit: 0, credit: 0, balance: s.openingBalance },
    ...s.entries.map((e) => ({
      key: e.id, date: new Date(e.occurredAt).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' }),
      details: `${e.kind === 'reversal' ? t('reversal') : e.kind === 'opening' ? t('partyImport.openingShort') : e.amount > 0 ? t('creditShort') : t('paymentShort')}${e.paymentMode ? ` (${t(e.paymentMode)}${e.upiRef ? ` · UTR ${e.upiRef}` : ''}${e.chequeNo ? ` #${e.chequeNo}` : ''}${e.chequeStatus && e.kind !== 'reversal' ? ` · ${t(`cheques.status.${e.chequeStatus}`)}` : ''})` : ''}${e.note ? ` · ${e.note}` : ''}`,
      debit: e.amount > 0 ? e.amount : 0, credit: e.amount < 0 ? -e.amount : 0, balance: e.runningBalance, struck: e.isReversed,
    })),
  ]
  const closing = s.closingBalance > 0 ? t('ledger.owesYou', { name, amount: formatRupees(s.closingBalance) })
    : s.closingBalance < 0 ? t('ledger.advance', { name, amount: formatRupees(-s.closingBalance) }) : t('ledger.settled')
  return (
    <Page title={shopName} subtitle={`${t('print.monthStatement')} · ${monthLabel} · ${name}${s.customer.phone ? ` · ${s.customer.phone}` : ''}`} shareText={share} phone={s.customer.phone} logo={logo} details={<CompanyLines company={company} t={t} />}>
      {/* The customer owes: a debit balance (Dr). Paid ahead: an advance, a credit (Cr). */}
      <Ledger rows={rows} debitLabel={t('ledger.udhaar')} creditLabel={t('ledger.jama')} balanceSide={(b) => side(t, b > 0)} closing={closing} />
    </Page>
  )
}

/** Goods taken back on this bill: earlier credit notes, and a form to make one. Owner only (the server checks). */
function CreditNotesPanel({ billId, customerId, lines }: { billId: string; customerId: string | null; lines: BillView['bill']['lines'] }) {
  const { t } = useTranslation()
  const shopId = getSession()?.shopId ?? ''
  type Note = { id: string; noteNo: string; reason: string; total: number; occurredAt: string; lines: { billLineNo: number; quantity: number; freeQuantity?: number; amount?: number }[] }
  const saved = useQuery({ queryKey: ['credit-notes', billId], queryFn: () => cachedGet<Note[]>(shopId, `credit-notes:${billId}`, `/v1/bills/${billId}/credit-notes`), retry: false })
  // Whether a return needs the bill passcode, known with no internet too (from the copy kept last time).
  const passcode = useQuery({ queryKey: ['bill-passcode', shopId], queryFn: () => cachedGet<{ set: boolean }>(shopId, 'bill-passcode', '/v1/shop/bill-passcode'), retry: false })
  // Returns made offline and still waiting to reach the server count as taken back already.
  const { ops } = useOutbox(shopId)
  const path = `/v1/bills/${billId}/credit-notes`
  const waiting: Note[] = ops.filter((o) => o.kind === 'creditNote' && o.path === path).map((o) => {
    const body = o.body as { id: string; reason: string; occurredAt: string; lines: { lineNo: number; quantity: number }[] }
    return { id: body.id, noteNo: o.status === 'failed' ? t('creditNote.failed', { error: o.error ?? '' }) : t('creditNote.waiting'), reason: body.reason, total: lineTotal(body.lines), occurredAt: body.occurredAt, lines: body.lines.map((l) => ({ billLineNo: l.lineNo, quantity: l.quantity })) }
  })
  const notes = { ...saved, data: saved.data ? [...saved.data, ...waiting.filter((w) => !saved.data!.some((n) => n.id === w.id))] : saved.data }
  /** Near enough for a return still waiting (the server works out the tax): each line's amount for the quantity back. */
  function lineTotal(back: { lineNo: number; quantity: number }[]) {
    return Math.round(back.reduce((sum, b) => { const l = lines[b.lineNo - 1]; return sum + (l && l.quantity > 0 ? (l.amount / l.quantity) * b.quantity : 0) }, 0) * 100) / 100
  }
  // Come from "Return against a bill": the return form is open and in view.
  const [open, setOpen] = useState(() => sessionStorage.getItem('openReturn') === billId)
  useEffect(() => {
    if (sessionStorage.getItem('openReturn') !== billId) return
    sessionStorage.removeItem('openReturn')
    setTimeout(() => document.getElementById('bill-actions')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300)
  }, [billId])
  const [qty, setQty] = useState<Record<number, string>>({})
  // Free units (10 + 1) coming back: on the shelf again, no money.
  const [free, setFree] = useState<Record<number, string>>({})
  const [reason, setReason] = useState('')
  // Units sold by serial: which ones are coming back, when it isn't all of them.
  const [serials, setSerials] = useState('')
  const [restock, setRestock] = useState(true)
  // Why it came back, from the list: expired or damaged goods never go back on the shelf.
  const [kind, setKind] = useState('')
  const shop = useShopSettings(shopId).data
  const queryClient = useQueryClient()
  const offShelf = kind === 'expired' || kind === 'damaged'
  // Exchange: the goods' value stays as credit for a new bill instead of going back as money.
  const [exchange, setExchange] = useState(false)
  // A price cut: money off a line after the sale (rate difference, late discount), no goods back.
  const [priceCut, setPriceCut] = useState(false)
  const [cut, setCut] = useState<Record<number, string>>({})
  const [refundMode, setRefundMode] = useState<'cash' | 'upi' | 'card' | 'bank'>('cash')
  const [message, setMessage] = useState('')
  const [taken, setTaken] = useState<{ noteId: string; noteNo: string; total: number; customerId: string | null } | null>(null)
  if (notes.isError) return null
  const back = (lineNo: number) => (notes.data ?? []).flatMap((n) => n.lines).filter((l) => l.billLineNo === lineNo).reduce((s, l) => s + l.quantity, 0)
  const backFree = (lineNo: number) => (notes.data ?? []).flatMap((n) => n.lines).filter((l) => l.billLineNo === lineNo).reduce((s, l) => s + (l.freeQuantity ?? 0), 0)
  const freeLeft = (i: number) => (lines[i].freeQuantity ?? 0) - backFree(i + 1)
  const moneyLeft = (i: number) => Math.round((lines[i].amount - (notes.data ?? []).flatMap((n) => n.lines).filter((l) => l.billLineNo === i + 1).reduce((s, l) => s + (l.amount ?? 0), 0)) * 100) / 100

  async function saveCut() {
    setMessage('')
    try {
      const body = {
        id: crypto.randomUUID(), reason: reason.trim(), restock: false, refundMode: !customerId ? refundMode : undefined, occurredAt: new Date().toISOString(), shiftId: currentShift(shopId)?.id ?? null,
        lines: Object.entries(cut).map(([lineNo, v]) => ({ lineNo: Number(lineNo), quantity: 0, amount: Number(v) || 0 })).filter((l) => l.amount > 0),
      }
      await guarded(() => api(path, 'POST', body))
      setCut({}); setReason(''); setPriceCut(false); setOpen(false)
      void saved.refetch()
    } catch (e) {
      setMessage(e instanceof NetworkError ? t('priceCut.online') : shownError(e))
    }
  }

  async function save() {
    setMessage('')
    try {
      const body = {
        id: crypto.randomUUID(), reason: reason.trim(), reasonKind: kind || null, restock: restock && !offShelf, exchange, refundMode: !customerId && !exchange ? refundMode : undefined, serials: serials.split(/[\s,]+/).filter(Boolean),
        lines: [...new Set([...Object.keys(qty), ...Object.keys(free)].map(Number))].map((lineNo) => ({ lineNo, quantity: parseStripQty(qty[lineNo] ?? '', lines[lineNo - 1]?.unitsPerPack) ?? 0, freeQuantity: Number(free[lineNo]) || 0 })).filter((l) => l.quantity > 0 || l.freeQuantity > 0),
        // When it happened (a return made offline reaches the server later) and whose drawer a cash refund came from.
        occurredAt: new Date().toISOString(), shiftId: currentShift(shopId)?.id ?? null,
      }
      let note: { id: string; noteNo: string; total: number }
      try {
        note = await guarded(() => api<{ id: string; noteNo: string; total: number }>(path, 'POST', body))
      } catch (e) {
        if (!(e instanceof NetworkError)) throw e
        // No internet: an exchange needs its slip number from the server; a plain return waits on this device.
        if (exchange) { setMessage(t('creditNote.exchangeOnline')); return }
        const code = passcode.data?.set === false ? '' : (await askSecret(t('passcode.billAsk')))?.trim()
        if (code === undefined || (passcode.data?.set !== false && !code)) return
        await enqueue({ id: body.id, shopId, kind: 'creditNote', path, body, passcode: code || undefined, label: t('creditNote.queuedLabel', { amount: formatRupees(lineTotal(body.lines)) }) })
        setQty({}); setFree({}); setReason(''); setSerials(''); setOpen(false)
        setMessage(t('creditNote.queued'))
        return
      }
      setQty({}); setFree({}); setReason(''); setSerials(''); setOpen(false)
      void saved.refetch()
      // Goods back on the shelf: the bill screen shows the new stock.
      void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      // Exchange: bill the new goods here, or print a slip the customer takes to another counter.
      if (exchange) setTaken({ noteId: note.id, noteNo: note.noteNo, total: note.total, customerId })
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  return (
    <section id="bill-actions" className="mt-6 flex scroll-mt-4 flex-col gap-2 print:hidden">
      {notes.data?.map((n) => (
        <p key={n.id} className="flex justify-between text-sm"><span>{n.noteNo} · {new Date(n.occurredAt).toLocaleDateString(shownLocale())} · {reasonText(t, n.reason)}</span><span>−{formatRupees(n.total)}</span></p>
      ))}
      {taken && (
        <div className="flex flex-col gap-2 rounded-xl bg-brand-soft p-3">
          <p className="text-sm"><b>{t('slip.taken', { note: taken.noteNo, amount: formatRupees(taken.total) })}</b></p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => { startExchange(taken); navigate('/bill') }} className={`min-h-11 px-2 py-2 leading-tight rounded-xl ${btn.solid}`}>{t('slip.billHere')}</button>
            <button onClick={() => navigate(`/print/slip/${taken.noteId}`)} className="min-h-11 rounded-xl border border-line bg-white px-2 py-2 font-semibold leading-tight">🎟 {t('slip.print')}</button>
          </div>
          <p className="text-xs text-muted">{t('slip.otherCounter')}</p>
        </div>
      )}
      {!open && message && <p role="status" className="rounded-xl bg-warn-soft p-2 text-sm text-warn-ink">{message}</p>}
      {lines.every((l, i) => l.quantity - back(i + 1) <= 0 && freeLeft(i) <= 0) ? (
        <p className="text-sm text-muted">{t('creditNote.allBack')}</p>
      ) : !open ? (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => { setExchange(true); setReason(t('exchange.reason')); setOpen(true) }} className={`min-h-11 px-2 py-2 leading-tight rounded-xl ${btn.solid}`}>{t('exchange.start')}</button>
          <button onClick={() => { setExchange(false); setOpen(true) }} className="min-h-11 rounded-xl border border-line px-2 py-2 font-semibold leading-tight transition hover:bg-[#f6faf9]">{t('creditNote.start')}</button>
          <button onClick={() => { setExchange(false); setPriceCut(true); setOpen(true) }} className="col-span-2 min-h-11 rounded-xl border border-line px-2 py-2 text-sm font-semibold leading-tight transition hover:bg-[#f6faf9]">{t('priceCut.start')}</button>
        </div>
      ) : priceCut ? (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
          <p className="text-sm text-muted">{t('priceCut.hint')}</p>
          {lines.map((l, i) => moneyLeft(i) > 0 ? (
            <label key={i} className="flex items-center justify-between gap-2 text-sm"><span>{l.name} ({t('priceCut.upTo', { amount: formatRupees(moneyLeft(i)) })})</span>
              <input aria-label={`${t('priceCut.amount')}: ${l.name}`} inputMode="decimal" value={cut[i + 1] ?? ''} onChange={(e) => setCut({ ...cut, [i + 1]: e.target.value })} className="h-11 w-28 rounded-lg border border-line px-2" /></label>
          ) : null)}
          <input aria-label={t('creditNote.reason')} placeholder={t('priceCut.reason')} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} className="h-11 rounded-lg border border-line px-3" />
          {!customerId && (
            <label className="flex items-center justify-between gap-2 text-sm">{t('creditNote.refundBy')}
              <select value={refundMode} onChange={(e) => setRefundMode(e.target.value as typeof refundMode)} className="h-11 rounded-lg border border-line bg-white px-2">
                {(['cash', 'upi', 'card', 'bank'] as const).map((m) => <option key={m} value={m}>{t(m)}</option>)}
              </select>
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => { setPriceCut(false); setOpen(false); setCut({}) }} className="h-11 rounded-xl border border-line font-semibold">{t('cancel')}</button>
            <button disabled={reason.trim().length < 3 || !Object.entries(cut).some(([n, v]) => Number(v) > 0 && Number(v) <= moneyLeft(Number(n) - 1))} onClick={() => void saveCut()} className="h-11 rounded-xl bg-brand font-semibold text-white disabled:opacity-40">{t('priceCut.save')}</button>
          </div>
          {message && <p className="text-sm text-due">{message}</p>}
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
          {lines.map((l, i) => {
            const left = l.quantity - back(i + 1)
            const leftFree = freeLeft(i)
            return left > 0 || leftFree > 0 ? (
              <div key={i} className="flex flex-col gap-1">
                {left > 0 && <label className="flex items-center justify-between gap-2 text-sm"><span>{l.name} ({t('creditNote.upTo', { qty: typedQty(Math.round(left * 1000) / 1000, l.unitsPerPack) })})</span>
                  <input aria-label={`${t('quantity')}: ${l.name}`} inputMode={l.unitsPerPack ? 'tel' : 'decimal'} placeholder={l.unitsPerPack ? '0+4' : undefined} value={qty[i + 1] ?? ''} onChange={(e) => setQty({ ...qty, [i + 1]: e.target.value })} className="h-11 w-24 rounded-lg border border-line px-2" /></label>}
                {leftFree > 0 && <label className="flex items-center justify-between gap-2 text-sm"><span>{left > 0 ? '' : `${l.name} `}{t('freeQty.label')} ({t('creditNote.upTo', { qty: leftFree })})</span>
                  <input aria-label={`${t('freeQty.label')}: ${l.name}`} inputMode="decimal" value={free[i + 1] ?? ''} onChange={(e) => setFree({ ...free, [i + 1]: e.target.value })} className="h-11 w-24 rounded-lg border border-line px-2" /></label>}
              </div>
            ) : null
          })}
          {lines.some((l) => l.batch?.includes('S/N')) && <input aria-label={t('creditNote.serials')} placeholder={t('creditNote.serials')} value={serials} onChange={(e) => setSerials(e.target.value)} className="h-11 rounded-lg border border-line px-3" />}
          <select aria-label={t('returnReason.pick')} value={kind} onChange={(e) => setKind(e.target.value)} className="h-11 rounded-lg border border-line bg-white px-2">
            <option value="">{t('returnReason.pick')}</option>
            {reasonsFor(shopTypes(shop)).map((r) => <option key={r} value={r}>{t(`returnReason.${r}`)}</option>)}
          </select>
          <input aria-label={t('creditNote.reason')} placeholder={t('creditNote.reason')} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} className="h-11 rounded-lg border border-line px-3" />
          {!customerId && !exchange && (
            <label className="flex items-center justify-between gap-2 text-sm">{t('creditNote.refundBy')}
              <select value={refundMode} onChange={(e) => setRefundMode(e.target.value as typeof refundMode)} className="h-11 rounded-lg border border-line bg-white px-2">
                {(['cash', 'upi', 'card', 'bank'] as const).map((m) => <option key={m} value={m}>{t(m)}</option>)}
              </select>
            </label>
          )}
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={restock && !offShelf} disabled={offShelf} onChange={(e) => setRestock(e.target.checked)} className="h-5 w-5" />{offShelf ? t('returnReason.keptApart') : t('creditNote.restock')}</label>
          <button disabled={(reason.trim().length < 3 && !kind) || !(Object.entries(qty).some(([n, q]) => (parseStripQty(q, lines[Number(n) - 1]?.unitsPerPack) ?? 0) > 0) || Object.values(free).some((q) => Number(q) > 0))} onClick={() => void save()} className="h-11 rounded-xl bg-brand font-semibold text-white disabled:opacity-40">{exchange ? t('exchange.next') : t('creditNote.save')}</button>
          {message && <p className="text-sm text-due">{message}</p>}
        </div>
      )}
    </section>
  )
}

/** A bill still on this device: the customer gets a receipt now, without a bill number or tax, which only the server gives. */
function ProvisionalPrint({ billId, shopName, bill, done }: { billId: string; shopName: string; bill: ProvisionalBill; done: DoneBill | null }) {
  const { t } = useTranslation()
  const { company, logo } = useCompany()
  const when = new Date(bill.occurredAt).toLocaleString(shownLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  return (
    <Page done={done} waBill={billId} title={shopName} subtitle={`${t('print.provisional')} · ${when}${bill.customerName ? ` · ${bill.customerName}` : ''}`} shareText={t('print.billShare', { shop: shopName, total: bill.total, paid: bill.paidAmount, khata: bill.onKhata })} phone={null} logo={logo} details={<CompanyLines company={company} t={t} />}>
      <p className="mb-3 border-2 border-black p-2 text-center text-sm font-bold">{t('print.provisionalNote')}</p>
      <table className="bill-lines w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b border-black text-left">
            <th className="py-1.5">{t('print.item')}</th><th className="text-right">{t('print.qty')}</th><th className="pl-3 text-right">{t('print.rate')}</th><th className="pl-3 text-right">{t('print.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {bill.lines.map((l, i) => (
            <tr key={i} className="border-b border-gray-300 [&>td+td+td]:pl-3">
              <td className="py-1.5 pr-2">{l.name}<LineDetails text={l.description} t={t} /></td>
              <td className="text-right whitespace-nowrap">{soldQty(l, t)}{l.freeQuantity ? ` ${t('freeQty.shown', { n: l.freeQuantity })}` : ''}{l.bags ? <span className="block text-xs text-gray-600">{inPacks(l.bags, l.unit, t)} @ {formatRupees(Math.round((l.amount / l.bags) * 100) / 100)}</span> : null}{l.size && sizeFits(l.unit, l.quantity, l.size) ? <span className="block text-xs text-gray-600">{t('ply.printed', { pieces: l.size.pieces, size: measure(l.unit, l.size)?.label })}</span> : null}</td>
              <td className="text-right whitespace-nowrap">{formatRupees(l.unitPrice)}{perOf(l, t)}</td>
              <td className="text-right whitespace-nowrap">{formatRupees(l.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 flex flex-col gap-1 border-t-2 border-black pt-2 text-lg">
        <p className="flex justify-between text-xl font-extrabold"><span>{t('print.total')}</span><span>{formatRupees(bill.total)}</span></p>
        {(bill.payments?.length ?? 0) > 0 ? bill.payments!.map((p) => <p key={p.mode} className="flex justify-between"><span>{t('print.paid')} ({t(p.mode)}{'reference' in p && p.reference ? ` · ${p.mode === 'upi' ? 'UTR ' : ''}${p.reference}` : ''})</span><span>{formatRupees(p.amount)}</span></p>) : <p className="flex justify-between"><span>{t('print.paid')} ({t(bill.paymentMode)})</span><span>{formatRupees(bill.paidAmount)}</span></p>}
        {bill.onKhata > 0 && <p className="flex justify-between font-semibold"><span>{t('print.onKhata')}</span><span>{formatRupees(bill.onKhata)}</span></p>}
      </div>
      <BillCommentLine bill={bill} t={t} className="mt-4 text-sm" />
      <p data-part="thanks" className="mt-6 text-center">{t('print.thanks')}</p>
    </Page>
  )
}

/**
 * A bill just saved: this page opens while it is still being sent, so the server may not have it yet. Asks again once
 * it has left this device, and says to wait (5 seconds at most) meanwhile: otherwise the slip that says "not a tax
 * invoice" would show, and print by itself, for a bill the server has a moment later. False with no internet.
 */
function useOnItsWay(shopId: string, billId: string, query: { isError: boolean; isFetching: boolean; error: Error | null; refetch: () => Promise<unknown> }) {
  const { ops, state } = useOutbox(shopId)
  const op = ops.find((o) => o.kind === 'bill' && o.id === billId)
  const missing = query.isError && query.error instanceof ApiError && query.error.status === 404
  const waitingHere = !!op
  const [askedAgain, setAskedAgain] = useState(false)
  const [patient, setPatient] = useState(true)
  useEffect(() => { const timer = setTimeout(() => setPatient(false), 5000); return () => clearTimeout(timer) }, [billId])
  const { refetch } = query
  useEffect(() => {
    if (!missing) return
    if (waitingHere) setAskedAgain(false)
    else if (!askedAgain) void refetch().finally(() => setAskedAgain(true))
  }, [missing, waitingHere, askedAgain, refetch])
  return missing && patient && (op ? op.status === 'pending' && state !== 'offline' : query.isFetching || !askedAgain)
}

/** A bill just saved on a phone: how it was paid, in one line, and the way back to the next bill. */
function useDoneBill(billId: string) {
  const { t } = useTranslation()
  const wide = useWide()
  const [kept, setKept] = useState(() => readJustSaved(billId))
  return (bill: { total: number; paidAmount: number; onKhata: number; paymentMode?: string | null; payments?: { mode: string }[] | null; oldMetalValue?: number | null }): DoneBill | null => {
    if (!kept || wide) return null
    const ways = (bill.payments?.length ? bill.payments.map((p) => t(p.mode)) : bill.paymentMode ? [t(bill.paymentMode)] : []).join(' + ')
    // Old gold or silver pays part of a jeweller's bill: said apart from the money.
    const old = bill.oldMetalValue ?? 0
    const money = Math.round((bill.paidAmount - Math.min(old, bill.paidAmount)) * 100) / 100
    const paid = bill.onKhata > 0 || old > 0 ? [money > 0 ? `${formatRupees(money)} ${ways}` : '', old > 0 ? `${t('jwl.oldMetalTaken')} ${formatRupees(old)}` : '', bill.onKhata > 0 ? t('phoneBill.onKhata', { amount: formatRupees(bill.onKhata) }) : ''].filter(Boolean).join(', ') : t('phoneBill.paidBy', { ways })
    return {
      title: t('phoneBill.saved', { amount: formatRupees(bill.total) }), line: [paid, kept.change > 0 ? t('phoneBill.giveBack', { amount: formatRupees(kept.change) }) : ''].filter(Boolean).join(' · '),
      onNew: () => navigate(kept.back), onMore: () => { setKept(null); window.scrollTo(0, 0) },
    }
  }
}

function BillPrint({ shopId, shopName, billId }: { shopId: string; shopName: string; billId: string }) {
  const { t } = useTranslation()
  const doneOf = useDoneBill(billId)
  // Kept on the device once seen, so goods can be taken back on it with no internet.
  const query = useQuery({ queryKey: ['print', 'bill', billId], queryFn: () => cachedGet<BillView>(shopId, `bill:${billId}`, `/v1/bills/${billId}`), retry: false })
  const onItsWay = useOnItsWay(shopId, billId, query)
  const refused = useOutbox(shopId).ops.find((o) => o.kind === 'bill' && o.id === billId && o.status === 'failed')
  const { products } = useProducts(shopId)
  const filings = useGstFilings()
  const [attached, setAttached] = useState(false)
  // The server doesn't have it (not sent yet, or no connection): it may still be waiting on this device.
  const waiting = useQuery({
    queryKey: ['print', 'waiting', billId],
    queryFn: async () => provisionalBill((await listOps(shopId)).find((op) => op.kind === 'bill' && op.id === billId)),
    enabled: query.isError,
    gcTime: 0,
  })
  // A link to send with the bill. Only for a bill the server has: an unsynced one has none yet.
  const link = useQuery({ queryKey: ['bill-link', billId], queryFn: () => api<{ shopSlug: string; billId: string; token: string }>(`/v1/bills/${billId}/link`, 'POST'), enabled: !!query.data, staleTime: Infinity, retry: false })
  if (query.isError) {
    // Refused, so it isn't a sale: no slip to hand over, only why and what to do.
    if (refused) return (
      <div role="alert" className="mx-auto flex max-w-md flex-col gap-3 p-6">
        <h2 className="text-xl font-bold text-due">{t('print.refused')}</h2>
        <p>{refused.error}</p>
        <p className="text-sm text-muted">{t('print.refusedHint')}</p>
        <button onClick={() => navigate('/counter')} className={`h-12 rounded-xl ${btn.solid}`}>{t('print.makeAgain')}</button>
        <button onClick={() => navigate('/sync')} className={`h-12 rounded-xl ${btn.outline}`}>{t('print.seeUnsent')}</button>
      </div>
    )
    if (waiting.isPending || onItsWay) return <p className="p-6">…</p>
    if (waiting.data) return <ProvisionalPrint billId={billId} done={doneOf(waiting.data)} shopName={shopName} bill={{ ...waiting.data, lines: waiting.data.lines.map((l) => ({ ...l, unitsPerPack: products.find((p) => p.id === l.productId)?.unitsPerPack })) }} />
    return query.error instanceof ApiError && query.error.status === 404 ? <NotFound text={t('hwp2.billMissing')} back="/find-bill" /> : <Problem error={query.error} />
  }
  const view = query.data
  if (!view) return <p className="p-6">…</p>
  const done = view.bill.cancelledAt ? null : doneOf(view.bill)
  const paper = <BillDocument done={done} shopName={shopName} bill={view.bill} customerName={view.customer?.name ?? null} phone={view.customer?.phone ?? null} link={linkOf(link.data)} waReady={link.isFetched} onCancel={() => void cancel()} />
  const cash = (view.bill.payments?.length ?? 0) > 0 ? view.bill.payments!.filter((p) => p.mode === 'cash').reduce((a, p) => a + p.amount, 0) : view.bill.paymentMode === 'cash' ? view.bill.paidAmount : 0
  async function cancel() {
    // GSTR-1 for this bill's month is filed: cancelling it now needs an amendment in a later return.
    const filed = monthOf(view!.bill.occurredAt)
    if (filings.some((f) => f.month === filed) && !(await confirmAsk(t('gstFiled.cancelWarn', { month: filed })))) return
    const reason = (await ask(t('print.cancelReason')))?.trim()
    if (!reason) return
    try {
      await guarded(() => api(`/v1/bills/${billId}/cancel`, 'POST', { reason }))
      await query.refetch()
    } catch (err) {
      void tell(err instanceof Error ? err.message : t('error'))
    }
  }
  if (done) return paper
  const url = linkOf(link.data)
  return (
    <>
      {/* A customer back with an item: the actions are under the bill, so take them straight there. */}
      {!view.bill.cancelledAt && (
        <div className="mx-auto max-w-2xl px-4 pt-3 print:hidden">
          <button onClick={() => document.getElementById('bill-actions')?.scrollIntoView({ behavior: 'smooth' })}
            className="flex min-h-11 w-full items-center justify-between rounded-xl bg-warn-soft px-4 text-left text-sm font-semibold text-warn-ink">
            <span>↩ {t('findBill.actions')}</span><span aria-hidden>↓</span>
          </button>
        </div>
      )}
      {paper}
      {/* The customer backed out: the same items as an estimate (own number, stock and khata untouched), to send or bill later. */}
      {view.bill.cancelledAt && (
        <div className="mx-auto max-w-2xl px-4 pb-4 print:hidden">
          <button onClick={() => {
            try {
              sessionStorage.setItem('gk-estimate-again', JSON.stringify({ customerId: view.bill.customerId, lines: view.bill.lines.map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice })) }))
              sessionStorage.setItem('gk-new-estimate', '1')
            } catch { /* no storage: nothing to carry */ }
            navigate('/bill')
          }} className="min-h-11 w-full rounded-xl bg-[#e8effd] px-4 font-semibold text-[#1e40af]">📝 {t('estList.fromBill')}</button>
        </div>
      )}
      {!view.bill.customerId && !view.bill.cancelledAt && (
        <div className="mx-auto max-w-2xl bg-white px-4 pb-4"><AttachCustomer shopId={shopId} billId={billId} occurredAt={view.bill.occurredAt} cash={cash} onDone={() => { setAttached(true); void query.refetch() }} /></div>
      )}
      {!view.bill.cancelledAt && (
        <div className="mx-auto flex max-w-2xl flex-col gap-2 px-4 pb-4 print:hidden"><Suspense fallback={null}>
          {view.bill.onKhata > 0 && <BillDueOn billId={billId} dueOn={view.bill.dueOn ?? null} onSaved={() => void query.refetch()} />}
          <BillSubsidy shopId={shopId} billId={billId} />
        </Suspense></div>
      )}
      {/* How the goods leave: pickup, our delivery or transport (LR, vehicle, e-way bill), and where they have got to. */}
      {!view.bill.cancelledAt && <div className="px-4 pb-4"><Suspense fallback={null}><BillDispatch doc="bill" id={billId} /></Suspense></div>}
      {/* Just put on their khata: offer to tell them, with the bill's link. */}
      {attached && view.customer && (
        <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-3 bg-white px-4 pb-4 text-sm print:hidden">
          <span>{t('attach.done', { name: view.customer.name })}</span>
          <a href={whatsAppLink(view.customer.phone ?? null, [t('attach.message', { shop: shopName, total: view.bill.total, no: view.bill.billNo ?? '' }), url].filter(Boolean).join('\n'))} target="_blank" rel="noreferrer" className="flex h-11 items-center rounded-xl bg-[#15803d] px-4 font-semibold text-white">{t('attach.send')}</a>
        </div>
      )}
    </>
  )
}

/**
 * For the painter, electrician or plumber who brought the customer: their name and each item's value before GST, the
 * figure brand reward apps (Astral, Havells, Asian Paints…) count points on.
 */
function PainterSlip({ bill }: { bill: BillView['bill'] }) {
  const { t } = useTranslation()
  const painters = useQuery({ queryKey: ['print', 'painters'], queryFn: () => api<{ id: string; name: string; phone: string | null }[]>('/v1/painters') }).data
  const painter = painters?.find((p) => p.id === bill.painterId)
  // The GST the bill really charged: a bill without GST counts at its full price.
  const before = (l: BillView['bill']['lines'][number]) => Math.round((l.amount - ((l.cgst ?? 0) + (l.sgst ?? 0) + (l.igst ?? 0))) * 100) / 100
  const taxed = bill.lines.some((l) => (l.cgst ?? 0) + (l.sgst ?? 0) + (l.igst ?? 0) > 0)
  const total = Math.round(bill.lines.reduce((s, l) => s + before(l), 0) * 100) / 100
  return (
    <section className="painter-slip mt-4 rounded-md border border-dashed border-gray-500 p-2 text-sm">
      <p className="font-bold">{t('hwp1.trade.slipTitle', { name: painter?.name ?? '' })}</p>
      <table className="w-full">
        <tbody>
          {bill.lines.map((l, i) => (
            <tr key={i}><td>{l.printName ?? l.name} × {l.quantity}</td><td className="text-right">{formatRupees(before(l))}</td></tr>
          ))}
          <tr className="border-t border-gray-400 font-bold"><td>{t(taxed ? 'hwp1.trade.slipTotal' : 'total')}</td><td className="text-right">{formatRupees(total)}</td></tr>
        </tbody>
      </table>
    </section>
  )
}

/** A rubber-stamp mark across the bill: PAID once nothing is due, CANCELLED on a cancelled bill. */
function BillStamp({ text, red }: { text: string; red: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
      <span className="rotate-[-18deg] rounded-xl border-[5px] px-8 py-2 text-6xl font-black uppercase tracking-[0.2em] opacity-25"
        style={{ color: red ? '#b91c1c' : '#15803d', borderColor: red ? '#b91c1c' : '#15803d' }}>{text}</span>
    </div>
  )
}

/** A UPI QR for what is still due on the bill: the customer scans it in any UPI app with the amount and bill no. filled in. */
function UpiDueQr({ upiId, shop, amount, note }: { upiId: string; shop: string; amount: number; note: string }) {
  const { t } = useTranslation()
  const [src, setSrc] = useState<string | null>(null)
  const uri = upiUri(upiId, shop, amount, note)
  useEffect(() => { let live = true; void QRCode.toDataURL(uri, { margin: 1, width: 240 }).then((d) => { if (live) setSrc(d) }); return () => { live = false } }, [uri])
  return (
    <div className="upi-due mt-4 flex items-center gap-3 rounded-md border border-gray-400 p-2 text-sm" style={{ breakInside: 'avoid' }}>
      {src && <img src={src} alt={t('upiDue.alt')} className="h-28 w-28 shrink-0" />}
      <div>
        <p className="font-bold">{t('upiDue.title', { amount: formatRupees(amount) })}</p>
        <p>{t('upiDue.hint')}</p>
        <p className="text-gray-600">UPI: {upiId}</p>
      </div>
    </div>
  )
}

/** The bill itself, for the shop and, with no onCancel, for whoever opens its link. */
/** A cash bill made in the last 15 minutes: printing it opens the drawer. A reprint of an older bill doesn't. */
function opensDrawerFor(bill: BillView['bill']) {
  const cash = (bill.payments?.length ?? 0) > 0 ? bill.payments!.some((p) => p.mode === 'cash' && p.amount > 0) : bill.paymentMode === 'cash' && bill.paidAmount > 0
  return cash && !bill.cancelledAt && Date.now() - Date.parse(bill.occurredAt) < 15 * 60_000
}

/** The bill as the e-way bill portal's bulk-upload JSON and, for a registered buyer, the e-invoice JSON, to upload there by hand. */
function GstFiles({ billId, b2b }: { billId: string; b2b: boolean }) {
  const { t } = useTranslation()
  const [notes, setNotes] = useState<string[]>([])
  const [error, setError] = useState('')
  async function get(kind: 'eway' | 'einvoice') {
    setError(''); setNotes([])
    try {
      const result = await api<{ file: unknown; warnings: string[] }>(`/v1/bills/${billId}/${kind}.json`)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([JSON.stringify(result.file, null, 2)], { type: 'application/json' }))
      link.download = `${kind}-${billId.slice(0, 8)}.json`
      link.click()
      URL.revokeObjectURL(link.href)
      setNotes(result.warnings)
    } catch (e) {
      setError(e instanceof ApiError && e.status === 402 ? t('gstExport.paid') : e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <div className="mt-4 flex flex-col gap-1 print:hidden">
      <div className="flex flex-wrap gap-2">
        <button className={btn.outline + ' h-10 rounded-xl px-3 text-sm'} onClick={() => void get('eway')}>{t('gstFiles.eway')}</button>
        {b2b && <button className={btn.outline + ' h-10 rounded-xl px-3 text-sm'} onClick={() => void get('einvoice')}>{t('gstFiles.einvoice')}</button>}
      </div>
      <p className="text-xs text-muted">{t('gstFiles.irnNote')}</p>
      {notes.map((n) => <p key={n} className="text-xs text-due">{t(`gstFiles.warn_${n}`)}</p>)}
      {error && <p className="text-xs text-due">{error}</p>}
    </div>
  )
}

/** Under a bill, for the shop's eyes: a comment it kept to itself, and what its bills still lack (told to the owner). */
function ShopOnly({ bill }: { bill: BillView['bill'] }) {
  const { t } = useTranslation()
  const bare = getSession()?.role === 'owner' && bill.print && !bill.print.phone && !bill.print.email && !bill.print.hide?.includes('contact')
  return (
    <div className="mx-auto max-w-2xl text-sm print:hidden">
      {bill.comment && bill.commentPrivate && <p className="mt-3 rounded-xl bg-warn-soft p-3 text-warn-ink"><b>{t('billNote.onlyShop')}</b> <span className="whitespace-pre-line">{bill.comment}</span></p>}
      {bare && <p className="mt-3 rounded-xl bg-brand-soft p-3">{t('shopIds.missing')} <button onClick={() => navigate('/settings')} className="min-h-9 font-semibold text-brand-strong underline">{t('shopIds.add')}</button></p>}
    </div>
  )
}

const linkOf = (l?: { shopSlug: string; billId: string; token: string }) => (l ? `${window.location.origin}/#/b/${l.shopSlug}/${l.billId}?t=${l.token}` : null)

function BillDocument({ shopName, bill, customerName, phone, link, onCancel, bare, designs, customer, done, waReady }: { done?: DoneBill | null; waReady?: boolean; customer?: boolean; shopName: string; bill: BillView['bill']; customerName: string | null; phone: string | null; link: string | null; onCancel?: () => void; bare?: boolean; designs?: boolean }) {
  const { t: ui, i18n } = useTranslation()
  // The bill's own language (the customer's), apart from the app's: the shop's default, changeable here for this print.
  const [lang, setLang] = useState<'' | 'en' | 'hi' | 'gu'>(bill.print?.billLanguage ?? '')
  // The estimates this bill was made from: printed as "against estimate #N".
  const fromEstimates = useQuery({ queryKey: ['estimates-for-bill', bill.id], queryFn: () => api<number[]>(`/v1/estimates/for-bill/${bill.id}`), retry: false, staleTime: 300_000 }).data ?? []
  const [langReady, setLangReady] = useState(0)
  useEffect(() => { if (lang) void ensureLanguage(lang).then(() => setLangReady((n) => n + 1)) }, [lang])
  const scoped = useMemo(() => (lang ? i18n.cloneInstance({ lng: lang }) : i18n), [lang, i18n, langReady]) // eslint-disable-line react-hooks/exhaustive-deps
  const t = scoped.t.bind(scoped) as typeof ui
  const gstin = bill.gstin
  const when = new Date(bill.occurredAt).toLocaleString(lang ? localeOf(lang) : shownLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  const oldIn = bill.oldMetalValue ?? 0
  const waitingCheque = chequesOnBill(bill.cheques).waiting
  const khataLeft = Math.max(0, Math.round((bill.onKhata - waitingCheque) * 100) / 100)
  const share = [oldIn > 0
    ? t('print.billShareOld', { shop: shopName, total: bill.total, old: oldIn, paid: Math.round((bill.paidAmount - oldIn) * 100) / 100, khata: khataLeft })
    : t('print.billShare', { shop: shopName, total: bill.total, paid: bill.paidAmount, khata: khataLeft }), waitingCheque > 0 ? t('cheques.billSent', { paid: formatRupees(waitingCheque) }) : null, link].filter(Boolean).join('\n')
  // No GSTIN: not registered, so no tax on the bill at all.
  // A composition shop's bill of supply shows no tax. Bills keep their tax since it was stored; older ones work it out.
  const gst = gstin && !bill.billOfSupply ? storedSummary(bill.lines) ?? gstSummary(bill.lines).map((g) => ({ ...g, igst: 0 })) : []
  const igst = gst.some((g) => g.igst > 0)
  const unset = gstin ? gstUnsetAmount(bill.lines) : 0
  const isTaxInvoice = gst.length > 0 && unset === 0
  const againstEstimate = fromEstimates.length > 0 ? t('estimate.against', { numbers: fromEstimates.map((n) => `#${n}`).join(', ') }) : ''
  const title = `${bill.billOfSupply ? t('print.billOfSupply') : isTaxInvoice ? t('print.taxInvoice') : t('print.bill')}${bill.billNo ? ` ${t('print.billNo', { no: bill.billNo })}` : ''}`
  const look = bill.print
  // Parts the shop leaves off its bills, and its colour.
  const hidden = new Set(look?.hide ?? [])
  const shows = (part: BillPart) => !hidden.has(part)
  const accent = look?.accent ?? null
  // Which copy this is: GST rules want the buyer's original, a duplicate for the transporter and a triplicate kept by the seller.
  const [copy, setCopy] = useState<'none' | 'original' | 'duplicate' | 'triplicate'>(isTaxInvoice ? 'original' : 'none')
  // Simple bill or the boxed GST invoice (Tally style): the shop's default, changeable here for this print.
  const [format, setFormat] = useState<BillFormat>(look?.format && billFormats.includes(look.format) ? look.format : 'simple')
  // The bill-screen preview stays simple; the Print look preview shows the chosen format.
  const tally = format !== 'simple' && (!bare || !!designs)

  // A jewellery bill's weights, rates and making, for the roll receipt (the same data the A4 table shows).
  const jewel = useQuery({ queryKey: ['jewellery-bill', bill.id], queryFn: () => api<JewelleryBill>(`/v1/jewellery/bills/${bill.id}`), enabled: !!onCancel, retry: false, staleTime: Infinity }).data

  /**
   * What was paid, part by part. Old metal taken in is booked inside the bill's main mode (so the cash book balances
   * against its purchase entry); the print takes it back out and shows it as its own line.
   */
  const old = jewel?.oldMetalValue ?? bill.oldMetalValue ?? 0
  const oldMode = jewel?.mode ?? bill.oldMetalMode
  const paidParts: { label: string; amount: number; kind?: 'pending' | 'cleared' | 'bounced' }[] = [
    ...((bill.payments?.length ?? 0) > 0
      ? bill.payments!.map((p) => ({ mode: p.mode, label: `${t(p.mode)}${p.reference ? ` · ${p.mode === 'upi' ? 'UTR ' : ''}${p.reference}` : ''}`, amount: p.amount }))
      : [{ mode: bill.paymentMode ?? '', label: bill.paymentMode ? t(bill.paymentMode) : '', amount: bill.paidAmount }])
      .map((p) => (old > 0 && p.mode === oldMode ? { ...p, amount: Math.round((p.amount - old) * 100) / 100 } : p))
      .filter((p) => p.amount > 0 || old === 0),
    ...(old > 0 ? [{ label: t('roll.oldGold'), amount: old }] : []),
  ]

  // Cheques given for it: counted off what is due, but said to be waiting until the bank clears them. A bounced one is due again.
  const byCheque = chequesOnBill(bill.cheques)
  const dueLeft = Math.max(0, Math.round((bill.onKhata - byCheque.given) * 100) / 100)
  // "Paid 0" above a cheque says nothing.
  if (bill.cheques?.length) paidParts.splice(0, paidParts.length, ...paidParts.filter((p) => p.amount > 0))
  for (const c of bill.cheques ?? []) paidParts.push({ kind: c.status, label: `${t(`cheques.onBill.${c.status}`)}${c.chequeNo ? ` · ${c.chequeNo}` : ''}`, amount: c.status === 'bounced' ? 0 : c.amount })

  /** The same bill for a Bluetooth roll printer. */
  function billReceipt(): ReceiptRow[] {
    const date = new Date(bill.occurredAt).toLocaleDateString('en-GB').replace(/\//g, '-')
    const rows: ReceiptRow[] = [{ text: shopName, align: 'center', big: true }]
    const who = companyOf(bill)
    if (who.address) rows.push({ text: who.address, align: 'center' })
    if (who.phone) rows.push({ text: `${t('billFormat.contact')}: ${who.phone}`, align: 'center' })
    if (who.email) rows.push({ text: who.email, align: 'center' })
    if (gstin) rows.push({ text: `GSTIN ${gstin}`, align: 'center' })
    if (who.drugLicence) rows.push({ text: who.drugLicence, align: 'center' })
    if (bill.ecoOperator) rows.push({ text: t('kot.ecoNote', { app: bill.ecoOperator }), align: 'center' })
    if (who.ids.length > 0) rows.push({ text: who.ids.join(' · '), align: 'center' })
    rows.push({ rule: true }, { text: bill.billOfSupply ? t('print.billOfSupply') : isTaxInvoice ? t('print.taxInvoice') : t('print.bill'), align: 'center', bold: true })
    if (copy !== 'none') rows.push({ text: t(`print.copy.${copy}`), align: 'center' })
    rows.push({ rule: true })
    if (bill.billNo) rows.push({ left: t('billFormat.invoiceNo'), right: bill.billNo, bold: true })
    if (againstEstimate) rows.push({ text: againstEstimate })
    rows.push({ left: t('billFormat.dated'), right: date })
    if (customerName) rows.push({ left: t('print.billToHead'), right: customerName })
    if (phone && shows('buyer')) rows.push({ left: t('roll.phone'), right: phone })
    if (bill.buyerGstin) rows.push({ left: t('print.buyerGstin'), right: bill.buyerGstin })
    for (const f of bill.fields ?? []) rows.push({ left: f.label, right: f.value })
    if (bill.counter) rows.push({ left: t('roll.counter'), right: bill.counter })
    if (bill.cancelledAt) rows.push({ rule: true }, look?.stamp !== false ? { stamp: t('upiDue.cancelled') } : { text: t('print.cancelled'), align: 'center', big: true })
    rows.push({ rule: true })
    bill.lines.forEach((l, i) => {
      rows.push({ text: `${i + 1}. ${l.printName ?? l.name}`, bold: true })
      if (l.batch) rows.push({ text: l.batch })
      for (const text of detailLines(l.description, t)) rows.push({ text })
      if (l.hsnCode) rows.push({ text: `HSN ${l.hsnCode}${gstin && l.gstRate != null ? ` · GST ${l.gstRate}%` : ''}` })
      if (l.freeQuantity) rows.push({ text: t('freeQty.shown', { n: l.freeQuantity }) })
      if (l.bags) rows.push({ text: `${inPacks(l.bags, l.unit, t, l.packUnit)} @ ${formatRupees(Math.round((l.amount / l.bags) * 100) / 100)}` })
      if (l.size && l.pieces) rows.push({ text: t('ply.printed', { pieces: l.pieces, size: l.size }) })
      const j = jewel?.lines[i]
      if (j) {
        if (j.tagNo) rows.push({ text: `J-${j.tagNo}${j.huid ? ` · HUID ${j.huid}` : ''}` })
        rows.push({ text: j.metal === 'gold' ? `${karat(j.metal, j.purity)} (${j.purity})` : `${t('jwl.silver')} ${j.purity}` })
        rows.push({ left: `${t('jwl.gross')} ${j.gross.toFixed(3)} g`, right: `${t('jwl.net')} ${j.net.toFixed(3)} g`, bold: true })
        if (j.stone) rows.push({ left: t('jwl.stoneWt'), right: `${j.stone.toFixed(3)} g` })
        if (!j.fixedPrice) rows.push({ left: `${t('roll.metal')} @ ${formatRupees(j.ratePerGram)}`, right: formatRupees(j.metalValue) })
        if (j.wastageValue) rows.push({ left: `${t('jwl.wastageShortHead')} (${j.wastagePercent}%)`, right: formatRupees(j.wastageValue) })
        if (j.makingAmount) rows.push({ left: t('jwl.making'), right: formatRupees(j.makingAmount) })
        if (j.stoneValue + j.hallmarkCharge) rows.push({ left: t('jwl.stoneValueShort'), right: formatRupees(j.stoneValue + j.hallmarkCharge) })
        if (j.discount) rows.push({ left: t('discount.total'), right: `−${formatRupees(j.discount)}` })
        rows.push({ left: `${t('jwl.taxable')}${gstin && l.gstRate != null ? ` (GST ${l.gstRate}%)` : ''}`, right: formatRupees(j.taxable), bold: true })
      } else rows.push({ left: `${soldQty(l, t)} × ${formatRupees(l.unitPrice)}${perOf(l, t)}`, right: formatRupees(l.amount), bold: true })
      if (i < bill.lines.length - 1) rows.push({ gap: true })
    })
    rows.push({ rule: true })
    if (gst.length > 0) {
      rows.push({ left: t('print.taxable'), right: formatRupees(gst.reduce((s, g) => s + g.taxable, 0)) })
      for (const g of gst) {
        if (igst) rows.push({ left: `IGST ${g.rate}%`, right: formatRupees(g.igst) })
        else rows.push({ left: `CGST ${g.rate / 2}%`, right: formatRupees(g.cgst) }, { left: `SGST ${g.rate / 2}%`, right: formatRupees(g.sgst) })
      }
      rows.push({ rule: true })
    }
    for (const o of jewel?.oldMetal ?? []) rows.push({ text: `${t('jwl.oldMetalTaken')}: ${o.description ?? (o.metal === 'gold' ? t('jwl.gold') : t('jwl.silver'))}` }, { left: `${o.gross.toFixed(3)} g × ${o.reading}% = ${o.fine.toFixed(3)} g`, right: formatRupees(o.value) })
    if (gst.length > 0) {
      const off = Math.round((bill.total - gst.reduce((s, g) => s + g.taxable + g.cgst + g.sgst + g.igst, 0)) * 100) / 100
      if (off !== 0 && Math.abs(off) < 1) rows.push({ left: t('billFormat.roundOff'), right: formatRupees(off) })
    } else if (bill.roundOff) rows.push({ left: t('billFormat.roundOff'), right: formatRupees(bill.roundOff) })
    rows.push({ left: t('roll.netPayable'), right: formatRupees(bill.total), big: true })
    const savedOnRoll = Math.round(bill.lines.reduce((sum, l) => sum + savedOn(l), 0) * 100) / 100
    if (savedOnRoll > 0) rows.push({ left: t('discount.saved'), right: formatRupees(savedOnRoll), bold: true })
    if ((bill.exchangeCredit ?? 0) > 0) rows.push({ left: t('exchange.credit', { note: bill.exchangeNoteNo ?? '' }), right: `− ${formatRupees(bill.exchangeCredit!)}` })
    for (const p of paidParts) rows.push({ left: p.kind ? p.label : `${t('print.paid')}${p.label ? `: ${p.label}` : ''}`, right: formatRupees(p.amount) })
    if (dueLeft > 0) rows.push({ left: `${t('print.balanceDue')}${bill.dueOn ? ` · ${t('print.dueBy')} ${new Date(`${bill.dueOn}T00:00:00`).toLocaleDateString('en-GB').replace(/\//g, '-')}` : ''}`, right: formatRupees(dueLeft), bold: true })
    if (look?.stamp !== false && !bill.cancelledAt && dueLeft <= 0 && byCheque.waiting === 0 && bill.total > 0) rows.push({ stamp: t('upiDue.paid') })
    if (shows('words')) rows.push({ rule: true }, { text: rupeesInWords(bill.total) })
    if (look?.upiQr !== false && look?.upiId && dueLeft > 0 && !bill.cancelledAt) {
      rows.push({ rule: true }, { text: t('upiDue.title', { amount: formatRupees(dueLeft) }), align: 'center', bold: true }, { qr: upiUri(look.upiId, shopName, dueLeft, bill.billNo ? t('upiDue.note', { no: bill.billNo }) : shopName) }, { text: `UPI: ${look.upiId}`, align: 'center' })
    }
    if (bill.comment && !bill.commentPrivate) rows.push({ rule: true }, { text: `${t('billNote.printed')}: ${bill.comment.replace(/\n+/g, ' · ')}` })
    if (look?.terms && shows('terms')) rows.push({ rule: true }, { text: look.terms })
    if (gstin || shows('signature')) rows.push({ gap: true }, { gap: true }, { rule: true }, { text: gstin ? `${t('print.forShop', { shop: shopName })} · ${t('print.signatory')}` : t('print.signatory'), align: 'center' })
    if (shows('thanks')) rows.push({ gap: true }, { text: t('btPrint.thanks'), align: 'center' })
    return rows
  }

  return (
    <Page done={done} waBill={bill.id} waReady={waReady} customer={customer} title={shopName} subtitle={`${bill.billOfSupply ? t('print.billOfSupply') : isTaxInvoice ? t('print.taxInvoice') : t('print.bill')}${againstEstimate ? ` · ${againstEstimate}` : ''}`} shareText={share} phone={phone} receipt={() => billReceipt()} pdfName={`${shopName} ${bill.billNo ?? when}`}
      opensDrawer={() => opensDrawerFor(bill)} rollRows={() => billReceipt()}
      after={<>{onCancel && <ShopOnly bill={bill} />}{!bill.cancelledAt && (onCancel || (gstin && !bare)) && <div className="mx-auto max-w-2xl">{gstin && !bare && <GstFiles billId={bill.id} b2b={!!bill.buyerGstin} />}{onCancel && <><CreditNotesPanel billId={bill.id} customerId={bill.customerId} lines={bill.lines} /><button onClick={onCancel} className={`mt-6 h-11 w-full print:hidden ${btn.dangerOutline}`}>{t('print.cancelBill')}</button></>}</div>}</>}
      logo={shows('logo') ? look?.logo : null} theme={look?.theme} accent={accent} corner={copy !== 'none' ? t(`print.copy.${copy}`) : null} bare={bare} noHead={tally} details={<CompanyLines company={companyOf(bill)} t={t} />}
      tools={(<>
        {bill.customerId && onCancel && <SendFromShop kind="bill" billId={bill.id} />}
        <select aria-label={ui('billFormat.label')} value={format} onChange={(e) => setFormat(e.target.value as BillFormat)} className="h-11 rounded-xl border border-line bg-white px-2 font-semibold transition hover:bg-[#f6faf9]">
          {billFormats.map((f) => <option key={f} value={f}>{ui(`billFormat.${f}`)}</option>)}
        </select>
        <select aria-label={ui('print.copy.label')} value={copy} onChange={(e) => setCopy(e.target.value as typeof copy)} className="h-11 rounded-xl border border-line bg-white px-2 font-semibold transition hover:bg-[#f6faf9]">
          {(['none', 'original', 'duplicate', 'triplicate'] as const).map((c) => <option key={c} value={c}>{ui(`print.copy.${c === 'none' ? 'noLabel' : c}`)}</option>)}
        </select>
        <select aria-label={ui('billLang.label')} value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="h-11 rounded-xl border border-line bg-white px-2 font-semibold transition hover:bg-[#f6faf9]">
          <option value="">{ui('billLang.app')}</option><option value="en">English</option><option value="hi">हिंदी</option><option value="gu">ગુજરાતી</option>
        </select>
      </>)}>
      <I18nextProvider i18n={scoped}>
      <div className="relative" data-hide={[...hidden].join(' ')}>
      {look?.stamp !== false && (bill.cancelledAt ? <BillStamp text={t('upiDue.cancelled')} red /> : dueLeft <= 0 && byCheque.waiting === 0 && bill.total > 0 ? <BillStamp text={t('upiDue.paid')} red={false} /> : null)}
      {tally && format === 'company' ? <CompanyInvoice shopName={shopName} bill={bill} customerName={customerName} phone={phone} title={bill.billOfSupply ? t('print.billOfSupply') : isTaxInvoice ? t('print.taxInvoice') : t('print.bill')} copy={copy !== 'none' ? t(`print.copy.${copy}`) : null} igst={igst} logo={shows('logo') ? look?.logo ?? null : null} signature={look?.signature ?? null} terms={shows('terms') ? look?.terms ?? null : null} jewel={jewel} paid={paidParts} due={dueLeft} against={fromEstimates.map((n) => `#${n}`).join(', ')} accent={accent} />
      : tally && format !== 'tally' ? <DesignedInvoice design={format as 'billbook'} shopName={shopName} bill={{ ...bill, onKhata: dueLeft }} customerName={customerName} phone={phone} title={bill.billOfSupply ? t('print.billOfSupply') : isTaxInvoice ? t('print.taxInvoice') : t('print.bill')} copy={copy !== 'none' ? t(`print.copy.${copy}`) : null} gst={gst} igst={igst} logo={shows('logo') ? look?.logo ?? null : null} signature={look?.signature ?? null} terms={shows('terms') ? look?.terms ?? null : null} jewel={jewel} paid={paidParts} accent={accent} /> : tally ? <TallyInvoice shopName={shopName} bill={{ ...bill, onKhata: dueLeft }} customerName={customerName} phone={phone} title={title} copy={copy !== 'none' ? t(`print.copy.${copy}`) : null} gst={gst} igst={igst} logo={shows('logo') ? look?.logo ?? null : null} signature={look?.signature ?? null} terms={shows('terms') ? look?.terms ?? null : null} when={when} accent={accent} /> : <>
      {bill.billOfSupply && <p className="mb-2 text-sm font-semibold">{t('print.compositionNote')}</p>}
      {bill.ecoOperator && <p className="mb-3 text-sm font-semibold">{t('kot.ecoNote', { app: bill.ecoOperator })}{bill.ecoGstin && ` (GSTIN ${bill.ecoGstin})`}</p>}
      {gstin && !bill.shopAddress && <p className="mb-2 text-sm font-semibold text-due print:hidden">{t('print.shopAddressMissing')}</p>}
      {bill.cancelledAt && <p className="mb-3 border-2 border-black p-2 text-center font-extrabold">{t('print.cancelled')}{bill.cancelReason && ` · ${bill.cancelReason}`}</p>}
      {bill.prescription && <PrescriptionPhoto billId={bill.id} />}
      {bill.prescription && <p className="mb-2 text-sm">{t('rx.prescribedBy', { doctor: [bill.prescription.doctorName, bill.prescription.doctorRegNo].filter(Boolean).join(', ') || '—', patient: bill.prescription.patientName || '—' })}</p>}
      {/* Who it is for on the left, the bill's own details on the right, as on a printed invoice. */}
      <div className="bill-parties mb-3 grid grid-cols-2 gap-4 text-sm">
        <div className="flex flex-col">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-600">{t('print.billToHead')}</span>
          {customerName || phone ? <>
            {customerName && <span className="text-base font-bold">{customerName}</span>}
            {phone && <span data-part="buyer">{phone}</span>}
            {bill.buyerGstin && <span>{t('print.buyerGstin')} {bill.buyerGstin}</span>}
            {bill.buyerAddress && <span data-part="buyer">{bill.buyerAddress}</span>}
          </> : <span>{t('print.walkIn')}</span>}
        </div>
        <div className="bill-details flex flex-col text-right">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-600">{t('print.detailsHead')}</span>
          {bill.billNo && <span className="text-base font-bold">{t('print.billNo', { no: bill.billNo })}</span>}
          <span>{when}</span>
          {gstin && !bill.billOfSupply && stateLabel(bill.placeOfSupply) && <span>{t('pos.print')}: {stateLabel(bill.placeOfSupply)}</span>}
          {bill.site && <span>{t('trade.site')}: {bill.site}</span>}
          {bill.vehicleNumber && <span>{t('trade.vehicle')}: {bill.vehicleNumber}</span>}
          {bill.fields?.map((f) => <span key={f.label}>{f.label}: {f.value}</span>)}
          {bill.counter && <span className="text-gray-600">{bill.counter}</span>}
        </div>
      </div>
      {bill.buyerGstin && !bill.buyerAddress && <p className="mb-3 text-sm font-semibold text-due print:hidden">{t('print.buyerAddressMissing')}</p>}
      {gstin && !bill.buyerGstin && bill.total >= 50000 && !bill.buyerAddress && <p className="mb-3 text-sm font-semibold text-due print:hidden">{t('print.bigBillAddress')}</p>}
      {(() => {
        // GST on each line: stored when billed, else worked out from the rate (prices include GST).
        const lineGst = (l: BillView['bill']['lines'][number]) => (l.cgst ?? 0) + (l.sgst ?? 0) + (l.igst ?? 0) || (l.gstRate ? Math.round((l.amount - l.amount / (1 + l.gstRate / 100)) * 100) / 100 : 0)
        const showTax = gst.length > 0
        // A voluntary service charge is money, not goods: it stays out of the quantity total.
        const goods = bill.lines.filter((l) => !(l.productId == null && l.name.startsWith('Service charge ')))
        const sameUnit = goods.every((l) => l.unit === goods[0]?.unit)
        const totalQty = Math.round(goods.reduce((s, l) => s + l.quantity, 0) * 1000) / 1000
        const totalGst = Math.round(bill.lines.reduce((s, l) => s + lineGst(l), 0) * 100) / 100
        return (
          <table className="bill-lines w-full border-collapse text-[15px]">
            <thead>
              <tr className="bill-head border-b border-black text-left">
                <th className="a4-only w-8 py-1.5">#</th>
                <th className="cell-item py-1.5">{t('print.item')}</th>
                <th className="text-right">{t('print.qty')}</th>
                <th className="cell-rate text-right">{t('print.rate')}</th>
                {showTax && <th className="a4-only text-right">GST %</th>}
                {showTax && <th className="a4-only text-right">GST ₹</th>}
                <th className="text-right">{t('print.amount')}</th>
              </tr>
            </thead>
            <tbody>
              {bill.lines.map((l, i) => (
                <tr key={i} className="border-b border-gray-300 align-top">
                  <td className="a4-only py-1.5 text-gray-600">{i + 1}</td>
                  <td className="cell-item py-1.5 pr-2">{l.printName ?? l.name}{l.batch && <span className="block text-xs text-gray-600">{l.batch.startsWith('S/N') ? l.batch : `Batch ${l.batch}`}</span>}<LineDetails text={l.description} t={t} />{l.hsnCode && <span className="block text-xs text-gray-600">HSN {l.hsnCode}<span className="roll-only">{gstin && l.gstRate != null ? ` · GST ${l.gstRate}%` : ''}</span></span>}</td>
                  <td className="py-1.5 text-right whitespace-nowrap">{soldQty(l, t)}{l.freeQuantity ? ` ${t('freeQty.shown', { n: l.freeQuantity })}` : ''}{l.bags ? <span className="block text-xs text-gray-600">{inPacks(l.bags, l.unit, t, l.packUnit)} @ {formatRupees(Math.round((l.amount / l.bags) * 100) / 100)}</span> : null}{l.size && l.pieces ? <span className="block text-xs text-gray-600">{t('ply.printed', { pieces: l.pieces, size: l.size })}</span> : null}</td>
                  <td className="cell-rate py-1.5 text-right whitespace-nowrap">{formatRupees(l.unitPrice)}{perOf(l, t)}</td>
                  {showTax && <td className="a4-only py-1.5 text-right whitespace-nowrap">{l.gstRate != null ? `${l.gstRate}%` : '—'}</td>}
                  {showTax && <td className="a4-only py-1.5 text-right whitespace-nowrap">{formatRupees(lineGst(l))}</td>}
                  <td className="py-1.5 text-right whitespace-nowrap">{formatRupees(l.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-b-2 border-black font-bold">
                <td className="a4-only" />
                <td className="cell-item py-1.5">{t('print.total')}</td>
                <td className="py-1.5 text-right whitespace-nowrap">{sameUnit && goods.length > 0 && !goods.some(packOf) ? soldQty({ quantity: totalQty, unit: goods[0].unit }, t) : ''}</td>
                <td className="cell-rate" />
                {showTax && <td className="a4-only" />}
                {showTax && <td className="a4-only py-1.5 text-right whitespace-nowrap">{formatRupees(totalGst)}</td>}
                <td className="py-1.5 text-right whitespace-nowrap">{formatRupees(bill.total)}</td>
              </tr>
            </tfoot>
          </table>
        )
      })()}
      <JewelleryBreakdown billId={bill.id} enabled={!!onCancel} />
      {bill.painterId && onCancel && <PainterSlip bill={bill} />}
      {/* Amount in words on the left; what was paid and what is still due on the right. */}
      <div className="bill-sums mt-4 grid grid-cols-2 items-start gap-4">
        <div data-part="words" className="rounded-md bg-gray-100 p-2 text-sm">
          <p className="font-semibold">{t('print.inWords')}</p>
          <p>{rupeesInWords(bill.total)}</p>
        </div>
        <div className="flex flex-col gap-1">
          {gst.length > 0 && <p className="flex justify-between text-sm"><span>{t('print.taxable')}</span><span>{formatRupees(gst.reduce((s, g) => s + g.taxable, 0))}</span></p>}
          {gst.length > 0 && <p className="flex justify-between text-sm"><span>GST</span><span>{formatRupees(gst.reduce((s, g) => s + g.cgst + g.sgst + g.igst, 0))}</span></p>}
          {(() => {
            // What the customer saved against the items' regular prices, from the prices the server kept on each line.
            const saved = Math.round(bill.lines.reduce((sum, l) => sum + savedOn(l), 0) * 100) / 100
            return saved > 0 ? <p className="flex justify-between text-sm font-semibold"><span>{t('discount.saved')}</span><span>{formatRupees(saved)}</span></p> : null
          })()}
          {!!bill.roundOff && <p className="flex justify-between text-sm"><span>{t('billFormat.roundOff')}</span><span>{formatRupees(bill.roundOff)}</span></p>}
          <p className="print-total flex justify-between rounded-md bg-[#e6f2f0] px-2 py-1 text-xl font-extrabold"><span>{t('print.total')}</span><span>{formatRupees(bill.total)}</span></p>
          {(bill.exchangeCredit ?? 0) > 0 && <p className="flex justify-between text-sm font-semibold"><span>{t('exchange.credit', { note: bill.exchangeNoteNo ?? '' })}</span><span>− {formatRupees(bill.exchangeCredit!)}</span></p>}
          {paidParts.map((p, i) => <p key={i} className="flex justify-between"><span>{p.kind ? p.label : <>{t('print.paid')}{p.label && ` (${p.label})`}</>}</span><span>{formatRupees(p.amount)}</span></p>)}
          <p className="flex justify-between font-bold"><span>{t('print.balanceDue')}</span><span>{formatRupees(dueLeft)}</span></p>
          {bill.dueOn && dueLeft > 0 && <p className="flex justify-between font-semibold"><span>{t('print.dueBy')}</span><span>{new Date(`${bill.dueOn}T00:00:00`).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short', year: 'numeric' })}</span></p>}
        </div>
      </div>
      {gst.length > 0 && (
        <table className="mt-4 w-full border-collapse text-sm">
          <caption className="mb-1 text-left font-bold">{t('print.gstTitle')}</caption>
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-1">GST</th><th className="text-right">{t('print.taxable')}</th>{igst ? <th className="text-right">IGST</th> : <><th className="text-right">CGST</th><th className="text-right">SGST</th></>}
            </tr>
          </thead>
          <tbody>
            {gst.map((g) => (
              <tr key={g.rate} className="border-b border-gray-300">
                <td className="py-1">{g.rate}%</td>
                <td className="text-right">{formatRupees(g.taxable)}</td>
                {igst ? <td className="text-right">{formatRupees(g.igst)}</td> : <>
                <td className="text-right">{formatRupees(g.cgst)}</td>
                <td className="text-right">{formatRupees(g.sgst)}</td></>}
              </tr>
            ))}
            {unset > 0 && (
              <tr className="border-b border-gray-300">
                <td className="py-1">{t('print.gstUnset')}</td>
                <td className="text-right">{formatRupees(unset)}</td>
                <td className="text-right">—</td>
                {!igst && <td className="text-right">—</td>}
              </tr>
            )}
          </tbody>
        </table>
      )}
      {gst.length > 0 && <p className="mt-1 text-xs text-gray-600">{t('print.gstIncluded')}</p>}
      {isTaxInvoice && <p className="mt-2 text-sm">{t('print.reverseCharge')}</p>}
      {/* Goods over ₹50,000 moving by vehicle need an e-way bill: the shop's copy offers the portal file. */}
      {onCancel && gstin && !bill.billOfSupply && !bill.cancelledAt && bill.total >= 50000 && <Suspense fallback={null}><EwayBill shopName={shopName} bill={bill} customerName={customerName} /></Suspense>}
      {unset > 0 && <p className="mt-1 text-sm font-semibold text-due print:hidden">{t('print.gstUnsetWarning')}</p>}
      <BillCommentLine bill={bill} t={t} className="mt-4 text-sm" />
      {look?.terms && (
        <div data-part="terms" className="mt-4 text-xs">
          <p className="font-bold">{t('print.terms')}</p>
          <p className="whitespace-pre-line">{look.terms}</p>
        </div>
      )}
      {(gstin || look?.signature) && (
        <div data-part={gstin ? undefined : 'signature'} className="mt-6 flex flex-col items-end text-sm">
          <p>{t('print.forShop', { shop: shopName })}</p>
          {look?.signature ? <img src={look.signature} alt="" className="my-1 h-14 max-w-48 object-contain" /> : <div className="h-10" />}
          <p>{t('print.signatory')}</p>
        </div>
      )}
      <p className="mt-6 text-center">{t('print.thanks')}</p>
      </>}
      {look?.upiQr !== false && look?.upiId && dueLeft > 0 && !bill.cancelledAt && <UpiDueQr upiId={look.upiId} shop={shopName} amount={dueLeft} note={bill.billNo ? t('upiDue.note', { no: bill.billNo }) : shopName} />}
      </div>
      </I18nextProvider>
    </Page>
  )
}

/**
 * The bill being made, drawn exactly as it will print (A4, the shop's logo, style and terms), beside the bill screen on a
 * computer. No number yet: the server gives that when the bill is saved.
 */
export function BillPreview({ shopName, bill, customerName, phone, designs }: { shopName: string; bill: BillView['bill']; customerName: string | null; phone: string | null; designs?: boolean }) {
  return <BillDocument shopName={shopName} bill={bill} customerName={customerName} phone={phone} link={null} bare designs={designs} />
}

/** #/b/{shop}/{bill}?t={token}: a bill anyone holding the link can open, print or save as a PDF. No account needed. */
export function BillLinkPage({ path }: { path: string }) {
  const { t } = useTranslation()
  const match = path.match(/^\/b\/([^/]+)\/([0-9a-f-]+)\?t=([0-9a-f]+)/)
  const view = useQuery({
    queryKey: ['bill-link-view', path],
    queryFn: () => api<{ shopName: string; bill: BillView['bill']; customerName: string | null }>(`/v1/bill/${match![1]}/${match![2]}?t=${match![3]}`),
    enabled: !!match,
    retry: false,
  })
  if (view.isError || !match) return <p className="p-6 text-center text-muted">{t('billLink.gone')}</p>
  if (!view.data) return <p className="p-6 text-center text-muted">…</p>
  return (
    <>
      <BillDocument customer shopName={view.data.shopName} bill={view.data.bill} customerName={view.data.customerName} phone={null} link={null} />
      <p className="mx-auto max-w-2xl bg-white p-4 text-center text-sm text-muted print:hidden">{t('billLink.madeWith')}</p>
    </>
  )
}

/** The exchange slip the customer carries to a billing counter: its number and QR bring the credit onto the new bill. */
function SlipPrint({ shopName, noteId }: { shopName: string; noteId: string }) {
  const { t } = useTranslation()
  const { company, logo } = useCompany()
  const query = useServer<{ id: string; noteNo: string; amount: number; balance: number; issuedAt: string; validTill: string; status: string; billNo: string; customerName: string | null; customerPhone: string | null; usedOnBillNo: string | null; code: string | null }>(['slip', noteId], `/v1/exchange-slips/${noteId}`)
  const [qr, setQr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const s = query.data
  // The QR carries the slip and its secret code: a scan at any counter brings it straight onto the bill.
  useEffect(() => { if (s) void QRCode.toDataURL(`GKSLIP:${s.id}:${s.code ?? ''}`, { width: 240, margin: 1 }).then(setQr) }, [s])
  async function act(path: string, body: object) {
    setBusy(true)
    try { await guarded(() => api(`/v1/exchange-slips/${noteId}/${path}`, 'POST', body)); await query.refetch() } catch (e) { await tell(e instanceof Error ? e.message : t('error')) } finally { setBusy(false) }
  }
  async function newCode() {
    const phone = s?.customerPhone ? (await ask(t('slip.askPhone')))?.trim() : ''
    if (phone === undefined || phone === null) return
    await act('new-code', { phone })
  }
  async function cancelSlip() {
    const reason = (await ask(t('slip.askCancel')))?.trim()
    if (reason) await act('cancel', { reason })
  }
  if (query.isError) return <Problem error={query.error} />
  if (!s) return <p className="p-6">…</p>
  const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00` : iso).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <Page title={shopName} subtitle={`${t('slip.title')} · ${s.noteNo}`} phone={s.customerPhone} logo={logo} details={<CompanyLines company={company} t={t} />}
      shareText={t('slip.share', { shop: shopName, note: s.noteNo, code: s.code ?? '', amount: s.balance, date: day(s.validTill) })}
      receipt={() => [
        { text: t('slip.title'), bold: true, align: 'center' },
        { text: s.noteNo, bold: true, align: 'center' },
        { text: `${t('slip.code')}: ${s.code ?? ''}`, bold: true, align: 'center' },
        { text: `${t('slip.amount')}: ${formatRupees(s.balance)}`, bold: true },
        { text: `${t('slip.validTill')}: ${day(s.validTill)}` },
        { text: `${t('slip.againstBill')}: ${s.billNo}` },
        ...(s.customerName ? [{ text: `${s.customerName}${s.customerPhone ? ` ${s.customerPhone}` : ''}` }] : []),
      ]}>
      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-sm font-bold uppercase tracking-wide">{t('slip.title')}</p>
        <p className="text-2xl font-extrabold">{s.noteNo}</p>
        <p className="text-lg">{t('slip.code')}: <b className="tracking-[0.3em]">{s.code}</b></p>
        <p className="text-3xl font-extrabold">{formatRupees(s.balance)}</p>
        {s.balance < s.amount && s.balance > 0 && <p className="text-sm">{t('slip.leftOf', { amount: formatRupees(s.amount), bill: s.usedOnBillNo ?? '' })}</p>}
        {qr && <img src={qr} alt={s.noteNo} className="h-40 w-40" />}
        <p>{t('slip.validTill')}: <b>{day(s.validTill)}</b></p>
        <p className="text-sm">{t('slip.againstBill')}: {s.billNo} · {day(s.issuedAt)}</p>
        {s.customerName && <p className="text-sm">{s.customerName}{s.customerPhone ? ` · ${s.customerPhone}` : ''}</p>}
        {s.status !== 'open' && <p className="font-bold text-due">{s.status === 'used' ? t('slip.used', { bill: s.usedOnBillNo ?? '' }) : s.status === 'cancelled' ? t('slip.cancelled') : t('slip.expired', { date: day(s.validTill) })}</p>}
        <p className="mt-2 text-xs">{t('slip.terms')}</p>
      </div>
      {s.status === 'open' && (
        <div className="mt-6 flex flex-col gap-2 print:hidden">
          <p className="text-sm text-muted">{t('slip.lostHint')}</p>
          <div className="grid grid-cols-2 gap-2">
            <button disabled={busy} onClick={() => void newCode()} className="min-h-11 rounded-xl border border-line px-2 py-2 font-semibold leading-tight">{t('slip.newCode')}</button>
            <button disabled={busy} onClick={() => void cancelSlip()} className={`min-h-11 py-2 leading-tight ${btn.dangerOutline}`}>{t('slip.cancel')}</button>
          </div>
        </div>
      )}
    </Page>
  )
}
