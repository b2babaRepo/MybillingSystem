import { shownLocale } from '../i18n'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Sheet } from '../components/ui'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { bounceReasons, chequeGroup, chequeGroups, groupTotal, indiaDay, reasonOf, settleDateProblem, validity, type Cheque, type ChequeGroup } from '../lib/cheques'
import { formatRupees } from '../lib/format'
import { shownDone, shownError } from '../lib/notify'
import { getSession } from '../lib/session'
import { useNow } from '../lib/useNow'
import { navigate } from '../router'

interface ChequeList { cheques: Cheque[]; accounts?: { id: string; name: string }[] | null; account?: string | null }
type Act = 'deposit' | 'clear' | 'bounce'

const day = (iso: string) => new Date(iso).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })
const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))

/**
 * Customers' cheques by where each one is: in hand (to deposit), at the bank, bounced, or cleared (the last 90 days). The
 * owner says when it was paid in and into which account, then the day the bank credited or returned it. The money reaches
 * the bank book only when it clears; a bounce puts the amount back on the khata and makes the bill due again.
 */
export function ChequesScreen({ isOwner }: { isOwner: boolean }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const today = indiaDay(useNow())
  const { data, error: loadError } = useQuery({ queryKey: [getSession()?.shopId, 'cheques'], queryFn: () => api<ChequeList>('/v1/cheques') })
  const [group, setGroup] = useState<ChequeGroup>('hand')
  const [open, setOpen] = useState<{ act: Act; cheque: Cheque } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const cheques = data?.cheques ?? []
  const shown = cheques.filter((c) => chequeGroup(c) === group)
  const accountName = (id: string | null | undefined) => ((data?.accounts?.length ?? 0) > 1 ? data!.accounts!.find((a) => a.id === id)?.name : undefined)

  async function undo(c: Cheque) {
    setBusy(c.id)
    try {
      await api(`/v1/cheques/${c.id}/undo-deposit`, 'POST', {})
      await client.invalidateQueries()
      setGroup('hand')
      shownDone(t('cheques.undone'))
    } catch (e) {
      shownError(e)
    } finally {
      setBusy(null)
    }
  }

  function download() {
    const head = [t('chequeTable.received'), t('chequeTable.customer'), t('chequeTable.no'), t('chequeTable.bank'), t('chequeTable.dated'), t('cheques.depositDate'), t('cheques.settledDate'), t('expense.amount'), t('chequeTable.status')]
    const rows = cheques.map((c) => [indiaDay(Date.parse(c.receivedAt)), c.customer, c.chequeNo ?? '', c.bank ?? '', c.chequeDate ?? '', c.depositedOn ?? '', c.settledAt ? indiaDay(Date.parse(c.settledAt)) : '', c.amount, t(`cheques.group.${chequeGroup(c)}`)])
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }))
    a.download = 'cheques.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  }

  function state(c: Cheque): { text: string; tone: string } {
    const plain = 'bg-ground text-ink', wait = 'bg-warn-soft text-warn', bad = 'bg-due-soft text-due', good = 'bg-green-50 text-green-800'
    if (c.status === 'cleared') return { text: t('cheques.moneyIn', { date: day(c.settledAt ?? c.receivedAt) }), tone: good }
    if (c.status === 'bounced') return { text: t('cheques.bouncedOn', { date: day(c.settledAt ?? c.receivedAt), reason: reasonOf(c.bounceNote) }), tone: bad }
    if (c.depositedOn) {
      const days = c.days ?? 0
      return c.late ? { text: t('cheques.late', { count: days }), tone: bad } : { text: days === 0 ? t('cheques.depositedToday') : t('cheques.waiting', { count: days }), tone: wait }
    }
    if (c.chequeDate && c.chequeDate > today) return { text: t('cheques.depositFrom', { date: day(c.chequeDate) }), tone: wait }
    const valid = validity(c.validTill, today)
    if (valid === 'over') return { text: t('cheques.tooOld', { date: day(c.validTill!) }), tone: bad }
    if (valid === 'soon') return { text: t('cheques.depositBy', { date: day(c.validTill!) }), tone: bad }
    return { text: (c.days ?? 0) === 0 ? t('cheques.gotToday') : t('cheques.inHand', { count: c.days ?? 0 }), tone: plain }
  }

  /** What the owner can do next with a cheque; nothing for staff, a cleared cheque or one dated later. */
  function actions(c: Cheque): ReactNode {
    const at = chequeGroup(c)
    if (!isOwner || at === 'cleared' || (at === 'hand' && !!c.chequeDate && c.chequeDate > today)) return null
    return <>
      {at === 'hand' && <button type="button" onClick={() => setOpen({ act: 'deposit', cheque: c })} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{t('cheques.deposit')}</button>}
      {at === 'bank' && <>
        <button type="button" disabled={busy === c.id} onClick={() => setOpen({ act: 'clear', cheque: c })} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{t('cheques.moneyReceived')}</button>
        <button type="button" disabled={busy === c.id} onClick={() => setOpen({ act: 'bounce', cheque: c })} className="min-h-11 rounded-xl border border-due px-4 font-semibold text-due hover:bg-due-soft">{t('cheques.bounce')}</button>
        <button type="button" disabled={busy === c.id} onClick={() => void undo(c)} className="min-h-11 rounded-xl border border-line px-4 font-semibold disabled:opacity-50">{t('cheques.undo')}</button>
      </>}
      {at === 'bounced' && <button type="button" onClick={() => navigate(`/c/${c.customerId}`)} className={`min-h-11 rounded-xl px-4 ${btn.outline}`}>{t('cheques.openCustomer')}</button>}
    </>
  }

  const heads = [t('chequeTable.customer'), t('chequeTable.no'), t('partyHead.billNo'), t('chequeTable.received'), t('chequeTable.dated'), ...(group === 'hand' ? [] : [t('cheques.depositDate')]), t('chequeTable.status')]

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3 p-4 lg:max-w-6xl">
      <section className="@container rounded-card bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h1 className="mr-auto text-xl font-bold">{t('cheques.heading')}</h1>
          {cheques.length > 0 && <button type="button" onClick={download} className="min-h-11 text-sm font-semibold text-brand underline">{t('billList.excel')}</button>}
        </div>
        <div role="group" aria-label={t('cheques.heading')} className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {chequeGroups.map((g) => {
            const { count, total } = groupTotal(cheques, g)
            return (
              <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}
                className={`flex min-h-16 flex-col items-start justify-center rounded-2xl border-[1.5px] px-3 py-2 text-left ${group === g ? 'border-brand bg-brand-soft' : 'border-line bg-white hover:bg-ground'}`}>
                <span className={`text-sm ${group === g ? 'font-semibold text-brand-deep' : 'text-muted'}`}>{t(`cheques.group.${g}`)} · {count}</span>
                <b className="text-lg tabular-nums">{formatRupees(total)}</b>
              </button>
            )
          })}
        </div>
        {loadError && <p role="alert" className="mt-3 rounded-xl bg-due-soft p-3 text-sm text-due">{loadError.message}</p>}
        {data && shown.length === 0 && <p className="py-6 text-center text-muted">{t(cheques.length === 0 ? 'cheques.noneEver' : 'cheques.noneHere')}</p>}
        {/* A table where there is room for its columns; stacked rows on a phone. */}
        {shown.length > 0 && (
          <div className="mt-3 hidden overflow-x-auto rounded-xl border border-line @min-[820px]:block">
            <table className="w-full border-collapse text-sm tabular-nums">
              <caption className="sr-only">{t('cheques.heading')}: {t(`cheques.group.${group}`)}</caption>
              <thead className="bg-ground text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  {heads.map((h) => <th key={h} scope="col" className="px-3 py-3 font-bold">{h}</th>)}
                  <th scope="col" className="px-3 py-3 text-right font-bold">{t('expense.amount')}</th>
                  {isOwner && group !== 'cleared' && <th scope="col" className="px-3 py-3 text-right font-bold">{t('plat3.action')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((c) => {
                  const now = state(c)
                  const account = accountName(c.account)
                  const steps = actions(c)
                  return (
                    <tr key={c.id} className="hover:bg-ground/60">
                      <td className="px-3 py-3"><button type="button" onClick={() => navigate(`/c/${c.customerId}`)} className="text-left font-bold underline-offset-2 hover:underline">{c.customer}</button></td>
                      <td className="px-3 py-3 font-semibold">{c.chequeNo ?? '—'}{c.bank && <span className="block text-xs font-normal text-muted">{c.bank}</span>}</td>
                      <td className="px-3 py-3">{c.bills?.length ? c.bills.map((b) => <button key={b.id} type="button" onClick={() => navigate(`/print/bill/${b.id}`)} className="block whitespace-nowrap underline underline-offset-2">{b.billNo}</button>) : '—'}</td>
                      <td className="whitespace-nowrap px-3 py-3">{day(c.receivedAt)}</td>
                      <td className="whitespace-nowrap px-3 py-3">{c.chequeDate ? day(c.chequeDate) : '—'}</td>
                      {group !== 'hand' && <td className="whitespace-nowrap px-3 py-3">{c.depositedOn ? day(c.depositedOn) : '—'}{account && <span className="block text-xs text-muted">{account}</span>}</td>}
                      <td className="px-3 py-3"><span className={`inline-block rounded-lg px-2 py-0.5 font-semibold ${now.tone}`}>{now.text}</span></td>
                      <td className="whitespace-nowrap px-3 py-3 text-right text-base font-bold">{formatRupees(c.amount)}</td>
                      {isOwner && group !== 'cleared' && <td className="px-3 py-2">{steps && <div className="flex flex-wrap justify-end gap-2">{steps}</div>}</td>}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <ul className="mt-1 divide-y divide-line @min-[820px]:hidden">
          {shown.map((c) => {
            const now = state(c)
            const account = accountName(c.account)
            const steps = actions(c)
            return (
              <li key={c.id} className="flex flex-col gap-2 py-3">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => navigate(`/c/${c.customerId}`)} className="text-left font-bold underline-offset-2 hover:underline">{c.customer}</button>
                    <p className="text-sm text-muted">
                      {t('cheques.number', { no: c.chequeNo ?? '—' })}{c.bank && ` · ${c.bank}`}
                      {c.bills?.map((b) => <span key={b.id}> · <button type="button" onClick={() => navigate(`/print/bill/${b.id}`)} className="underline underline-offset-2">{t('cheques.bill', { no: b.billNo })}</button></span>)}
                    </p>
                    <p className="text-sm text-muted">
                      {t('cheques.received', { date: day(c.receivedAt) })}
                      {c.chequeDate && ` · ${t('cheques.dated', { date: day(c.chequeDate) })}`}
                      {c.depositedOn && ` · ${account ? t('cheques.depositedIn', { date: day(c.depositedOn), account }) : t('cheques.depositedOn', { date: day(c.depositedOn) })}`}
                    </p>
                    <span className={`mt-1.5 inline-block rounded-lg px-2 py-0.5 text-sm font-semibold ${now.tone}`}>{now.text}</span>
                  </div>
                  <b className="shrink-0 text-lg tabular-nums">{formatRupees(c.amount)}</b>
                </div>
                {steps && <div className="flex flex-wrap gap-2">{steps}</div>}
              </li>
            )
          })}
        </ul>
      </section>
      {open && <ChequeStep {...open} today={today} accounts={data?.accounts ?? []} usual={data?.account ?? null} onClose={() => setOpen(null)}
        onDone={async (to) => { await client.invalidateQueries(); setGroup(to); setOpen(null) }} />}
    </div>
  )
}

/** The one question each step asks: which day, and which account (deposit) or what the bank wrote (bounce). */
function ChequeStep({ act, cheque, today, accounts, usual, onClose, onDone }: {
  act: Act; cheque: Cheque; today: string; accounts: { id: string; name: string }[]; usual: string | null; onClose: () => void; onDone: (to: ChequeGroup) => Promise<void>
}) {
  const { t } = useTranslation()
  const [on, setOn] = useState(today)
  const [account, setAccount] = useState(usual ?? accounts[0]?.id ?? '')
  const [reason, setReason] = useState<(typeof bounceReasons)[number]>('funds')
  const [other, setOther] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const box = 'h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-3 text-base outline-none focus:border-brand-line focus:ring-4 focus:ring-brand-line/10'

  async function save(e: FormEvent) {
    e.preventDefault()
    const problem = settleDateProblem(act, cheque, on, today)
    if (problem) { setError(t(`cheques.wrong.${problem.why}`, { date: problem.date ? day(problem.date) : '' })); return }
    if (act === 'bounce' && reason === 'other' && other.trim().length < 3) { setError(t('cheques.wrong.reason')); return }
    setError('')
    setBusy(true)
    try {
      await api(`/v1/cheques/${cheque.id}/${act}`, 'POST', {
        on, ...(act === 'deposit' ? { account: account || null } : {}), ...(act === 'bounce' ? { reason: reason === 'other' ? other.trim() : t(`cheques.reasons.${reason}`) } : {}),
      })
      await onDone(act === 'deposit' ? 'bank' : act === 'clear' ? 'cleared' : 'bounced')
      shownDone(t(`cheques.saved.${act}`, { amount: formatRupees(cheque.amount) }))
    } catch (err) {
      setError(shownError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet title={`${t(`cheques.step.${act}`)} · ${formatRupees(cheque.amount)}`} onClose={onClose}>
      <form onSubmit={(e) => void save(e)} noValidate className="flex flex-col gap-3">
        <p className="text-sm text-muted">{cheque.customer} · {t('cheques.number', { no: cheque.chequeNo ?? '—' })}. {t(`cheques.ask.${act}`)}</p>
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted">{t(`cheques.when.${act}`)}
          <input type="date" value={on} max={today} onChange={(e) => { setOn(e.target.value); setError('') }} aria-invalid={!!error} className={box} />
        </label>
        {act === 'deposit' && accounts.length > 1 && (
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">{t('cheques.into')}
            <select value={account} onChange={(e) => setAccount(e.target.value)} className={box}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </label>
        )}
        {act === 'bounce' && (
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">{t('cheques.slipReason')}
            <select value={reason} onChange={(e) => { setReason(e.target.value as typeof reason); setError('') }} className={box}>{bounceReasons.map((r) => <option key={r} value={r}>{t(`cheques.reasons.${r}`)}</option>)}</select>
          </label>
        )}
        {act === 'bounce' && reason === 'other' && (
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">{t('cheques.bounceReason')}
            <input value={other} onChange={(e) => { setOther(e.target.value.slice(0, 120)); setError('') }} className={box} />
          </label>
        )}
        {error && <p role="alert" className="text-sm font-semibold text-due">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button type="button" tone="plain" onClick={onClose}>{t('cancel')}</Button>
          <Button type="submit" busy={busy}>{t(`cheques.save.${act}`)}</Button>
        </div>
      </form>
    </Sheet>
  )
}
