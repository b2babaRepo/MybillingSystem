export interface ShelfBatch { id: string; batchNo: string; mrp: number; quantity: number; expired: boolean }
interface Line { productId?: string | null; name: string; quantity: number; freeQuantity?: number | null; unitPrice: number; batchId?: string | null }

/**
 * The first line priced above what is printed on a pack it will go out from. Same order as the server's: the batch picked,
 * then the one expiring first (as listed). Asked before the bill is saved, so a customer never leaves with a receipt for a
 * bill the server then refuses.
 */
export function aboveBatchMrp(lines: Line[], shelf: (productId: string) => ShelfBatch[] | undefined): { name: string; batch: string; mrp: number } | null {
  const left = new Map<string, number>()
  for (const line of lines) {
    const batches = line.productId ? shelf(line.productId)?.filter((b) => !b.expired) : undefined
    if (!batches?.length) continue
    let need = line.quantity + (line.freeQuantity ?? 0)
    for (const b of [...batches].sort((a, c) => Number(c.id === line.batchId) - Number(a.id === line.batchId))) {
      if (need <= 1e-9) break
      const have = left.get(b.id) ?? b.quantity
      if (have <= 0) continue
      const take = Math.min(need, have)
      left.set(b.id, have - take)
      need -= take
      if (line.unitPrice > b.mrp + 1e-9) return { name: line.name, batch: b.batchNo, mrp: b.mrp }
    }
  }
  return null
}
