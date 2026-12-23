import { useTranslation } from 'react-i18next'
import { formatRupees } from '../lib/format'
import { rupeesInWords } from '../lib/inWords'
import { panFromGstin, stateLabel } from '../lib/states'
import type { BillView } from '../lib/types'

type Bill = BillView['bill']
type Line = Bill['lines'][number]
const round = (n: number) => Math.round(n * 100) / 100
const money = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** A line's value before GST and its tax, from what was stored when billed, else worked out (prices include GST). */
function split(l: Line, gstin: boolean, igst: boolean) {
  if (!gstin || l.gstRate == null) return { taxable: l.amount, cgst: 0, sgst: 0, igst: 0 }
  if (l.taxableValue != null) return { taxable: l.taxableValue, cgst: l.cgst ?? 0, sgst: l.sgst ?? 0, igst: l.igst ?? 0 }
  const taxable = round(l.amount / (1 + l.gstRate / 100))
  const tax = round(l.amount - taxable)
  return igst ? { taxable, cgst: 0, sgst: 0, igst: tax } : { taxable, cgst: round(tax / 2), sgst: round(tax - round(tax / 2)), igst: 0 }
}

/**
 * The boxed GST tax invoice dealers and their buyers know from Tally: seller, consignee and buyer blocks with GSTIN and
 * state, the invoice details box, items with HSN and rate before tax, CGST/SGST (or IGST) inside the table, an HSN-wise
 * tax summary, amount and tax in words, declaration, and the signatory and customer seal boxes.
 */
