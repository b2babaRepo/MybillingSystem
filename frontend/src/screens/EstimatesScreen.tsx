import { PaintQuote } from './PaintQuote'
import { NotFound } from '../components/NotFound'
import { btn } from '../lib/buttonStyles'
import { shownLocale } from '../i18n'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { confirmAsk } from '../lib/ask'
import { Page } from '../components/PrintPage'
import { CompanyLines, LineDetails } from '../components/CompanyLines'
import { useCompany } from '../lib/company'
import { detailLines } from '../lib/itemDetails'
import { api } from '../lib/api'
import { useCustomers } from '../lib/data'
import { useProducts } from '../lib/products'
import { formatRupees, indiaToday, whatsAppLink } from '../lib/format'
import type { Unit } from '../lib/types'
import { rupeesInWords } from '../lib/inWords'
import { navigate } from '../router'
import { shopTypes, useShopSettings } from '../lib/reports'
import { DataTable } from '../components/DataTable'
import { shownError, shownDone } from '../lib/notify'
import { useBackToClose } from '../lib/backClose'

export interface Estimate {
  id: string
  number: number
  customerId: string | null
  partyName: string | null
  lines: { productId: string | null; name: string; quantity: number; unit: Unit; unitPrice: number; amount: number; description?: string | null; gstRate?: number | null }[]
  total: number
  validUntil: string
  note: string | null
  billId: string | null
  cancelledAt: string | null
  createdAt: string
  /** How much of each line has gone on delivery challans (same order). */
  delivered?: number[] | null
  /** Each line still to bill, its value, and open / partly / billed / cancelled. */
  left?: number[] | null
  leftAmount?: number
  status?: 'open' | 'partly' | 'billed' | 'cancelled'
  /** Which job or site it is for; a walk-in's phone. */
  site?: string | null
  partyPhone?: string | null
}

/** Where the bill screen picks up an estimate to bill: read once, then cleared. */
export const ESTIMATE_KEY = 'gk-estimate'

const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short', year: 'numeric' })

