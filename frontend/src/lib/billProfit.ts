/** One line as the bill profit needs it: what it sells for, how many, what one cost, and the GST inside the price. */
export interface ProfitLine { quantity: number; unitPrice: number; cost: number | null | undefined; gstRate: number | null | undefined }

export interface BillProfit {
  /** Profit on the lines with a cost, without the GST in the price. */
  profit: number
  /** Margin on those lines, in percent; null when none has a cost. */
  percent: number | null
  /** Lines with no cost (or one that looks mistyped): left out, so the owner knows the figure is partial. */
  uncosted: number
}

const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * The goods profit on a bill being made, as the month statement counts it: price less GST (on a tax invoice) less cost.
 * A cost over three times the price was typed for something else (a whole box for one piece) and is left out, as on the line.
 */
export function billProfit(lines: ProfitLine[], taxInvoice: boolean): BillProfit {
  let profit = 0
  let sales = 0
  let uncosted = 0
  for (const l of lines) {
    if (!(l.quantity > 0) || !(l.unitPrice > 0)) continue
    const net = taxInvoice ? l.unitPrice / (1 + (l.gstRate ?? 0) / 100) : l.unitPrice
    if (l.cost == null || l.cost > net * 3) { uncosted++; continue }
    sales += net * l.quantity
    profit += (net - l.cost) * l.quantity
  }
  return { profit: r2(profit), percent: sales > 0 ? Math.round((profit / sales) * 1000) / 10 : null, uncosted }
}
