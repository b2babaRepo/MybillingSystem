import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { saveCsv } from '../lib/csv'
import { formatRupees } from '../lib/format'
import { grams, type Metal } from '../lib/jewellery'

interface OldMetalRow {
  at: string; source: 'bill' | 'voucher'; ref: string; billId: string | null; name: string; pan: string | null; description: string | null; metal: Metal
  gross: number; reading: number; fine: number; ratePerGram: number; deductionPercent: number; value: number
}
interface OldMetalTotals { metal: Metal; lots: number; gross: number; fine: number; value: number; onBills: number; onVouchers: number }
interface OldMetalRegister { fy: number; from: string; to: string; rows: OldMetalRow[]; totals: OldMetalTotals[] }

const th = 'px-2 py-2.5'
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

/** Every lot of old gold and silver bought in the year, on sale bills and on vouchers, with seller, PAN and test reading. */
export function OldGoldRegister({ shopId, fy }: { shopId: string; fy: number }) {
  const { t } = useTranslation()
  const register = useQuery({ queryKey: [shopId, 'jewellery', 'report-old-metal', fy], queryFn: () => api<OldMetalRegister>(`/v1/jewellery/reports/old-metal?fy=${fy}`) }).data
  if (!register) return null
  const gold = register.totals.find((x) => x.metal === 'gold')
  const silver = register.totals.find((x) => x.metal === 'silver')

  function download() {
    if (!register) return
    saveCsv(`old-gold-register-FY-${register.fy}-${String(register.fy + 1).slice(2)}.csv`, [
      ['Date', 'From', 'Bill / voucher', 'Seller', 'PAN', 'What', 'Metal', 'Gross g', 'Reading %', 'Fine g', 'Rate per g (pure)', 'Deduction %', 'Value'],
      ...register.rows.map((r) => [day(r.at), r.source === 'bill' ? 'Sale bill' : 'Voucher', r.ref, r.name, r.pan, r.description, r.metal, r.gross, r.reading, r.fine, r.ratePerGram, r.deductionPercent, r.value]),
    ])
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Card tone="bg-[#fdf1e3] text-[#a1460a]" label={t('jwl8.regGoldFine')} value={grams(gold?.fine ?? 0)} sub={t('jwl8.regLots', { count: gold?.lots ?? 0 })} />
        <Card tone="bg-[#fdf1e3] text-[#a1460a]" label={t('jwl8.regGoldValue')} value={formatRupees(gold?.value ?? 0)} sub={t('jwl8.regSplit', { bills: formatRupees(gold?.onBills ?? 0), vouchers: formatRupees(gold?.onVouchers ?? 0) })} />
        <Card tone="bg-[#edf2f1] text-[#33423d]" label={t('jwl8.regSilverFine')} value={grams(silver?.fine ?? 0)} sub={t('jwl8.regLots', { count: silver?.lots ?? 0 })} />
        <Card tone="bg-[#edf2f1] text-[#33423d]" label={t('jwl8.regSilverValue')} value={formatRupees(silver?.value ?? 0)} />
      </div>
      <p className="text-xs text-muted">{t('jwl8.regHint')}</p>
      <div className="flex justify-end">
        <button onClick={download} disabled={register.rows.length === 0} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>{t('jwl8.regDownload')}</button>
      </div>
      <div className="overflow-x-auto rounded-card bg-white shadow-sm">
        <table className="w-full min-w-[900px] border-collapse text-sm">
          <thead className="bg-[#f6faf9] text-left text-[11px] tracking-wide text-muted uppercase">
            <tr>
              <th className="px-3 py-2.5">{t('jwl8.regDate')}</th><th className={th}>{t('jwl8.regSeller')}</th><th className={th}>PAN</th><th className={th}>{t('jwl8.regWhat')}</th>
              <th className={`${th} text-right`}>{t('jwl8.regGross')}</th><th className={`${th} text-right`}>{t('jwl8.regReading')}</th><th className={`${th} text-right`}>{t('jwl8.regFine')}</th>
              <th className={`${th} text-right`}>{t('jwl8.regRate')}</th><th className="px-3 py-2.5 text-right">{t('jwl8.regValue')}</th>
            </tr>
          </thead>
          <tbody>
            {register.rows.length === 0 && <tr><td colSpan={9} className="p-6 text-center text-muted">{t('jwl8.regNone')}</td></tr>}
            {register.rows.map((r, i) => (
              <tr key={`${r.ref}-${i}`} className="border-t border-line">
                <td className="px-3 py-2.5">{day(r.at)}<span className="block text-xs text-muted">{r.source === 'bill' ? t('jwl8.regOnBill', { ref: r.ref }) : t('jwl8.regOnVoucher', { ref: r.ref })}</span></td>
                <td className={th}><b>{r.name}</b></td>
                <td className={`${th} font-mono text-xs`}>{r.pan ?? '—'}</td>
                <td className={th}>{r.description ?? (r.metal === 'gold' ? t('jwl.gold') : t('jwl.silver'))}</td>
                <td className={`${th} text-right`}>{r.gross.toFixed(3)}</td>
                <td className={`${th} text-right`}>{r.reading}%</td>
                <td className={`${th} text-right font-bold`}>{r.fine.toFixed(3)}</td>
                <td className={`${th} text-right`}>{formatRupees(r.ratePerGram)}{r.deductionPercent ? <span className="block text-xs text-muted">−{r.deductionPercent}%</span> : null}</td>
                <td className="px-3 py-2.5 text-right font-bold">{formatRupees(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Card({ tone, label, value, sub }: { tone: string; label: string; value: string; sub?: string }) {
  return <div className={`flex min-h-[76px] flex-col justify-between rounded-[18px] p-3 ${tone}`}><span className="text-[13px] font-bold">{label}</span><b className="text-xl">{value}</b>{sub && <span className="text-xs opacity-80">{sub}</span>}</div>
}
