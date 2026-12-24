/** Why a lot's tags don't match the supplier's bill. */
export type LotReason = 'scale' | 'thread' | 'short' | 'returned'

/**
 * How far the tags may be from the bill with nothing wrong, as the server checks: a 0.01 g scale may be out by half its
 * last digit on each piece; at least 0.010 g, never over 0.100 g.
 */
export const lotTolerance = (pieces: number) => Math.min(0.1, Math.max(0.01, Math.round(pieces * 5) / 1000))

/** The reasons that can explain a lot: pieces that are missing did not come or went back; extra weight is never "short". */
export function lotReasons(diff: number, missing: boolean): LotReason[] {
  if (missing) return diff > 0 ? [] : ['short', 'returned']
  return diff > 0 ? ['scale', 'thread'] : ['scale', 'thread', 'short', 'returned']
}
