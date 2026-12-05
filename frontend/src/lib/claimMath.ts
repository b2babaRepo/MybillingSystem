/**
 * The claim formulas, the same as the server's ClaimMath (Ledger/ClaimRules.cs): the bill shows what a sale will earn
 * back before it is saved. Amounts before GST, rounded to the paisa (half away from zero).
 */
export interface ClaimHintRule { id: string; name: string; type: 'price_difference' | 'flat_percent' | 'per_unit' | 'free_goods'; percent: number | null; perUnit: number | null; buyQty: number | null; freeQty: number | null }

export interface ClaimHint { productId: string; supplierId: string; company: string; dp: number | null; listPrice: number | null; margin: number; rules: ClaimHintRule[] }

const paisa = (n: number) => Math.sign(n) * Math.round(Math.abs(n) * 100 + 1e-9) / 100

/** (DP − rate × (1 − m)) × qty when sold below the list price; never below 0. */
export const priceSupport = (rate: number, qty: number, dp: number, list: number, margin: number) =>
  rate < list ? Math.max(0, paisa((dp - rate * (1 - margin / 100)) * qty)) : 0

export function applyRule(rule: ClaimHintRule, rate: number, qty: number, dp: number | null, list: number | null, margin: number): number | null {
  switch (rule.type) {
    case 'price_difference': return dp !== null && list !== null ? priceSupport(rate, qty, dp, list, margin) : null
    case 'flat_percent': return rule.percent !== null ? paisa((rate * qty * rule.percent) / 100) : null
    case 'per_unit': return rule.perUnit !== null ? paisa(qty * rule.perUnit) : null
    case 'free_goods': return rule.buyQty && rule.freeQty !== null && dp !== null ? paisa(Math.floor(qty / rule.buyQty) * rule.freeQty * dp) : null
  }
}

/**
 * What one bill line earns back from its company, and the shop's margin on it after the claim ((rate − DP) × qty +
 * claim, when the DP is known). Null when nothing is earned.
 */
export function lineClaim(hint: ClaimHint, rate: number, qty: number): { claim: number; perUnit: number; marginAfter: number | null } | null {
  if (!(rate > 0) || !(qty > 0)) return null
  const claim = paisa(hint.rules.reduce((sum, r) => sum + (applyRule(r, rate, qty, hint.dp, hint.listPrice, hint.margin) ?? 0), 0))
  if (claim <= 0) return null
  return { claim, perUnit: paisa(claim / qty), marginAfter: hint.dp !== null ? paisa((rate - hint.dp) * qty + claim) : null }
}
