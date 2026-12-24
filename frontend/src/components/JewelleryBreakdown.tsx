import { useQuery } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { gstInside, karat, type JewelleryBill } from '../lib/jewellery'

/**
 * On a jewellery bill: every piece's weights, purity, rate, wastage, making, stones and hallmark charge, the old metal
 * taken in, and the BIS lines (purity can be checked at any BIS-recognised centre). Shows nothing on other bills.
 */
export function JewelleryBreakdown({ billId, enabled }: { billId: string; enabled: boolean }) {
  const { t } = useTranslation()
  const bill = useQuery({ queryKey: ['jewellery-bill', billId], queryFn: () => api<JewelleryBill>(`/v1/jewellery/bills/${billId}`), enabled, retry: false, staleTime: Infinity }).data
  if (!bill) return null
  const off = bill.lines.some((l) => l.discount)
  const inside = bill.lines.some((l) => gstInside(l) > 0)
  const cell = 'border border-gray-300 px-1.5 py-1'
  return (
    <div className="mt-3 flex flex-col gap-2 text-[12px]">
      {/* On a phone the 11 columns ran off the page: each piece is a card there. Printed, and on a wide screen, it is the table. */}
      <ul className="flex flex-col gap-2 sm:hidden print:hidden">
        {bill.lines.map((l) => {
          const rows: [string, string][] = [
            [t('jwl.gross'), `${l.gross.toFixed(3)} g`], ...(l.stone ? [[t('jwl.stoneWt'), `${l.stone.toFixed(3)} g`] as [string, string]] : []), [t('jwl.net'), `${l.net.toFixed(3)} g`],
            ...(l.fixedPrice ? [] : [[t('jwl.ratePerG'), formatRupees(l.ratePerGram)], [t('jwl.metalValue'), formatRupees(l.metalValue)]] as [string, string][]),
            ...(l.wastageValue ? [[t('jwl.wastageShortHead'), `${formatRupees(l.wastageValue)} (${l.wastagePercent}%)`] as [string, string]] : []),
            ...(l.makingAmount ? [[t('jwl.making'), formatRupees(l.makingAmount)] as [string, string]] : []),
            ...(l.stoneValue + l.hallmarkCharge ? [[t('jwl.stoneValueShort'), formatRupees(l.stoneValue + l.hallmarkCharge)] as [string, string]] : []),
            ...(l.discount ? [[t('discount.total'), `−${formatRupees(l.discount)}`] as [string, string]] : []),
            ...(gstInside(l) ? [[t('jwl.gstInside'), `−${formatRupees(gstInside(l))}`] as [string, string]] : []),
          ]
          return (
            <li key={l.lineNo} className="rounded-md border border-gray-300 p-2 text-[13px]">
              <b>{l.name}{l.tagNo ? ` (J-${l.tagNo})` : ''}</b> · {l.metal === 'gold' ? `${karat(l.metal, l.purity)} (${l.purity})` : `${t('jwl.silver')} ${l.purity}`}{l.huid && <span className="block text-[12px]">HUID {l.huid}</span>}
              {rows.map(([k, v]) => <span key={k} className="flex justify-between gap-2"><span className="text-gray-600">{k}</span><span className="tabular-nums">{v}</span></span>)}
              <span className="flex justify-between gap-2 border-t border-gray-300 pt-1 font-bold"><span>{t('jwl.taxable')}</span><span className="tabular-nums">{formatRupees(l.taxable)}</span></span>
            </li>
          )
        })}
      </ul>
      <table className="hidden w-full border-collapse sm:table print:table">
        <thead className="bg-gray-100 text-left">
          <tr>
            <th className={cell}>{t('jwl.item')}</th><th className={cell}>{t('jwl.purity')}</th><th className={`${cell} text-right`}>{t('jwl.gross')}</th>
            <th className={`${cell} text-right`}>{t('jwl.stoneWt')}</th><th className={`${cell} text-right`}>{t('jwl.net')}</th><th className={`${cell} text-right`}>{t('jwl.ratePerG')}</th>
            <th className={`${cell} text-right`}>{t('jwl.metalValue')}</th><th className={`${cell} text-right`}>{t('jwl.wastageShortHead')}</th><th className={`${cell} text-right`}>{t('jwl.making')}</th>
            <th className={`${cell} text-right`}>{t('jwl.stoneValueShort')}</th>{off && <th className={`${cell} text-right`}>{t('discount.total')}</th>}{inside && <th className={`${cell} text-right`}>{t('jwl.gstInside')}</th>}<th className={`${cell} text-right`}>{t('jwl.taxable')}</th>
          </tr>
        </thead>
        <tbody>
          {bill.lines.map((l) => (
            <tr key={l.lineNo}>
              <td className={cell}>{l.name}{l.tagNo ? ` (J-${l.tagNo})` : ''}{l.huid ? <span className="block">HUID {l.huid}</span> : null}</td>
              <td className={cell}>{l.metal === 'gold' ? `${karat(l.metal, l.purity)} (${l.purity})` : `${t('jwl.silver')} ${l.purity}`}</td>
              <td className={`${cell} text-right`}>{l.gross.toFixed(3)}</td>
              <td className={`${cell} text-right`}>{l.stone ? l.stone.toFixed(3) : '—'}</td>
              <td className={`${cell} text-right font-bold`}>{l.net.toFixed(3)}</td>
              <td className={`${cell} text-right`}>{l.fixedPrice ? '—' : formatRupees(l.ratePerGram)}</td>
              <td className={`${cell} text-right`}>{l.fixedPrice ? '—' : formatRupees(l.metalValue)}</td>
              <td className={`${cell} text-right`}>{l.wastageValue ? `${formatRupees(l.wastageValue)} (${l.wastagePercent}%)` : '—'}</td>
              <td className={`${cell} text-right`}>{l.makingAmount ? formatRupees(l.makingAmount) : '—'}</td>
              <td className={`${cell} text-right`}>{l.stoneValue + l.hallmarkCharge ? formatRupees(l.stoneValue + l.hallmarkCharge) : '—'}</td>
              {off && <td className={`${cell} text-right whitespace-nowrap`}>{l.discount ? `−${formatRupees(l.discount)}` : '—'}</td>}
              {inside && <td className={`${cell} text-right whitespace-nowrap`}>{gstInside(l) ? `−${formatRupees(gstInside(l))}` : '—'}</td>}
              <td className={`${cell} text-right font-bold`}>{formatRupees(l.taxable)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {bill.lines.some((l) => l.hallmarkCharge > 0) && <p>{t('jwl.hallmarkIncluded')}</p>}
      {bill.oldMetal.length > 0 && (
        <div className="rounded-md border border-gray-300 p-2">
          <b>{t('jwl.oldMetalTaken')}</b>
          {bill.oldMetal.map((o, i) => (
            <p key={i} className="flex justify-between gap-2">
              <span>{o.description ?? (o.metal === 'gold' ? t('jwl.gold') : t('jwl.silver'))}: {o.gross.toFixed(3)} g × {o.reading}% = {o.fine.toFixed(3)} g {t('jwl.fineShort')} × {formatRupees(o.ratePerGram)}{o.deductionPercent ? ` − ${o.deductionPercent}%` : ''}</span>
              <b>{formatRupees(o.value)}</b>
            </p>
          ))}
        </div>
      )}
      <HuidCodes huids={bill.lines.map((l) => l.huid).filter((h): h is string => !!h)} />
      {bill.pan && <p>PAN: {bill.pan}</p>}
      <p className="text-gray-600">{t('jwl.bisNote')}</p>
    </div>
  )
}

/** A QR per hallmarked piece holding its HUID, for the customer to scan and check in the BIS CARE app. */
function HuidCodes({ huids }: { huids: string[] }) {
  const { t } = useTranslation()
  const [codes, setCodes] = useState<{ huid: string; src: string }[]>([])
  const key = huids.join(',')
  useEffect(() => {
    let live = true
    void Promise.all(huids.map(async (huid) => ({ huid, src: await QRCode.toDataURL(huid, { width: 120, margin: 1 }) }))).then((c) => { if (live) setCodes(c) })
    return () => { live = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (codes.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-gray-300 p-2">
      {codes.map((c) => (
        <figure key={c.huid} className="m-0 flex flex-col items-center">
          <img src={c.src} alt={`HUID ${c.huid}`} className="h-16 w-16" />
          <figcaption className="font-mono text-[11px]">{c.huid}</figcaption>
        </figure>
      ))}
      <p className="min-w-40 flex-1 text-gray-600">{t('jwl.huidVerify')}</p>
    </div>
  )
}
