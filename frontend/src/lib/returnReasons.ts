import type { ShopType } from './reports'

/** Why goods came back; the server keeps expired and damaged goods off the shelf. */
export const RETURN_REASONS = ['size_fit', 'wrong_item', 'not_needed', 'doctor_changed', 'expired', 'damaged', 'other'] as const
export type ReturnReasonKind = (typeof RETURN_REASONS)[number]

/** The reasons that fit the shop: a size for clothes, a doctor's change for a chemist; clothes alone don't expire. */
export const reasonsFor = (trades: readonly ShopType[]) => RETURN_REASONS.filter((r) =>
  r === 'size_fit' ? trades.includes('clothes') : r === 'doctor_changed' ? trades.includes('medical') : r === 'expired' ? trades.some((x) => x !== 'clothes') : true)

/** A credit note's reason in the app's language: a picked reason is stored as its name ("NotNeeded"), a typed one as typed. */
export function reasonText(t: (key: string) => string, reason: string): string {
  const key = reason.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()
  return (RETURN_REASONS as readonly string[]).includes(key) ? t(`returnReason.${key}`) : reason
}

/** Where a screen leaves the distributor for the Expiry returns screen to open with. */
export const RETURN_SUPPLIER_KEY = 'returns.supplier'