/** Estimates (quotations): open ones to print, share or turn into a bill, and the ones already billed or cancelled. */
export function EstimatesScreen({ shopId, shopName = '' }: { shopId: string; shopName?: string }) {
  const { t } = useTranslation()
  const settings = useShopSettings(shopId).data
  // Only a shop that charges GST has any inside its prices.
  const chargesGst = !!settings?.gstin && !settings.gstComposition
  const paintShop = shopTypes(settings).some((x) => x === 'paint' || x === 'hardware' || x === 'building_materials')
  const queryClient = useQueryClient()
  // Newest 100 first; "show older" brings 100 more each time (up to 1000).
  const [take, setTake] = useState(100)
  const list = useQuery({ queryKey: [shopId, 'estimates', take], queryFn: () => api<Estimate[]>(`/v1/estimates?take=${take}`), placeholderData: (prev) => prev }).data ?? []
  const { customers } = useCustomers(shopId)
  const [message, setMessage] = useState('')
  const who = (e: Estimate) => customers.find((c) => c.id === e.customerId)?.name ?? e.partyName ?? t('hold.walkIn')
  const phoneOf = (e: Estimate) => customers.find((c) => c.id === e.customerId)?.phone ?? e.partyPhone ?? null
  const { products } = useProducts(shopId)
  // Prices on an estimate include GST: split each line by its product's GST rate (today's rate; typed lines count as 0%).
  const split = (e: Estimate) => {
    const gross = e.lines.reduce((a, l) => a + l.amount, 0)
    const base = e.lines.reduce((a, l) => a + l.amount / (1 + (l.gstRate ?? products.find((p) => p.id === l.productId)?.gstRate ?? 0) / 100), 0)
    return { base: Math.round(base * 100) / 100, gst: Math.round((gross - base) * 100) / 100 }
  }
  // Items whose stock today is less than what the estimate still needs (nothing is set aside for an estimate).
  const short = (e: Estimate) => e.lines.filter((l, i) => {
    const p = l.productId ? products.find((x) => x.id === l.productId) : null
    return p && p.stock < (e.left?.[i] ?? l.quantity)
  }).length
  const daysLeft = (e: Estimate) => Math.round((new Date(`${e.validUntil}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86_400_000)
  const untilText = (e: Estimate) => !live(e) ? day(e.validUntil) : daysLeft(e) < 0 ? t('estList.ended') : daysLeft(e) === 0 ? t('estList.lastDay') : t('estList.daysLeft', { count: daysLeft(e) })
  const stockChip = (e: Estimate) => !live(e) ? <span className="text-muted">—</span> : short(e) === 0
    ? <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-strong">✓ {t('estList.allIn')}</span>
    : <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">{t('estList.short', { count: short(e) })}</span>
  // The same message the estimate page sends, ending with the not-a-bill line.
  const waText = (e: Estimate) => [
    t('estimate.waTitle', { shop: shopName, number: e.number }),
    ...e.lines.map((l) => `• ${l.name} × ${l.quantity} @ ${formatRupees(l.unitPrice)} = ${formatRupees(l.amount)}`),
    t('estimate.waTotal', { total: formatRupees(e.total), until: day(e.validUntil) }),
    `⚠️ ${t('estimate.notInvoice')}`,
  ].join('\n')
  const stateText = (e: Estimate) => state(e) === 'billed' ? t('estList.billed') : t(`estimate.state.${state(e)}`)
  const today = indiaToday()
  const state = (e: Estimate) => e.billId ? 'billed' : e.cancelledAt ? 'cancelled' : e.status === 'partly' ? 'partly' : e.validUntil < today ? 'expired' : 'open'
  const live = (e: Estimate) => ['open', 'expired', 'partly'].includes(state(e))

  const [sending, setSending] = useState<Estimate | null>(null)
  const [quoting, setQuoting] = useState(false)
  const sent = (e: Estimate) => (e.delivered ?? []).reduce((a, q) => a + q, 0)
  const left = (e: Estimate) => e.lines.reduce((a, l, i) => a + Math.max(0, l.quantity - (e.delivered?.[i] ?? 0)), 0)

  async function bill(e: Estimate) {
    if (state(e) === 'expired' && !(await confirmAsk(t('estimate.expiredAsk', { date: day(e.validUntil) })))) return
    // Only what is still to bill comes onto the bill; saving it marks those quantities taken.
    const left = e.left ?? e.lines.map((l) => l.quantity)
    const carry = { ...e, quantities: left, lines: e.lines.map((l, i) => ({ ...l, quantity: left[i] })).filter((l) => l.quantity > 0) }
    try { sessionStorage.setItem(ESTIMATE_KEY, JSON.stringify(carry)) } catch { /* no storage: nothing to carry */ }
    navigate('/bill')
  }
  function again(e: Estimate) {
    try {
      // Today's price for each item (its own old price for a typed line or an item with no price set now).
      const lines = e.lines.map((l) => {
        const now = l.productId ? products.find((p) => p.id === l.productId)?.sellingPrice ?? 0 : 0
        return now > 0 ? { ...l, unitPrice: now } : l
      })
      sessionStorage.setItem('gk-estimate-again', JSON.stringify({ ...e, lines }))
      sessionStorage.setItem('gk-new-estimate', '1')
    } catch { /* no storage: nothing to carry */ }
    navigate('/bill')
  }
  async function cancel(e: Estimate) {
    if (!(await confirmAsk(t('estimate.cancelConfirm', { number: e.number })))) return
    try {
      await api(`/v1/estimates/${e.id}/cancel`, 'POST', {})
      await queryClient.invalidateQueries({ queryKey: [shopId, 'estimates'] })
    } catch (err) {
      setMessage(shownError(err))
    }
  }

  return (
    <div className="flex flex-col gap-3 p-4 pb-24 lg:mx-auto lg:w-full lg:max-w-none">
      <p className="text-sm text-muted">{t('estimate.hint')}</p>
      {quoting
        ? <PaintQuote shopId={shopId} onClose={() => setQuoting(false)} onSaved={async (n) => { setQuoting(false); setMessage(shownDone(t('hwp7.saved', { number: n }))); await queryClient.invalidateQueries({ queryKey: [shopId, 'estimates'] }) }} />
        : (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { try { sessionStorage.setItem('gk-new-estimate', '1') } catch { /* no storage */ } navigate('/bill') }} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{t('estimate.new')}</button>
            {/* The wall-measure paint quote is only for paint, hardware and building-material shops. */}
            {paintShop && <button onClick={() => setQuoting(true)} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>🎨 {t('hwp7.open')}</button>}
          </div>
        )}
      {list.length === 0 && !quoting && (
        <div className="rounded-card bg-white p-4 text-sm">
          <p className="font-semibold">{t('estimate.howTitle')}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
            <li>{t('estimate.how1')}</li>
            <li>{t('estimate.how2')}</li>
            <li>{t('estimate.how3')}</li>
          </ol>
        </div>
      )}
      {list.length > 0 && (
        <div className="hidden lg:block">
          <DataTable label={t('estimate.link')} rows={list} rowKey={(e) => e.id} download="estimates" defaultSort={{ key: 'no', dir: -1 }}
            onRowClick={(e) => navigate(`/print/estimate/${e.id}`)}
            columns={[
              { key: 'no', header: t('estList.no'), width: 'w-20', sortValue: (e) => e.number, render: (e) => <b>#{e.number}</b>, csv: (e) => e.number },
              { key: 'date', header: t('cashTable.date'), width: 'w-28', sortValue: (e) => e.createdAt, render: (e) => day(e.createdAt), csv: (e) => e.createdAt.slice(0, 10) },
              { key: 'who', header: t('estList.who'), sortValue: (e) => who(e), filter: { kind: 'text', value: (e) => `${who(e)} ${phoneOf(e) ?? ''}` },
                render: (e) => <span className="flex flex-col"><span>{who(e)}</span>{phoneOf(e) && <span className="text-xs text-muted">{phoneOf(e)}</span>}</span>, csv: (e) => `${who(e)}${phoneOf(e) ? ` ${phoneOf(e)}` : ''}` },
              { key: 'site', header: t('estList.site'), sortValue: (e) => e.site ?? '', filter: { kind: 'text', value: (e) => e.site ?? '' }, render: (e) => e.site ?? <span className="text-muted">—</span>, csv: (e) => e.site ?? '' },
              { key: 'items', header: t('estList.items'), align: 'right', width: 'w-20', sortValue: (e) => e.lines.length, render: (e) => e.lines.length, csv: (e) => e.lines.length },
              { key: 'base', header: t('estList.base'), align: 'right', width: 'w-28', sortValue: (e) => split(e).base, render: (e) => formatRupees(split(e).base), csv: (e) => split(e).base },
              { key: 'gst', header: 'GST', align: 'right', width: 'w-24', sortValue: (e) => split(e).gst, render: (e) => formatRupees(split(e).gst), csv: (e) => split(e).gst },
              { key: 'total', header: t('estList.total'), align: 'right', width: 'w-32', sortValue: (e) => e.total, render: (e) => <b>{formatRupees(e.total)}</b>, csv: (e) => e.total },
              { key: 'stock', header: t('estList.stock'), width: 'w-32', sortValue: (e) => live(e) ? short(e) : -1, render: stockChip, csv: (e) => live(e) ? short(e) : '' },
              { key: 'until', header: t('estList.until'), width: 'w-28', sortValue: (e) => e.validUntil, render: (e) => <span className={live(e) && daysLeft(e) < 0 ? 'text-due' : ''}>{untilText(e)}</span>, csv: (e) => e.validUntil },
              { key: 'state', header: t('estList.state'), width: 'w-32', sortValue: (e) => state(e),
                filter: { kind: 'select', value: (e) => state(e), options: (['open', 'partly', 'expired', 'billed', 'cancelled'] as const).map((st) => ({ value: st, label: st === 'billed' ? t('estList.billed') : t(`estimate.state.${st}`) })) },
                render: (e) => <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${state(e) === 'open' ? 'bg-brand-soft text-brand-strong' : state(e) === 'partly' ? 'bg-blue-50 text-blue-800' : 'bg-[#f1f5f4] text-muted'}`}>{stateText(e)}</span>, csv: (e) => stateText(e) },
              { key: 'act', header: '', width: 'w-48', render: (e) => !live(e) || state(e) === 'expired' ? (
                <span className="flex justify-end gap-3" onClick={(ev) => ev.stopPropagation()}>
                  <button onClick={() => again(e)} className="text-xs font-semibold text-brand underline">↻ {t('estList.again')}</button>
                  {state(e) === 'expired' && <button onClick={() => void cancel(e)} className={`min-h-9 text-xs ${btn.dangerOutline}`}>{t('estimate.cancel')}</button>}
                </span>) : live(e) ? (
                <span className="flex justify-end gap-3" onClick={(ev) => ev.stopPropagation()}>
                  <button onClick={() => void bill(e)} className="text-xs font-semibold text-brand underline">{t('estimate.makeBill')}</button>
                  <a href={whatsAppLink(phoneOf(e), waText(e))} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#128c4a] underline">WhatsApp</a>
                  {e.customerId && left(e) > 0 && <button onClick={() => setSending(e)} className="text-xs font-semibold text-brand underline">{t('hwp6.send')}</button>}
                  {state(e) !== 'partly' && <button onClick={() => void cancel(e)} className={`min-h-9 text-xs ${btn.dangerOutline}`}>{t('estimate.cancel')}</button>}
                </span>) : null },
            ]} />
        </div>
      )}
      {sending && <ChallanSheet estimate={sending} onClose={() => setSending(null)} onSent={async () => { setSending(null); setMessage(shownDone(t('hwp6.sent'))); await queryClient.invalidateQueries({ queryKey: [shopId] }) }} />}
      {message && <p className="rounded-xl bg-brand-soft p-3 text-sm font-semibold text-brand-deep">{message}</p>}
      {list.map((e) => (
        <section key={e.id} className="flex flex-col gap-1 rounded-card bg-white p-4 text-sm lg:hidden">
          <p className="flex items-center justify-between gap-2">
            <b className="text-base">#{e.number} · {who(e)}</b>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${state(e) === 'open' ? 'bg-brand-soft text-brand-strong' : state(e) === 'partly' ? 'bg-blue-50 text-blue-800' : 'bg-[#f1f5f4] text-muted'}`}>{stateText(e)}</span>
          </p>
          {e.site && <p className="text-sm text-muted">🏗 {e.site}</p>}
          {phoneOf(e) && <p className="text-xs text-muted">📞 {phoneOf(e)}</p>}
          <p className="mt-1"><b className="text-lg">{formatRupees(e.total)}</b>{chargesGst && <span className="text-xs text-muted"> {t('estList.withGst')}</span>}</p>
          {chargesGst && <p className="text-xs text-muted">{t('estList.splitLine', { base: formatRupees(split(e).base), gst: formatRupees(split(e).gst) })}</p>}
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted">{t('estList.itemsCount', { count: e.lines.length })} · {stockChip(e)} · {day(e.createdAt)} · <span className={live(e) && daysLeft(e) < 0 ? 'text-due' : ''}>{untilText(e)}</span></p>
          {state(e) === 'partly' && <p className="text-xs font-semibold text-blue-800">{t('estimatePart.leftLine', { amount: formatRupees(e.leftAmount ?? 0), lines: e.lines.map((l, i) => (e.left?.[i] ?? 0) > 0 ? `${l.name} ${e.left?.[i]}` : null).filter(Boolean).join(', ') })}</p>}
          {sent(e) > 0 && <p className="text-xs font-semibold text-brand-strong">🚚 {left(e) > 0 ? t('hwp6.partly', { lines: e.lines.map((l, i) => `${l.name} ${e.delivered?.[i] ?? 0}/${l.quantity}`).join(' · ') }) : t('hwp6.all')}</p>}
          <div className="flex flex-wrap gap-3">
            <button onClick={() => navigate(`/print/estimate/${e.id}`)} className="min-h-11 font-semibold text-brand">{t('estimate.print')}</button>
            {live(e) && <button onClick={() => void bill(e)} className="min-h-11 font-semibold text-brand">{t('estimate.makeBill')}</button>}
            {(state(e) === 'expired' || state(e) === 'cancelled' || state(e) === 'billed') && <button onClick={() => again(e)} className="min-h-11 font-semibold text-brand">↻ {t('estList.again')}</button>}
            {live(e) && <a href={whatsAppLink(phoneOf(e), waText(e))} target="_blank" rel="noreferrer" className="flex min-h-11 items-center font-semibold text-[#128c4a]">WhatsApp</a>}
            {live(e) && e.customerId && left(e) > 0 && <button onClick={() => setSending(e)} className="min-h-11 font-semibold text-brand">{t('hwp6.send')}</button>}
            {(state(e) === 'open' || state(e) === 'expired') && <button onClick={() => void cancel(e)} className={`min-h-11 ${btn.dangerOutline}`}>{t('estimate.cancel')}</button>}
          </div>
        </section>
      ))}
      {list.length >= take && take < 1000 && (
        <button onClick={() => setTake((n) => n + 100)} className={`min-h-11 self-center rounded-xl px-4 ${btn.outline}`}>{t('estList.older')}</button>
      )}
    </div>
  )
}

