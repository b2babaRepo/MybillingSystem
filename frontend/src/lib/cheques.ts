/** A customer's cheque as the server lists it. `days`: in hand, or waiting at the bank; `late`: longer than banks take. */
export interface Cheque {
  id: string; customerId: string; customer: string; amount: number; chequeNo: string | null; bank: string | null; chequeDate: string | null
  status: 'pending' | 'cleared' | 'bounced'; receivedAt: string; settledAt: string | null; bounceNote: string | null
  depositedOn?: string | null; account?: string | null; days?: number; late?: boolean; validTill?: string | null; bills?: { id: string; billNo: string }[] | null
}

export const chequeGroups = ['hand', 'bank', 'bounced', 'cleared'] as const
export type ChequeGroup = (typeof chequeGroups)[number]
/** What banks write on a returned cheque, most common first. */
export const bounceReasons = ['funds', 'signature', 'stopped', 'old', 'other'] as const

/** Where a cheque is: still in the shop, at the bank, or settled one way or the other. */
export const chequeGroup = (c: Pick<Cheque, 'status' | 'depositedOn'>): ChequeGroup =>
  c.status === 'pending' ? (c.depositedOn ? 'bank' : 'hand') : c.status

export function groupTotal(cheques: Cheque[], group: ChequeGroup) {
  const inIt = cheques.filter((c) => chequeGroup(c) === group)
  return { count: inIt.length, total: Math.round(inIt.reduce((sum, c) => sum + c.amount, 0) * 100) / 100 }
}

/** The day in India (yyyy-mm-dd) at a moment, so a cheque dated today can go to the bank after midnight there. */
export const indiaDay = (ms: number) => new Date(ms + 19_800_000).toISOString().slice(0, 10)

/** A cheque in hand near or past its last day (three months from its date): "soon" is 15 days or less. */
export function validity(validTill: string | null | undefined, today: string): 'ok' | 'soon' | 'over' {
  if (!validTill) return 'ok'
  const left = Math.round((Date.parse(validTill) - Date.parse(today)) / 86_400_000)
  return left < 0 ? 'over' : left <= 15 ? 'soon' : 'ok'
}

/** Why a day can't be right for this step, or null: never in the future, nor before the cheque came in or was paid in. */
export function settleDateProblem(step: 'deposit' | 'clear' | 'bounce', c: Pick<Cheque, 'receivedAt' | 'depositedOn' | 'chequeDate'>, on: string, today: string):
  { why: 'future' | 'beforeReceived' | 'beforeDeposit' | 'beforeDated'; date?: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(on) || on > today) return { why: 'future' }
  const received = indiaDay(Date.parse(c.receivedAt))
  if (step !== 'deposit' && c.depositedOn && on < c.depositedOn) return { why: 'beforeDeposit', date: c.depositedOn }
  if (on < received) return { why: 'beforeReceived', date: received }
  if (step !== 'bounce' && c.chequeDate && on < c.chequeDate) return { why: 'beforeDated', date: c.chequeDate }
  return null
}

/** The bank's reason alone, out of the khata note "Cheque 004471 bounced: Not enough money". */
export const reasonOf = (note: string | null) => (note ?? '').replace(/^Cheque \S* bounced: /, '')

/** The part of a bill that cheques stand against: not bounced (`given`), and of that, not cleared yet (`waiting`). */
export function chequesOnBill(cheques: { amount: number; status: string }[] | null | undefined) {
  const sum = (keep: (s: string) => boolean) => Math.round((cheques ?? []).filter((c) => keep(c.status)).reduce((s, c) => s + c.amount, 0) * 100) / 100
  return { given: sum((s) => s !== 'bounced'), waiting: sum((s) => s === 'pending') }
}
