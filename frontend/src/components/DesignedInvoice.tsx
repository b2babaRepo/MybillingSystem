import { useTranslation } from 'react-i18next'
import { formatRupees } from '../lib/format'
import { rupeesInWords } from '../lib/inWords'
import { karat, type JewelleryBill } from '../lib/jewellery'
import { panFromGstin } from '../lib/states'
import type { BillView } from '../lib/types'

type Bill = BillView['bill']
export type Design = 'billbook' | 'modern' | 'bold' | 'elegant'

/** Each design's colours and type: the layout is shared, so every design shows the same facts. */
const looks: Record<Design, { accent: string; font: string; head: 'band' | 'top' | 'stripe' | 'centre'; box: boolean }> = {
  billbook: { accent: '#6b1423', font: 'inherit', head: 'top', box: true },
  modern: { accent: '#0f766e', font: 'inherit', head: 'band', box: false },
  bold: { accent: '#1e3a8a', font: 'inherit', head: 'stripe', box: false },
  elegant: { accent: '#7c5a1e', font: 'Georgia, "Times New Roman", serif', head: 'centre', box: false },
}

const money = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB').replace(/\//g, '-')

/**
 * A full-page bill in one of four looks: Billbook (ruled bill-book with item columns down the page, boxed totals and
 * signatures), Modern (coloured band), Bold (big title, side stripe) and Elegant (serif, centred). A jewellery bill gets
 * purity, gross/net weight, rate, metal and making columns.
 */