export function TallyInvoice({ shopName, bill, customerName, phone, title, copy, gst, igst, logo, signature, terms, when, pan, bisNo, fssaiNo, accent }: {
  shopName: string; bill: Bill; customerName: string | null; phone: string | null; title: string; copy: string | null
  gst: { rate: number; taxable: number; cgst: number; sgst: number; igst: number }[]; igst: boolean
  logo: string | null; signature: string | null; terms: string | null; when: string; pan: string | null; bisNo: string | null; fssaiNo?: string | null; accent?: string | null
}) {
  const { t } = useTranslation()
  const gstin = !!bill.gstin && !bill.billOfSupply
  const rows = bill.lines.map((l) => ({ l, ...split(l, gstin, igst) }))
  const taxable = round(rows.reduce((s, r) => s + r.taxable, 0))
  const cgst = round(rows.reduce((s, r) => s + r.cgst, 0))
  const sgst = round(rows.reduce((s, r) => s + r.sgst, 0))
  const igstSum = round(rows.reduce((s, r) => s + r.igst, 0))
  const tax = round(cgst + sgst + igstSum)
  const roundOff = round(bill.total - taxable - tax)
  // HSN-wise summary: one row per HSN code and rate.
  const byHsn = new Map<string, { hsn: string; rate: number; taxable: number; cgst: number; sgst: number; igst: number }>()
  for (const r of rows) {
    if (!gstin || r.l.gstRate == null) continue
    const key = `${r.l.hsnCode ?? ''}|${r.l.gstRate}`
    const h = byHsn.get(key) ?? { hsn: r.l.hsnCode ?? '—', rate: r.l.gstRate, taxable: 0, cgst: 0, sgst: 0, igst: 0 }
    h.taxable += r.taxable; h.cgst += r.cgst; h.sgst += r.sgst; h.igst += r.igst
    byHsn.set(key, h)
  }
  const pos = stateLabel(bill.placeOfSupply)
  const payment = (bill.payments?.length ?? 0) > 0 ? bill.payments!.filter((p) => p.amount > 0).map((p) => t(p.mode)).join(', ') : bill.paymentMode ? t(bill.paymentMode) : ''
  const payTerms = [payment, ...(bill.cheques ?? []).map((c) => `${t(`cheques.onBill.${c.status}`)}${c.chequeNo ? ` ${c.chequeNo}` : ''}`), bill.onKhata > 0 ? `${t('print.onKhata')} ${formatRupees(bill.onKhata)}` : ''].filter(Boolean).join(' · ')
  const cell = 'border border-black px-1.5 py-1 align-top'
  const party = (head: string) => (
    <div className={`${cell} border-t-0 text-sm`}>
      <p className="text-xs text-gray-700">{head}</p>
      <p className="font-bold">{customerName ?? t('print.walkIn')}</p>
      {bill.buyerAddress && <p data-part="buyer" className="whitespace-pre-line">{bill.buyerAddress}</p>}
      {phone && <p data-part="buyer">{phone}</p>}
      {bill.buyerGstin && <p>GSTIN/UIN: {bill.buyerGstin}</p>}
      {pos && <p>{t('billFormat.stateCode')}: {pos}</p>}
    </div>
  )
  const detail = (label: string, value: string | null | undefined) => (
    <div className="border-b border-l border-black px-1.5 py-1 text-sm"><p className="text-xs text-gray-700">{label}</p><p className="min-h-5 font-bold">{value ?? ''}</p></div>
  )
  return (
    <div className="tally-invoice text-black">
      <div className="mb-1 flex items-end justify-between">
        <span className="flex-1" />
        <h1 className="whitespace-nowrap text-center text-lg font-extrabold" style={accent ? { color: accent } : undefined}>{title}</h1>
        <span className="flex-1 text-right text-xs font-bold italic">{copy}</span>
      </div>
      {bill.cancelledAt && <p className="mb-1 border-2 border-black p-1 text-center font-extrabold">{t('print.cancelled')}{bill.cancelReason && ` · ${bill.cancelReason}`}</p>}
      <div className="grid grid-cols-2 border border-black">
        <div className="flex flex-col">
          <div className="flex gap-2 border-b border-black px-1.5 py-1 text-sm">
            {logo && <img src={logo} alt="" className="h-14 w-14 shrink-0 object-contain" />}
            <div>
              <p className="text-base font-extrabold" style={accent ? { color: accent } : undefined}>{shopName}</p>
              {bill.shopAddress && <p data-part="address" className="whitespace-pre-line">{bill.shopAddress}</p>}
              {bill.gstin && <p>GSTIN/UIN: {bill.gstin}</p>}
              {bill.drugLicence && <p>{bill.drugLicence}</p>}
              {(pan ?? panFromGstin(bill.gstin)) && <p data-part="ids">PAN: {pan ?? panFromGstin(bill.gstin)}</p>}
              {bisNo && <p data-part="ids">BIS: {bisNo}</p>}
              {fssaiNo && <p data-part="ids">FSSAI: {fssaiNo}</p>}
              {bill.gstin && <p>{t('billFormat.stateCode')}: {stateLabel(bill.gstin.slice(0, 2)) ?? bill.gstin.slice(0, 2)}, Code: {bill.gstin.slice(0, 2)}</p>}
            </div>
          </div>
          {party(t('billFormat.consignee'))}
          {party(t('billFormat.buyer'))}
        </div>
        <div className="grid grid-cols-2 content-start">
          {detail(t('billFormat.invoiceNo'), bill.billNo)}
          {detail(t('billFormat.dated'), when)}
          {detail(t('billFormat.payment'), payTerms)}
          {detail(t('pos.print'), pos)}
          {detail(t('billFormat.vehicle'), bill.vehicleNumber)}
          {detail(t('billFormat.destination'), bill.site)}
          {bill.fields?.map((f) => <div key={f.label} className="contents">{detail(f.label, f.value)}</div>)}
        </div>
      </div>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-center text-xs">
            <th className={`${cell} border-t-0 w-7`}>{t('billFormat.sl')}</th>
            <th className={`${cell} border-t-0`}>{t('billFormat.description')}</th>
            <th className={`${cell} border-t-0`}>{t('billFormat.hsn')}</th>
            {gstin && <th className={`${cell} border-t-0`}>{t('billFormat.gstRate')}</th>}
            <th className={`${cell} border-t-0`}>{t('billFormat.quantity')}</th>
            <th className={`${cell} border-t-0`}>{t('billFormat.rate')}</th>
            <th className={`${cell} border-t-0`}>{t('billFormat.per')}</th>
            <th className={`${cell} border-t-0`}>{t('billFormat.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ l, taxable: value }, i) => (
            <tr key={i}>
              <td className={`${cell} text-center`}>{i + 1}</td>
              <td className={cell}><b>{l.printName ?? l.name}</b>{l.batch && <span className="block text-xs">{l.batch.startsWith('S/N') ? l.batch : `Batch ${l.batch}`}</span>}</td>
              <td className={`${cell} text-center`}>{l.hsnCode ?? ''}</td>
              {gstin && <td className={`${cell} text-center`}>{l.gstRate != null ? `${l.gstRate}%` : ''}</td>}
              <td className={`${cell} text-right whitespace-nowrap font-bold`}>{l.quantity} {t(`units.${l.unit}`, { count: l.quantity })}</td>
              <td className={`${cell} text-right`}>{money(l.quantity ? round(value / l.quantity) : value)}</td>
              <td className={`${cell} text-center`}>{t(`units.${l.unit}`, { count: 1 })}</td>
              <td className={`${cell} text-right font-bold`}>{money(value)}</td>
            </tr>
          ))}
          {gstin && (igst ? [[t('billFormat.integrated'), igstSum]] : [[`CGST`, cgst], [`SGST`, sgst]]).map(([label, v]) => (
            <tr key={label as string}>
              <td className={cell} /><td className={`${cell} text-right font-bold italic`}>{label}</td>
              <td className={cell} /><td className={cell} /><td className={cell} /><td className={cell} /><td className={cell} />
              <td className={`${cell} text-right font-bold`}>{money(v as number)}</td>
            </tr>
          ))}
          {roundOff !== 0 && (
            <tr>
              <td className={cell} /><td className={`${cell} text-right italic`}>{t('billFormat.roundOff')}</td>
              <td className={cell} />{gstin && <td className={cell} />}<td className={cell} /><td className={cell} /><td className={cell} />
              <td className={`${cell} text-right`}>{money(roundOff)}</td>
            </tr>
          )}
          <tr className="font-extrabold">
            <td className={cell} /><td className={`${cell} text-right`}>{t('billFormat.total')}</td>
            <td className={cell} />{gstin && <td className={cell} />}
            <td className={`${cell} text-right whitespace-nowrap`}>{bill.lines.every((l) => l.unit === bill.lines[0]?.unit) && bill.lines.length > 0 ? `${round(bill.lines.reduce((s, l) => s + l.quantity, 0))} ${t(`units.${bill.lines[0].unit}`, { count: 2 })}` : ''}</td>
            <td className={cell} /><td className={cell} />
            <td className={`${cell} text-right text-base`}>₹ {money(bill.total)}</td>
          </tr>
        </tbody>
      </table>
      <div data-part="words" className="border border-t-0 border-black px-1.5 py-1 text-sm">
        <p className="text-xs">{t('billFormat.chargeable')}</p>
        <p className="font-bold">{rupeesInWords(bill.total)}</p>
      </div>
      {gstin && byHsn.size > 0 && (
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="text-center">
              <th className={`${cell} border-t-0`} rowSpan={2}>{t('billFormat.hsn')}</th>
              <th className={`${cell} border-t-0`} rowSpan={2}>{t('billFormat.taxable')}</th>
              {igst ? <th className={`${cell} border-t-0`} colSpan={2}>{t('billFormat.integrated')}</th> : <>
                <th className={`${cell} border-t-0`} colSpan={2}>{t('billFormat.central')}</th>
                <th className={`${cell} border-t-0`} colSpan={2}>{t('billFormat.state')}</th></>}
              <th className={`${cell} border-t-0`} rowSpan={2}>{t('billFormat.totalTax')}</th>
            </tr>
            <tr className="text-center">
              {(igst ? [1] : [1, 2]).map((k) => <th key={k} className="contents"><span className={`${cell} table-cell`}>{t('billFormat.rateCol')}</span><span className={`${cell} table-cell`}>{t('billFormat.amount')}</span></th>)}
            </tr>
          </thead>
          <tbody>
            {[...byHsn.values()].map((h) => (
              <tr key={`${h.hsn}${h.rate}`} className="text-right">
                <td className={`${cell} text-left`}>{h.hsn}</td>
                <td className={cell}>{money(h.taxable)}</td>
                {igst ? <><td className={cell}>{h.rate}%</td><td className={cell}>{money(h.igst)}</td></> : <>
                  <td className={cell}>{h.rate / 2}%</td><td className={cell}>{money(h.cgst)}</td>
                  <td className={cell}>{h.rate / 2}%</td><td className={cell}>{money(h.sgst)}</td></>}
                <td className={cell}>{money(h.cgst + h.sgst + h.igst)}</td>
              </tr>
            ))}
            <tr className="text-right font-bold">
              <td className={`${cell} text-left`}>{t('billFormat.total')}</td>
              <td className={cell}>{money(taxable)}</td>
              {igst ? <><td className={cell} /><td className={cell}>{money(igstSum)}</td></> : <>
                <td className={cell} /><td className={cell}>{money(cgst)}</td><td className={cell} /><td className={cell}>{money(sgst)}</td></>}
              <td className={cell}>{money(tax)}</td>
            </tr>
          </tbody>
        </table>
      )}
      {gstin && tax > 0 && (
        <div className="border border-t-0 border-black px-1.5 py-1 text-sm">
          <span className="text-xs">{t('billFormat.taxWords')}: </span><b>{rupeesInWords(tax)}</b>
        </div>
      )}
      <div className="grid grid-cols-2 border border-t-0 border-black text-sm">
        <div className="px-1.5 py-1">
          {terms && <p className="mb-1 whitespace-pre-line text-xs">{terms}</p>}
          <p className="text-xs font-bold underline">{t('billFormat.declaration')}</p>
          <p className="text-xs">{t('billFormat.declarationText')}</p>
          {gstin && <p className="mt-1 text-xs">{t('print.reverseCharge')}</p>}
        </div>
        <div className="flex flex-col items-end border-l border-black px-1.5 py-1">
          <p className="font-bold">{t('print.forShop', { shop: shopName })}</p>
          {signature ? <img src={signature} alt="" className="my-1 h-12 max-w-44 object-contain" /> : <div className="h-12" />}
          <p className="text-xs">{t('print.signatory')}</p>
        </div>
      </div>
      <div data-part="customerSign" className="grid grid-cols-2 border border-t-0 border-black text-xs">
        <div className="h-14 px-1.5 py-1">{t('billFormat.seal')}</div>
        <div className="border-l border-black" />
      </div>
      <p className="mt-1 text-center text-xs">{t('billFormat.computer')}</p>
      {gst.length === 0 && null}
    </div>
  )
}
