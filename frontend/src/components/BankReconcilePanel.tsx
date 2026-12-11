import { useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'

interface Row { date: string; narration: string; reference: string | null; amount: number; balance: number | null }
interface BookLine { at: string; source: string; who: string; amount: number; reference: string | null }
interface Result {
  from: string; to: string; bookClosing: number; bankClosing: number | null; rows: number
  matched: { bank: Row; book: BookLine }[]; onlyInBank: Row[]; onlyInBooks: BookLine[]
  onlyInBankTotal: number; onlyInBooksTotal: number; difference: number | null; skipped: string[]
}

const signed = (n: number) => `${n < 0 ? '−' : '+'}${formatRupees(Math.abs(n))}`

/**
 * Bank reconciliation: the owner picks the statement CSV downloaded from net banking; each bank line is ticked against
 * the bank book. What is left on either side is what explains the difference (charges, interest, uncleared cheques).
 */
export function BankReconcilePanel({ from, to, account }: { from: string; to: string; account: string | null }) {
  const { t } = useTranslation()
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    setBusy(true)
    try {
      const csv = await file.text()
      setResult(await api<Result>('/v1/bank-book/reconcile', 'POST', { from, to, account, csv }))
    } catch (err) {
      setError(shownError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <h2 className="font-bold">{t('bankRec.title')}</h2>
      <p className="text-sm text-muted">{t('bankRec.hint')}</p>
      <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-dashed border-line px-3 font-semibold">
        {busy ? t('bankRec.reading') : t('bankRec.pick')}
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => void pick(e)} disabled={busy} />
      </label>
      {error && <p role="alert" className="text-sm text-due">{error}</p>}
      {result && (
        <div className="flex flex-col gap-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <p className="rounded-xl bg-[#f3f6f5] p-2">{t('bankRec.books')}<br /><b>{formatRupees(result.bookClosing)}</b></p>
            <p className="rounded-xl bg-[#f3f6f5] p-2">{t('bankRec.bank')}<br /><b>{result.bankClosing == null ? '—' : formatRupees(result.bankClosing)}</b></p>
          </div>
          <p role="status" className={`rounded-xl p-2 font-semibold ${result.onlyInBank.length + result.onlyInBooks.length === 0 ? 'bg-brand-soft text-brand-deep' : 'bg-warn-soft text-warn-ink'}`}>
            {t('bankRec.summary', { matched: result.matched.length, rows: result.rows })}
            {result.difference != null && ` · ${t('bankRec.difference', { amount: formatRupees(result.difference) })}`}
          </p>
          {result.onlyInBank.length > 0 && (
            <div>
              <h3 className="font-semibold">{t('bankRec.onlyBank', { amount: signed(result.onlyInBankTotal) })}</h3>
              <p className="text-xs text-muted">{t('bankRec.onlyBankHint')}</p>
              <ul className="divide-y divide-line">
                {result.onlyInBank.map((r, i) => <li key={i} className="flex justify-between gap-2 py-1.5"><span>{r.date} · {r.narration || r.reference}</span><b className="tabular-nums">{signed(r.amount)}</b></li>)}
              </ul>
            </div>
          )}
          {result.onlyInBooks.length > 0 && (
            <div>
              <h3 className="font-semibold">{t('bankRec.onlyBooks', { amount: signed(result.onlyInBooksTotal) })}</h3>
              <p className="text-xs text-muted">{t('bankRec.onlyBooksHint')}</p>
              <ul className="divide-y divide-line">
                {result.onlyInBooks.map((l, i) => <li key={i} className="flex justify-between gap-2 py-1.5"><span>{l.at.slice(0, 10)} · {t(`bankBook.sources.${l.source}`)}{l.who ? ` · ${l.who}` : ''}{l.reference ? ` · ${l.reference}` : ''}</span><b className="tabular-nums">{signed(l.amount)}</b></li>)}
              </ul>
            </div>
          )}
          {result.skipped.length > 0 && <p className="text-xs text-muted">{t('bankRec.skipped', { count: result.skipped.length })}</p>}
        </div>
      )}
    </section>
  )
}