export function DesignedInvoice({ design, shopName, bill, customerName, phone, title, copy, gst, igst, logo, signature, terms, jewel, paid, pan, bisNo, fssaiNo, accent }: {
  design: Design; shopName: string; bill: Bill; customerName: string | null; phone: string | null; title: string; copy: string | null
  gst: { rate: number; taxable: number; cgst: number; sgst: number; igst: number }[]; igst: boolean
  logo: string | null; signature: string | null; terms: string | null; jewel: JewelleryBill | undefined; paid: { label: string; amount: number }[]; pan: string | null; bisNo: string | null; fssaiNo?: string | null; accent?: string | null
}) {
  const { t } = useTranslation()
  const look = looks[design]
  const a = accent || look.accent
  const line = design === 'billbook' ? 'border-[#1f2937]' : 'border-gray-300'
  const shownPan = pan ?? panFromGstin(bill.gstin)
  const ids = [shownPan && `PAN ${shownPan}`, bisNo && `BIS ${bisNo}`, fssaiNo && `FSSAI ${fssaiNo}`].filter(Boolean).join(' · ')

  const head = (() => {
    const name = <h1 className={`font-extrabold ${look.head === 'centre' ? 'text-3xl tracking-wide' : 'text-3xl'}`} style={{ color: look.head === 'band' ? '#fff' : design === 'billbook' ? '#111827' : a }}>{design === 'billbook' ? shopName.toUpperCase() : shopName}</h1>
    const details = <>{bill.shopAddress && <p data-part="address" className="text-sm">{bill.shopAddress}</p>}{bill.gstin && <p className="text-sm">GSTIN {bill.gstin}</p>}{bill.drugLicence && <p className="text-sm">{bill.drugLicence}</p>}{ids && <p data-part="ids" className="text-sm">{ids}</p>}</>
    if (look.head === 'band') return (
      <div className="flex items-center gap-3 px-5 py-4 text-white" style={{ background: a }}>
        {logo && <img src={logo} alt="" className="h-14 w-14 rounded bg-white object-contain p-1" />}
        <div className="flex-1">{name}{details}</div>
        <div className="text-right"><p className="text-xl font-extrabold uppercase tracking-widest">{title}</p>{copy && <p className="text-xs font-bold uppercase">{copy}</p>}</div>
      </div>
    )
    if (look.head === 'stripe') return (
      <div className="flex items-start gap-3 border-l-[10px] py-2 pl-4" style={{ borderColor: a }}>
        {logo && <img src={logo} alt="" className="h-16 w-16 object-contain" />}
        <div className="flex-1">{name}{details}</div>
        <div className="text-right"><p className="text-4xl font-black uppercase" style={{ color: a }}>{title}</p>{copy && <p className="text-xs font-bold uppercase">{copy}</p>}</div>
      </div>
    )
    return (
      <div className={`text-center ${design === 'billbook' ? `border-b ${line} px-4 py-3` : 'py-2'}`}>
        {logo && <img src={logo} alt="" className="mx-auto mb-1 h-14 w-14 object-contain" />}
        {name}{details}
      </div>
    )
  })()

  const titleBand = design === 'billbook'
    ? <p className="py-1 text-center text-sm font-extrabold uppercase tracking-[0.25em] text-white" style={{ background: a }}>{title}</p>
    : design === 'elegant'
      ? <p className="my-2 border-y py-1 text-center text-sm uppercase tracking-[0.35em]" style={{ borderColor: a, color: a }}>{title}</p>
      : null

  const details: [string, string | null | undefined][] = [
    [t('billFormat.invoiceNo'), bill.billNo],
    [t('billFormat.dated'), day(bill.occurredAt)],
    [t('print.dueBy'), bill.dueOn && bill.onKhata > 0 ? day(bill.dueOn) : null],
    [t('trade.vehicle'), bill.vehicleNumber],
    [t('trade.site'), bill.site],
    ...((bill.fields ?? []).map((f) => [f.label, f.value]) as [string, string][]),
    [t('roll.counter'), bill.counter],
  ]
  const parties = (
    <div className={`grid grid-cols-[1.4fr_1fr] ${look.box ? `border-b ${line}` : 'my-3 gap-4'}`}>
      <div className={look.box ? `border-r ${line} px-4 py-2` : ''}>
        <p className="text-xs font-bold uppercase" style={{ color: look.box ? undefined : a }}>{t('print.billToHead')}</p>
        <p className="text-lg font-bold">{customerName ?? t('print.walkIn')}</p>
        {bill.buyerAddress && <p data-part="buyer" className="whitespace-pre-line text-sm text-gray-700">{bill.buyerAddress}</p>}
        {phone && <p data-part="buyer" className="text-sm text-gray-700">{t('roll.phone')}: {phone}</p>}
        {bill.buyerGstin && <p className="text-sm">{t('print.buyerGstin')} {bill.buyerGstin}</p>}
      </div>
      <div className={look.box ? 'px-4 py-2' : ''}>
        {details.filter(([, v]) => v).map(([k, v]) => <p key={k} className="flex justify-between gap-3 text-sm"><span className="text-gray-600">{k}</span><b>{v}</b></p>)}
        {copy && look.head !== 'band' && look.head !== 'stripe' && <p className="mt-1 text-right text-sm font-extrabold uppercase">{copy}</p>}
      </div>
    </div>
  )

  // Jewellery bills: the weights and rates; others: quantity, rate and GST.
  const jl = jewel?.lines
  const th = `px-2 py-1.5 text-xs font-bold uppercase ${look.box ? `border-r ${line} last:border-r-0` : ''}`
  const td = `px-2 py-1 align-top ${look.box ? `border-r ${line} last:border-r-0` : ''}`
  const cols = jl ? 8 : gst.length > 0 ? 6 : 5
  const struck = (on: boolean) => (on ? 'line-through' : '')
  const rows = bill.lines.map((l, i) => {
    const j = jl?.[i]
    const gone = false
    return (
      <tr key={i} className={look.box ? '' : 'border-b border-gray-200'}>
        <td className={`${td} text-gray-600`}>{i + 1}</td>
        <td className={td}>
          <p className="font-bold">{j ? j.name : l.printName ?? l.name}</p>
          {j?.tagNo && <p className="text-xs text-gray-600">J-{j.tagNo}{j.huid ? ` · HUID ${j.huid}` : ''}</p>}
          {!j && l.hsnCode && <p className="text-xs text-gray-600">HSN {l.hsnCode}</p>}
          {l.batch && <p className="text-xs text-gray-600">{l.batch}</p>}
          {gone && <p className="text-xs font-bold text-gray-600">{t('roll.returned')}</p>}
        </td>
        {j ? <>
          <td className={`${td} text-center ${struck(gone)}`}>{j.metal === 'gold' ? karat(j.metal, j.purity) : `S${j.purity}`}</td>
          <td className={`${td} text-right ${struck(gone)}`}>{j.gross.toFixed(3)}<br /><b>{j.net.toFixed(3)}</b></td>
          <td className={`${td} text-right ${struck(gone)}`}>{j.fixedPrice ? '—' : money(j.ratePerGram)}</td>
          <td className={`${td} text-right ${struck(gone)}`}>{j.fixedPrice ? '—' : money(j.metalValue)}</td>
          <td className={`${td} text-right ${struck(gone)}`}>{j.makingAmount ? money(j.makingAmount + j.wastageValue) : '—'}{j.wastagePercent ? <span className="block text-xs text-gray-600">{j.wastagePercent}%</span> : null}</td>
        </> : <>
          <td className={`${td} text-right whitespace-nowrap`}>{l.quantity} {t(`units.${l.unit}`, { count: l.quantity })}</td>
          <td className={`${td} text-right`}>{money(l.unitPrice)}</td>
          {gst.length > 0 && <td className={`${td} text-right`}>{l.gstRate != null ? `${l.gstRate}%` : '—'}</td>}
        </>}
        <td className={`${td} text-right font-bold`}>{money(l.amount)}</td>
      </tr>
    )
  })
  // The bill-book look keeps its columns ruled down the page, as on a printed bill book.
  const filler = look.box ? Math.max(0, 360 - bill.lines.length * 52) : 0

  const sums: [string, number, 'big' | 'bold' | ''][] = [
    ...(gst.length > 0 ? [[t('print.taxable'), gst.reduce((s, g) => s + g.taxable, 0), ''] as [string, number, '']] : []),
    ...(gst.length > 0 ? (igst ? [['IGST', gst.reduce((s, g) => s + g.igst, 0), '']] : [['CGST', gst.reduce((s, g) => s + g.cgst, 0), ''], ['SGST', gst.reduce((s, g) => s + g.sgst, 0), '']]) as [string, number, ''][] : []),
    [t('roll.netPayable'), bill.total, 'big'],
    ...paid.map((p) => [p.label || t('print.paid'), p.amount, ''] as [string, number, '']),
    ...(bill.onKhata > 0 ? [[t('print.balanceDue'), bill.onKhata, 'bold'] as [string, number, 'bold']] : []),
  ]

  return (
    <div className={`designed-invoice text-[13px] text-black ${look.box ? `border ${line}` : ''}`} style={{ fontFamily: look.font }}>
      {head}
      {titleBand}
      {look.box ? parties : <div className={look.head === 'band' ? 'px-1' : ''}>{parties}</div>}
      {bill.cancelledAt && <p className="m-2 border-2 border-black p-1 text-center font-extrabold">{t('print.cancelled')}</p>}
      <table className="w-full border-collapse">
        <thead>
          <tr className={`text-left ${look.box ? `border-b ${line} bg-[#f3eeee]` : ''}`} style={look.box ? undefined : { background: design === 'elegant' ? 'transparent' : a, color: design === 'elegant' ? a : '#fff', borderBottom: design === 'elegant' ? `1px solid ${a}` : undefined }}>
            <th className={`${th} w-8`}>#</th>
            <th className={th}>{t('print.item')}</th>
            {jl ? <>
              <th className={`${th} text-center`}>{t('jwl.purity')}</th>
              <th className={`${th} text-right`}>{t('jwl.gross')}<br />{t('jwl.net')}</th>
              <th className={`${th} text-right`}>{t('jwl.ratePerG')}</th>
              <th className={`${th} text-right`}>{t('roll.metal')}</th>
              <th className={`${th} text-right`}>{t('jwl.making')}</th>
            </> : <>
              <th className={`${th} text-right`}>{t('print.qty')}</th>
              <th className={`${th} text-right`}>{t('print.rate')}</th>
              {gst.length > 0 && <th className={`${th} text-right`}>GST</th>}
            </>}
            <th className={`${th} text-right`}>{t('print.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {rows}
          {filler > 0 && <tr style={{ height: filler }}>{Array.from({ length: cols }, (_, i) => <td key={i} className={td} />)}</tr>}
        </tbody>
      </table>
      <div className={`grid grid-cols-[1.4fr_1fr] ${look.box ? `border-t ${line}` : 'mt-3 gap-4'}`}>
        <div className={look.box ? `border-r ${line} px-4 py-2` : ''}>
          <p data-part="words" className="text-sm"><b>{t('print.inWords')}</b> {rupeesInWords(bill.total)}</p>
          {(jewel?.oldMetal.length ?? 0) > 0 && (
            <div className="mt-2 text-xs">
              <b>{t('jwl.oldMetalTaken')}</b>
              {jewel!.oldMetal.map((o, i) => <p key={i}>{o.description ?? o.metal}: {o.gross.toFixed(3)} g × {o.reading}% = {o.fine.toFixed(3)} g · {formatRupees(o.value)}</p>)}
            </div>
          )}
        </div>
        <div className={look.box ? 'px-4 py-2' : 'rounded-md p-2'} style={look.box ? undefined : { background: design === 'elegant' ? 'transparent' : '#f8fafc' }}>
          {sums.map(([k, v, w]) => (
            <p key={k} className={`flex justify-between ${w === 'big' ? 'my-1 border-y-2 py-1 text-lg font-extrabold' : w === 'bold' ? 'font-bold' : ''}`} style={w === 'big' ? { color: a, borderColor: '#1f2937' } : undefined}>
              <span>{k}</span><span>{w === 'big' ? formatRupees(v) : money(v)}</span>
            </p>
          ))}
        </div>
      </div>
      <div className={`grid grid-cols-[1.4fr_1fr] ${look.box ? `border-t ${line}` : 'mt-4 gap-4'}`}>
        <div className={`flex flex-col justify-end text-xs ${look.box ? `border-r ${line} px-4 py-2` : ''}`}>
          {terms && <><p className="font-bold uppercase">{t('print.terms')}</p><p className="whitespace-pre-line">{terms}</p></>}
          {bill.gstin && <p className="mt-1">{t('print.reverseCharge')}</p>}
        </div>
        <div className={`flex flex-col items-end text-sm ${look.box ? 'px-4 py-2' : ''}`}>
          <div data-part="customerSign" className="mt-8 w-40 border-t border-gray-700 pt-1 text-center text-xs text-gray-600">{t('roll.customerSign')}</div>
          <div data-part={bill.gstin ? undefined : 'signature'} className="flex flex-col items-end">
          <p className="mt-3 text-center font-bold">{t('print.forShop', { shop: shopName })}</p>
          {signature ? <img src={signature} alt="" className="h-12 max-w-40 object-contain" /> : <div className="h-10" />}
          <div className="w-40 border-t border-gray-700 pt-1 text-center text-xs text-gray-600">{t('print.signatory')}</div>
          </div>
        </div>
      </div>
      <p data-part="thanks" className="mt-3 pb-2 text-center font-semibold" style={{ color: design === 'billbook' ? undefined : a }}>{t('print.thanks')}</p>
    </div>
  )
}
