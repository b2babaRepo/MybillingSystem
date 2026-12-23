import { useTranslation } from 'react-i18next'
import { BANK_WAYS, cleanRefNo, refProblem, type PayRef, type RefWay } from '../lib/payRef'

/**
 * The number a payment leaves behind, asked for by how it was paid: UPI its UTR, a card its slip number, a bank transfer
 * NEFT / RTGS / IMPS and the UTR, a cheque its number, bank and (on a sale) date.
 */
export function PaymentRefBox({ way, value, onChange, chequeNeedsNo = false }: { way: RefWay; value: PayRef; onChange: (next: PayRef) => void; chequeNeedsNo?: boolean }) {
  const { t } = useTranslation()
  const box = 'h-11 w-full min-w-0 rounded-lg border border-line bg-white px-3 text-base text-ink'
  const problem = value.no ? refProblem(way, value, chequeNeedsNo) : null
  return (
    <div className="flex flex-col gap-2 text-sm">
      {way === 'bank' && (
        <div role="group" aria-label={t('payRef.kind')} className="grid grid-cols-3 gap-2">
          {BANK_WAYS.map((k) => (
            <button key={k} type="button" aria-pressed={value.kind === k} onClick={() => onChange({ ...value, kind: k })}
              className={`h-11 rounded-lg text-sm font-semibold ${value.kind === k ? 'border-2 border-brand bg-brand-soft text-brand-strong' : 'border border-line bg-white text-ink'}`}>{k}</button>
          ))}
        </div>
      )}
      <label className="flex flex-col gap-1 text-xs text-muted">{t(`payRef.no.${way}`)}
        <input value={value.no} onChange={(e) => onChange({ ...value, no: cleanRefNo(way, e.target.value) })} inputMode={way === 'cheque' ? 'numeric' : 'text'} autoComplete="off"
          aria-invalid={!!problem} className={`${box} ${problem ? 'border-due' : ''}`} />
        {problem && <small className="font-semibold text-due">{t(`payRef.${problem}`)}</small>}
      </label>
      {way === 'cheque' && (
        <div className="grid grid-cols-2 gap-2">
          <label className="flex min-w-0 flex-col gap-1 text-xs text-muted">{t('cheques.bank')}
            <input value={value.bank} onChange={(e) => onChange({ ...value, bank: e.target.value.slice(0, 40) })} className={box} /></label>
          {chequeNeedsNo && <label className="flex min-w-0 flex-col gap-1 text-xs text-muted">{t('cheques.date')}
            <input type="date" value={value.date} onChange={(e) => onChange({ ...value, date: e.target.value })} className={box} /></label>}
        </div>
      )}
    </div>
  )
}
