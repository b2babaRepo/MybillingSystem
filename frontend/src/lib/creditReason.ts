import type { TFunction } from 'i18next'
import { api } from './api'
import { ask } from './ask'
import { formatRupees } from './format'

interface CreditBreach { kind: 'rupees' | 'bills' | 'days'; limit: number; actual: number }

/**
 * The owner, saving a credit bill that breaks one of the customer's credit rules (rupees, unpaid bills or days): asks
 * why, and the reason goes in the audit log with the bill. Undefined: nothing to ask (no rule broken, the limits only
 * warn, or the shop is offline: the bill still saves). Null: the owner cancelled, so don't save.
 */
export async function ownerCreditReason(customerId: string, onKhata: number, t: TFunction): Promise<string | null | undefined> {
  if (!(onKhata > 0)) return undefined
  let breach: CreditBreach | undefined
  try {
    breach = await api<CreditBreach | undefined>(`/v1/customers/${customerId}/credit-check?onKhata=${onKhata}`)
  } catch {
    return undefined
  }
  if (!breach) return undefined
  const rule = t(`creditRules.broken.${breach.kind}`, {
    limit: breach.kind === 'rupees' ? formatRupees(breach.limit) : breach.limit,
    actual: breach.kind === 'rupees' ? formatRupees(breach.actual) : breach.actual,
    count: breach.actual,
  })
  const reason = await ask(t('creditRules.reasonAsk', { rule }))
  return reason === null ? null : reason.trim().slice(0, 200)
}
