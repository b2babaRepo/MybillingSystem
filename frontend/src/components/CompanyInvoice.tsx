import { useTranslation } from 'react-i18next'
import { companyOf } from '../lib/company'
import { formatRupees } from '../lib/format'
import { rupeesInWords } from '../lib/inWords'
import { invoiceSums, money, round, type InvoiceLine } from '../lib/invoiceSums'
import { keyDetail } from '../lib/itemDetails'
import { karat, type JewelleryBill } from '../lib/jewellery'
import { inPacks } from '../lib/packs'
import { stateLabel } from '../lib/states'
import type { BillView } from '../lib/types'
import { BillCommentLine, CompanyLines, LineDetails } from './CompanyLines'

type Bill = BillView['bill']
const cell = 'border-r border-black px-1.5 py-1 align-top last:border-r-0'

/**
 * The company invoice a dealer hands over: logo, name, address, contact, email, GSTIN and PAN on the left, the invoice's
 * details boxed on the right, one ruled item table with rates before tax and the tax added under it, the HSN-wise tax,
 * and the bank details, terms and signature at the foot.
 */
export function CompanyInvoice({ shopName, bill, customerName, phone, title, copy, igst, logo, signature, terms, jewel, paid, due, against, accent }: {
  shopName: string; bill: Bill; customerName: string | null; phone: string | null; title: string; copy: string | null; igst: boolean
  logo: string | null; signature: string | null; terms: string | null; jewel: JewelleryBill | undefined
  /** What came in, part by part (old gold and cheques too), and what is still due. */
  paid: { label: string; amount: number; kind?: string }[]; due: number; against: string; accent?: string | null
}) {
  const { t } = useTranslation()
  const { gstin, rows, taxable, cgst, sgst, igstSum, tax, roundOff, byHsn } = invoiceSums(bill, igst)
  const look = bill.print
  const key = keyDetail(bill.lines)
  const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB').replace(/\//g, '-')
  const modes = (bill.payments?.length ?? 0) > 0 ? bill.payments!.filter((p) => p.amount > 0).map((p) => t(p.mode)) : bill.paidAmount > 0 && bill.paymentMode ? [t(bill.paymentMode)] : []
  const ways = [...modes, ...(bill.cheques?.length ? [t('cheque')] : []), ...(due > 0 ? [t('billFormat.credit')] : [])]
  // Only the boxes with something in them: a mobile bill has its IMEI here, a tractor bill its chassis number.
  const boxes = ([
    [t('billFormat.invoiceNo'), bill.billNo],
    [t('billFormat.dated'), day(bill.occurredAt)],
    [t('billFormat.payment'), [...new Set(ways)].join(', ')],
    [key ? t(`itemDetail.f.${key.field}`) : '', key && `${key.value}${key.more ? ` +${key.more}` : ''}`],
    [t('billFormat.vehicle'), bill.vehicleNumber],
    [t('pos.print'), gstin ? stateLabel(bill.placeOfSupply) : null],
    [t('billFormat.destination'), bill.site],
    [t('print.dueBy'), bill.dueOn && due > 0 ? day(bill.dueOn) : null],
    [t('billFormat.estimate'), against],
    ...(bill.fields ?? []).map((f) => [f.label, f.value]),
    [t('roll.counter'), bill.counter],
  ] as [string, string | null | undefined][]).filter(([, value]) => value)
  if (boxes.length % 2) boxes.push(['', ''])

  const notes = (l: InvoiceLine, i: number) => {
    const j = jewel?.lines[i]
    return [
      l.batch && (l.batch.startsWith('S/N') ? l.batch : `Batch ${l.batch}`),
      l.freeQuantity && t('freeQty.shown', { n: l.freeQuantity }),
      l.bags && `${inPacks(l.bags, l.unit, t, l.packUnit)} @ ${formatRupees(round(l.amount / l.bags))}`,
      l.size && l.pieces && t('ply.printed', { pieces: l.pieces, size: l.size }),
      j && [j.metal === 'gold' ? karat(j.metal, j.purity) : `${t('jwl.silver')} ${j.purity}`, `${t('jwl.gross')} ${j.gross.toFixed(3)} g`, `${t('jwl.net')} ${j.net.toFixed(3)} g`].join(' · '),
      j?.tagNo && `J-${j.tagNo}${j.huid ? ` · HUID ${j.huid}` : ''}`,
    ].filter((x): x is string => !!x)
  }
  const before = gstin ? 7 : 6
  const sum = (label: string, value: number) => (
    <tr><td className={`${cell} border-t text-right`} colSpan={before}>{label}</td><td className="border-t border-black px-1.5 py-1 text-right font-semibold">{money(value)}</td></tr>
  )
  const sameUnit = bill.lines.length > 0 && bill.lines.every((l) => l.unit === bill.lines[0].unit)
  const bank = look?.bankName || look?.bankAccount || look?.bankIfsc
  const head = `${cell} border-y text-xs font-bold`
  return (
    <div className="not-print:max-sm:overflow-x-auto not-print:max-sm:overflow-y-hidden">
    <div className="company-invoice min-w-[600px] text-sm text-black print:min-w-0">
      <div className="mb-1 grid grid-cols-[1fr_auto_1fr] items-end">
        <span />
        <h1 className="text-center text-lg font-extrabold uppercase">{title}</h1>
        <span className="text-right text-xs font-bold italic">{copy}</span>
      </div>
      {bill.cancelledAt && <p className="mb-1 border-2 border-black p-1 text-center font-extrabold">{t('print.cancelled')}{bill.cancelReason && ` · ${bill.cancelReason}`}</p>}
      <div className="border border-black">
        <div className="grid grid-cols-2">
          <div className="flex gap-2 border-r border-black p-2">
            {logo && <img src={logo} alt="" className="h-20 w-20 shrink-0 object-contain" />}
            <div className="min-w-0">
              <p className="text-lg leading-tight font-extrabold uppercase" style={accent ? { color: accent } : undefined}>{shopName}</p>
              <CompanyLines company={companyOf(bill)} t={t} className="text-[13px] leading-snug" />
            </div>
          </div>
          <div className="grid auto-rows-fr grid-cols-2">
            {boxes.map(([label, value], i) => (
              <div key={i} className={`min-w-0 border-black px-2 py-1 ${i % 2 ? '' : 'border-r'} ${i < boxes.length - 2 ? 'border-b' : ''}`}>
                <p className="text-xs text-gray-700">{label}</p><p className={`font-bold ${i === 0 ? 'whitespace-nowrap' : 'break-words'}`}>{value}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-black p-2">
          <p className="text-xs text-gray-700">{t('billFormat.buyer')}</p>
          <p className="text-base font-bold">{customerName ?? t('print.walkIn')}</p>
          {bill.buyerAddress && <p data-part="buyer" className="whitespace-pre-line">{bill.buyerAddress}</p>}
          <p className="flex flex-wrap gap-x-4">
            {phone && <span data-part="buyer">{t('billFormat.contact')}: {phone}</span>}
            {bill.buyerGstin && <span>GSTIN: <b>{bill.buyerGstin}</b></span>}
          </p>
          {bill.prescription && <p>{t('rx.prescribedBy', { doctor: [bill.prescription.doctorName, bill.prescription.doctorRegNo].filter(Boolean).join(', ') || '—', patient: bill.prescription.patientName || '—' })}</p>}
        </div>
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={`${head} w-8`}>{t('billFormat.sl')}</th>
              <th className={`${head} text-left`}>{t('billFormat.description')}</th>
              <th className={head}>{t('billFormat.hsn')}</th>
              {gstin && <th className={head}>GST</th>}
              <th className={`${head} text-right`}>{t('billFormat.quantity')}</th>
              <th className={head}>{t('billFormat.unit')}</th>
              <th className={`${head} text-right`}>{t('billFormat.rate')}</th>
              <th className={`${head} text-right`}>{t('billFormat.amount')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ l, taxable: value }, i) => (
              <tr key={i} style={{ breakInside: 'avoid' }}>
                <td className={`${cell} text-center`}>{i + 1}</td>
                <td className={cell}><b>{jewel?.lines[i]?.name ?? l.printName ?? l.name}</b><LineDetails text={l.description} t={t} />{notes(l, i).map((x) => <span key={x} className="block text-xs text-gray-700">{x}</span>)}</td>
                <td className={`${cell} text-center`}>{l.hsnCode}</td>
                {gstin && <td className={`${cell} text-center`}>{l.gstRate != null ? `${l.gstRate}%` : '—'}</td>}
                <td className={`${cell} text-right font-bold`}>{l.quantity}</td>
                <td className={`${cell} text-center`}>{t(`units.${l.unit}`, { count: l.quantity })}</td>
                <td className={`${cell} text-right`}>{money(l.quantity ? round(value / l.quantity) : value)}</td>
                <td className={`${cell} text-right font-bold`}>{money(value)}</td>
              </tr>
            ))}
            {/* The rules run down the page on a short bill, as on a printed form. */}
            <tr aria-hidden="true" className="a4-only" style={{ height: Math.max(0, 200 - rows.length * 45) }}>{Array.from({ length: before + 1 }, (_, i) => <td key={i} className={cell} />)}</tr>
            {gstin && sum(t('billFormat.taxable'), taxable)}
            {gstin && (igst ? sum(t('billFormat.add', { tax: 'IGST' }), igstSum) : <>{sum(t('billFormat.add', { tax: 'CGST' }), cgst)}{sum(t('billFormat.add', { tax: 'SGST' }), sgst)}</>)}
            {roundOff !== 0 && sum(t('billFormat.roundOff'), roundOff)}
            <tr className="font-extrabold">
              <td className={`${cell} border-t text-right`} colSpan={gstin ? 4 : 3}>{t('billFormat.total')}</td>
              <td className={`${cell} border-t text-right`}>{sameUnit ? round(bill.lines.reduce((s, l) => s + l.quantity, 0)) : ''}</td>
              <td className={`${cell} border-t`} /><td className={`${cell} border-t`} />
              <td className="border-t border-black px-1.5 py-1 text-right text-base whitespace-nowrap">₹ {money(bill.total)}</td>
            </tr>
          </tbody>
        </table>
        <div className="grid grid-cols-[1.5fr_1fr] border-t border-black">
          <div data-part="words" className="p-2"><p className="text-xs text-gray-700">{t('billFormat.chargeable')}</p><p className="font-bold">{rupeesInWords(bill.total)}</p></div>
          <div className="col-start-2 border-l border-black p-2">
            {(bill.exchangeCredit ?? 0) > 0 && <p className="flex justify-between gap-2"><span>{t('exchange.credit', { note: bill.exchangeNoteNo ?? '' })}</span><span>− {money(bill.exchangeCredit!)}</span></p>}
            {paid.map((p, i) => <p key={i} className="flex justify-between gap-2"><span className="min-w-0 break-words">{p.kind ? p.label : `${t('print.paid')}${p.label ? ` (${p.label})` : ''}`}</span><span>{money(p.amount)}</span></p>)}
            <p className="flex justify-between gap-2 font-bold"><span>{t('print.balanceDue')}</span><span>{money(due)}</span></p>
          </div>
        </div>
        <BillCommentLine bill={bill} t={t} className="border-t border-black p-2" />
        {gstin && byHsn.length > 0 && (
          <table className="w-full border-collapse text-xs">
            <thead><tr>
              <th className={`${head} text-left`}>{t('billFormat.hsn')}</th><th className={`${head} text-right`}>{t('billFormat.taxable')}</th>
              {igst ? <th className={`${head} text-right`}>IGST</th> : <><th className={`${head} text-right`}>CGST</th><th className={`${head} text-right`}>SGST</th></>}
              <th className={`${head} text-right`}>{t('billFormat.totalTax')}</th>
            </tr></thead>
            <tbody>
              {byHsn.map((h) => (
                <tr key={`${h.hsn}${h.rate}`} className="text-right">
                  <td className={`${cell} text-left`}>{h.hsn}</td><td className={cell}>{money(h.taxable)}</td>
                  {igst ? <td className={cell}>{h.rate}% · {money(h.igst)}</td> : <><td className={cell}>{h.rate / 2}% · {money(h.cgst)}</td><td className={cell}>{h.rate / 2}% · {money(h.sgst)}</td></>}
                  <td className={`${cell} font-bold`}>{money(h.cgst + h.sgst + h.igst)}</td>
                </tr>
              ))}
              {byHsn.length > 1 && (
                <tr className="border-t border-black text-right font-bold">
                  <td className={`${cell} text-left`}>{t('billFormat.total')}</td><td className={cell}>{money(byHsn.reduce((s, h) => s + h.taxable, 0))}</td>
                  {igst ? <td className={cell}>{money(igstSum)}</td> : <><td className={cell}>{money(cgst)}</td><td className={cell}>{money(sgst)}</td></>}
                  <td className={cell}>{money(tax)}</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        <div className="grid grid-cols-2 border-t border-black" style={{ breakInside: 'avoid' }}>
          <div className="border-r border-black p-2 text-xs">
            {bank && <div className="mb-2 text-[13px]">
              <p className="font-bold">{t('billFormat.bank')}</p>
              {look?.bankName && <p>{look.bankName}</p>}
              {look?.bankAccount && <p>{t('billFormat.account')}: <b>{look.bankAccount}</b></p>}
              {look?.bankIfsc && <p>IFSC: <b>{look.bankIfsc}</b></p>}
            </div>}
            {terms && <><p className="font-bold">{t('print.terms')}</p><p className="whitespace-pre-line">{terms}</p></>}
            {bill.billOfSupply && <p className="mt-1">{t('print.compositionNote')}</p>}
            {bill.ecoOperator && <p className="mt-1">{t('kot.ecoNote', { app: bill.ecoOperator })}{bill.ecoGstin && ` (GSTIN ${bill.ecoGstin})`}</p>}
            {gstin && <p className="mt-1">{t('print.reverseCharge')}</p>}
          </div>
          <div className="flex flex-col p-2">
            <div data-part={bill.gstin ? undefined : 'signature'} className="flex flex-1 flex-col items-end">
              <p className="text-right font-bold">{t('print.forShop', { shop: shopName })}</p>
              {signature ? <img src={signature} alt="" className="my-1 h-14 max-w-44 object-contain" /> : <div className="min-h-14 flex-1" />}
              <p className="text-xs">{t('print.signatory')}</p>
            </div>
            <p data-part="customerSign" className="mt-2 text-xs">{t('billFormat.seal')}: ______________</p>
          </div>
        </div>
      </div>
      <p className="mt-1 text-center text-xs">{t('billFormat.computer')}</p>
    </div>
    </div>
  )
}