/** The estimate on paper: plainly not a tax invoice, with how long the prices hold. */
export function EstimatePrint({ shopId, shopName, id }: { shopId: string; shopName: string; id: string }) {
  const { t } = useTranslation()
  const estimate = useQuery({ queryKey: [shopId, 'estimate', id], queryFn: () => api<Estimate>(`/v1/estimates/${id}`), retry: false })
  const [heading, setHeading] = useState<'estimate' | 'quotation' | 'proforma'>('estimate')
  const proforma = heading === 'proforma'
  const { products } = useProducts(shopId)
  const e = estimate.data
  const { customers } = useCustomers(shopId)
  // The shop's logo, print style, terms and signature, as on its bills.
  const { look, logo, company } = useCompany()
  if (estimate.isError) return <NotFound text={t('hwp2.estimateMissing')} back="/estimates" />
  if (!e) return <p className="p-6">…</p>
  const party = customers.find((c) => c.id === e.customerId)
  const notBill = heading === 'estimate' ? t('estimate.notInvoice') : t('estimatePart.notInvoice', { what: t(`estimatePart.headings.${heading}`) })
  const share = [
    t('estimate.waTitle', { shop: shopName, number: e.number }),
    ...e.lines.map((l) => `• ${l.name} × ${l.quantity} @ ${formatRupees(l.unitPrice)} = ${formatRupees(l.amount)}`),
    t('estimate.waTotal', { total: formatRupees(e.total), until: day(e.validUntil) }),
    `⚠️ ${notBill}`,
  ].join('\n')
  const name = party?.name ?? e.partyName
  const sameUnit = e.lines.every((l) => l.unit === e.lines[0]?.unit)
  // A proforma invoice: the same offer, headed as one, with the GST included in the prices shown per rate.
  const gstOf = (l: (typeof e.lines)[number]) => l.gstRate ?? (l.productId ? products.find((p) => p.id === l.productId)?.gstRate ?? null : null)
  const byRate = new Map<number, number>()
  for (const l of e.lines) { const r = gstOf(l); if (r) byRate.set(r, (byRate.get(r) ?? 0) + l.amount) }
  const totalQty = Math.round(e.lines.reduce((s, l) => s + l.quantity, 0) * 1000) / 1000
  // The same paper layout as a bill: who it is for and its details, the item table with a totals row, amount in words.
  return (
    <Page title={shopName} subtitle={proforma ? t('proforma.title', { number: e.number }) : heading === 'quotation' ? t('estimatePart.quotationTitle', { number: e.number }) : t('estimate.printTitle', { number: e.number })} shareText={share} phone={party?.phone ?? e.partyPhone ?? null}
      pdfName={`${proforma ? 'proforma' : 'estimate'}-${e.number}`}
      receipt={() => [
        { text: shopName, bold: true, align: 'center' },
        { text: proforma ? t('proforma.title', { number: e.number }) : heading === 'quotation' ? t('estimatePart.quotationTitle', { number: e.number }) : t('estimate.printTitle', { number: e.number }), bold: true, align: 'center' },
        { text: day(e.createdAt), align: 'center' },
        ...(name ? [{ text: `${name}${party?.phone ? ` ${party.phone}` : ''}` }] : []),
        { rule: true },
        ...e.lines.flatMap((l) => [{ text: l.name, bold: true }, ...detailLines(l.description, t).map((text) => ({ text })), { left: `${l.quantity} × ${formatRupees(l.unitPrice)}`, right: formatRupees(l.amount) }]),
        { rule: true },
        { left: t('total'), right: formatRupees(e.total), bold: true, big: true },
        { text: t('estimate.waTotal', { total: formatRupees(e.total), until: day(e.validUntil) }) },
        { rule: true },
        { text: notBill, bold: true, align: 'center' },
      ]}
      logo={logo} details={<CompanyLines company={company} t={t} />} theme={look?.theme}>
      {/* Print it headed as an estimate, a quotation or a proforma invoice (BUSY's document design). */}
      <div role="radiogroup" aria-label={t('estimatePart.heading')} className="mb-2 flex flex-wrap gap-2 text-sm print:hidden">
        {(['estimate', 'quotation', 'proforma'] as const).map((h) => (
          <button key={h} role="radio" aria-checked={heading === h} onClick={() => setHeading(h)}
            className={`min-h-9 rounded-full px-3 font-semibold ${heading === h ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{t(`estimatePart.headings.${h}`)}</button>
        ))}
      </div>
      <div className="bill-parties mb-3 grid grid-cols-2 gap-4 text-sm">
        <div className="flex flex-col">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-600">{t('print.billToHead')}</span>
          {name || party?.phone ? <>
            {name && <span className="text-base font-bold">{name}</span>}
            {party?.phone && <span>{party.phone}</span>}
          </> : <span>{t('print.walkIn')}</span>}
        </div>
        <div className="bill-details flex flex-col text-right">
          <span className="text-xs font-bold uppercase tracking-wide text-gray-600">{t('print.detailsHead')}</span>
          <span className="text-base font-bold">{heading === 'estimate' ? t('estimate.number', { number: e.number }) : `${t(`estimatePart.headings.${heading}`)} #${e.number}`}</span>
          <span>{day(e.createdAt)}</span>
          <span>{t('estimate.valid', { until: day(e.validUntil) })}</span>
        </div>
      </div>
      <table className="bill-lines w-full border-collapse text-[15px]">
        <thead>
          <tr className="bill-head border-b border-black text-left">
            <th className="a4-only w-8 py-1.5">#</th>
            <th className="cell-item py-1.5">{t('print.item')}</th>
            <th className="text-right">{t('print.qty')}</th>
            <th className="cell-rate text-right">{t('print.rate')}</th>
            <th className="text-right">{t('print.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {e.lines.map((l, i) => (
            <tr key={i} className="border-b border-gray-300 align-top">
              <td className="a4-only py-1.5 text-gray-600">{i + 1}</td>
              <td className="cell-item py-1.5 pr-2">{l.name}<LineDetails text={l.description} t={t} /></td>
              <td className="py-1.5 text-right whitespace-nowrap">{l.quantity} {t(`units.${l.unit}`, { count: l.quantity })}</td>
              <td className="cell-rate py-1.5 text-right whitespace-nowrap">{formatRupees(l.unitPrice)}</td>
              <td className="py-1.5 text-right whitespace-nowrap">{formatRupees(l.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-b-2 border-black font-bold">
            <td className="a4-only" />
            <td className="cell-item py-1.5">{t('print.total')}</td>
            <td className="py-1.5 text-right whitespace-nowrap">{sameUnit && e.lines.length > 0 ? `${totalQty} ${t(`units.${e.lines[0].unit}`, { count: totalQty })}` : ''}</td>
            <td className="cell-rate" />
            <td className="py-1.5 text-right whitespace-nowrap">{formatRupees(e.total)}</td>
          </tr>
        </tfoot>
      </table>
      {proforma && byRate.size > 0 && (
        <table className="mt-2 w-full border-collapse text-sm">
          <thead><tr className="border-b border-black text-left"><th>{t('proforma.rate')}</th><th className="text-right">{t('proforma.taxable')}</th><th className="text-right">{t('proforma.gst')}</th></tr></thead>
          <tbody>
            {[...byRate.entries()].sort((a, b) => a[0] - b[0]).map(([rate, gross]) => {
              const taxable = Math.round((gross / (1 + rate / 100)) * 100) / 100
              return <tr key={rate} className="border-b border-gray-300"><td className="py-1">{rate}%</td><td className="text-right">{formatRupees(taxable)}</td><td className="text-right">{formatRupees(Math.round((gross - taxable) * 100) / 100)}</td></tr>
            })}
          </tbody>
        </table>
      )}
      {proforma && <p className="mt-2 text-xs text-gray-600">{t('proforma.note', { until: day(e.validUntil) })}</p>}
      <div className="bill-sums mt-4 grid grid-cols-2 items-start gap-4">
        <div className="rounded-md bg-gray-100 p-2 text-sm">
          <p className="font-semibold">{t('print.inWords')}</p>
          <p>{rupeesInWords(e.total)}</p>
        </div>
        <div className="flex flex-col gap-1">
          <p className="print-total flex justify-between rounded-md bg-[#e6f2f0] px-2 py-1 text-xl font-extrabold"><span>{t('print.total')}</span><span>{formatRupees(e.total)}</span></p>
        </div>
      </div>
      {e.note && <p className="mt-3 text-sm">{e.note}</p>}
      {look?.terms && (
        <div className="mt-4 text-xs">
          <p className="font-bold">{t('print.terms')}</p>
          <p className="whitespace-pre-line">{look.terms}</p>
        </div>
      )}
      {look?.signature && (
        <div className="mt-6 flex flex-col items-end text-sm">
          <p>{t('print.forShop', { shop: shopName })}</p>
          <img src={look.signature} alt="" className="my-1 h-14 max-w-48 object-contain" />
          <p>{t('print.signatory')}</p>
        </div>
      )}
      <p className="mt-4 text-center text-sm font-semibold text-gray-700">{notBill}</p>
    </Page>
  )
}

/**
 * Send part or all of an estimate on a delivery challan: how much of each line goes now (what is left, to start), the
 * site and the vehicle. Stock leaves at once; the challans become one invoice later from the customer's page.
 */
export function ChallanSheet({ estimate, saleOrderId, onClose, onSent }: { estimate: Estimate; saleOrderId?: string; onClose: () => void; onSent: () => Promise<void> }) {
  const { t } = useTranslation()
  useBackToClose(true, onClose)
  const leftOf = (i: number) => Math.max(0, estimate.lines[i].quantity - (estimate.delivered?.[i] ?? 0))
  const [qty, setQty] = useState(estimate.lines.map((_, i) => String(leftOf(i))))
  const [site, setSite] = useState('')
  const [vehicle, setVehicle] = useState('')
  const [error, setError] = useState('')
  const lines = estimate.lines.map((l, i) => ({ ...l, quantity: Number(qty[i]) || 0 })).filter((l) => l.quantity > 0)
  const bad = estimate.lines.some((_, i) => (Number(qty[i]) || 0) > leftOf(i))
  async function send() {
    setError('')
    try {
      await api('/v1/challans', 'POST', {
        id: crypto.randomUUID(), customerId: estimate.customerId, ...(saleOrderId ? { saleOrderId } : { estimateId: estimate.id }), site: site.trim() || null, vehicleNumber: vehicle.trim() || null,
        lines: lines.map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity, unit: l.unit, unitPrice: l.unitPrice })),
      })
      await onSent()
    } catch (e) {
      setError(shownError(e))
    }
  }
  return (
    <div role="dialog" aria-modal="true" aria-label={saleOrderId ? `${t('hwp6.send')} · ${t('saleOrder.number', { number: estimate.number })}` : t('hwp6.title', { number: estimate.number })} className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-3xl bg-white p-4 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold">{saleOrderId ? `${t('hwp6.send')} · ${t('saleOrder.number', { number: estimate.number })}` : t('hwp6.title', { number: estimate.number })}</h2>
        <p className="text-xs text-muted">{t('hwp6.hint')}</p>
        {estimate.lines.map((l, i) => (
          <label key={i} className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 flex-1"><b>{l.name}</b><span className="block text-xs text-muted">{t('hwp6.leftOf', { left: leftOf(i), total: l.quantity })}</span></span>
            <input value={qty[i]} onChange={(e) => setQty(qty.map((q, k) => (k === i ? e.target.value.replace(/[^\d.]/g, '') : q)))} inputMode="decimal" aria-label={l.name}
              className={`h-11 w-24 rounded-xl border px-3 text-right ${(Number(qty[i]) || 0) > leftOf(i) ? 'border-due' : 'border-line'}`} />
          </label>
        ))}
        <input value={site} onChange={(e) => setSite(e.target.value)} maxLength={80} placeholder={t('trade.site')} aria-label={t('trade.site')} className="h-11 rounded-xl border border-line px-3" />
        <input value={vehicle} onChange={(e) => setVehicle(e.target.value)} maxLength={15} placeholder={t('trade.vehicle')} aria-label={t('trade.vehicle')} className="h-11 rounded-xl border border-line px-3" />
        {error && <p role="alert" className="text-sm text-due">{error}</p>}
        <div className="flex gap-2">
          <button onClick={onClose} className={`h-12 flex-1 rounded-xl ${btn.outline}`}>{t('cancel')}</button>
          <button disabled={lines.length === 0 || bad} onClick={() => void send()} className={`h-12 flex-1 rounded-xl ${btn.solid}`}>{t('hwp6.sendNow')}</button>
        </div>
      </div>
    </div>
  )
}
