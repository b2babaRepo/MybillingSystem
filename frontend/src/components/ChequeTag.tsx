import { useTranslation } from 'react-i18next'
import { shownLocale } from '../i18n'
import type { StatementLine } from '../lib/types'

/** Where a khata line's cheque stands: not deposited yet, at the bank since a day, cleared on a day, or bounced. */
export function ChequeTag({ entry: e }: { entry: StatementLine }) {
  const { t } = useTranslation()
  if (!e.chequeStatus || e.kind === 'reversal') return null
  const day = (d: string) => new Date(d).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })
  const text = e.chequeStatus === 'bounced' ? t('cheques.onBill.bounced')
    : e.chequeStatus === 'cleared' ? t('cheques.clearedOn', { date: day(e.chequeSettledAt ?? e.occurredAt) })
    : e.chequeDepositedOn ? t('cheques.atBankSince', { date: day(e.chequeDepositedOn) }) : t('cheques.notYet')
  const tone = e.chequeStatus === 'cleared' ? 'bg-green-50 text-green-800' : e.chequeStatus === 'bounced' ? 'bg-due-soft text-due' : 'bg-warn-soft text-warn'
  return <span className={`rounded-md px-1.5 text-xs font-semibold ${tone}`}>{text}</span>
}
