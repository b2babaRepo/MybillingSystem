/**
 * The profit on a bill before it is saved (from the VedBill review: their bills show it, ours only warned per line).
 * Prices include GST, so each line's sale is taken without it; only lines whose item has a cost count, and
 * `uncosted` says how much of the bill that leaves out, so a part-costed bill isn't read as all profit.
 */
export interface ProfitLine { quantity: number; unitPrice: number; cost: number | null; gstRate: number | null }

const r2 = (n: number) => Math.round(n * 100) / 100

export function billProfit(lines: ProfitLine[], roundOff = 0) {
  let sales = 0, cost = 0, uncosted = 0
  for (const l of lines) {
    const net = (l.quantity * l.unitPrice) / (1 + (l.gstRate ?? 0) / 100)
    if (l.cost == null) { uncosted += l.quantity * l.unitPrice; continue }
    sales += net
    cost += l.quantity * l.cost
  }
  if (sales === 0) return null
  const profit = r2(sales - cost + roundOff)
  return { profit, percent: Math.round((profit / sales) * 1000) / 10, uncosted: r2(uncosted) }
}
