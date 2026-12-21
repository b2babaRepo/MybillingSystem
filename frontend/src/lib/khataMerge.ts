import type { PaymentMode, StatementLine } from './types'

/** A bill's line with what was paid for it at the counter folded in. */
export type MergedLine<T extends StatementLine = StatementLine> = T & {
  /** The bill's full amount, when a counter payment was folded into this line. */
  billAmount?: number
  /** Paid at the counter for this bill. */
  paidNow?: number
  paidModes?: PaymentMode[]
}

/**
 * A bill paid at the counter is kept as two entries: the bill (udhaar) and the payment (jama) carrying the same billId.
 * On the khata that reads as if the customer borrowed and repaid, so fold the payment into the bill's line: a fully
 * paid bill shows as one "paid" line that leaves the balance where it was, a part-paid one shows only what went on
 * the khata. Only entries written together (nothing between them, none removed, none waiting to sync) are folded.
 * Entries come oldest first.
 */
export function foldCounterPayments<T extends StatementLine & { pending?: boolean }>(entries: T[]): MergedLine<T>[] {
  const out: MergedLine<T>[] = []
  for (const e of entries) {
    const prev = out[out.length - 1]
    if (
      prev && e.kind === 'payment' && e.amount < 0 && e.billId && !e.isReversed && !e.pending &&
      prev.billId === e.billId && !prev.isReversed && !prev.pending && (prev.kind === 'credit' || prev.paidNow != null)
    ) {
      const bill = prev.billAmount ?? prev.amount
      const paid = (prev.paidNow ?? 0) - e.amount
      if (paid > bill + 0.005) { out.push(e); continue }
      const modes = prev.paidModes ?? []
      out[out.length - 1] = {
        ...prev,
        billAmount: bill,
        paidNow: Math.round(paid * 100) / 100,
        paidModes: e.paymentMode && !modes.includes(e.paymentMode) ? [...modes, e.paymentMode] : modes,
        amount: Math.round((bill - paid) * 100) / 100,
        runningBalance: e.runningBalance,
      }
      continue
    }
    out.push(e)
  }
  return out
}
