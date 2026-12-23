import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export interface Serial {
  id: string; productId: string; productName: string; serialNo: string; status: 'in_stock' | 'sold' | 'defective' | 'returned_to_supplier' | 'replaced' | 'scrapped'; receivedOn: string; billId?: string | null; billNo: string | null; customerPhone?: string | null
  customerName: string | null; soldOn: string | null; warrantyUntil: string | null; inWarranty: boolean; warrantyRegistered: boolean
  deliveredOn?: string | null; deliveryChecks?: string[] | null; deliveryNote?: string | null
  freeServices?: number | null; freeServicesDone?: number; nextFreeServiceNo?: number | null; nextFreeServiceDue?: string | null
  /** Who it was bought from, on which purchase bill (when its serial was entered on the bill). */
  supplierName?: string | null; purchaseId?: string | null; purchaseBillNo?: string | null
  installedOn?: string | null
  /** This machine's own details for the bill: engine and chassis number, colour. */
  details?: string | null
}

/** The handover checklist for a machine (the server has the same keys, in this order). */
export const deliveryChecks = ['assembled', 'oil', 'greased', 'blades', 'test_run', 'pto', 'explained', 'manual', 'photo'] as const

/** In-stock serials of one item, for the bill's picker. Here, not on the serials screen, so the bill doesn't load that screen. */
export function useSerialsInStock(shopId: string, productId: string | null) {
  return useQuery({
    queryKey: [shopId, 'serials', productId, 'in_stock'], enabled: !!productId,
    queryFn: () => api<Serial[]>(`/v1/serials?productId=${productId}&status=in_stock`),
  }).data ?? []
}

/** A serial search: exact, or near matches (same last digits, or O/0 and I/L/1 mixed up). */
export interface SerialSearch { exact: boolean; items: Serial[] }

const jobSerialKey = 'gk-job-serial'
/** Hands a serial to the jobs screen's "new job" form (read once there). */
export function giveJobSerial(serial: string) {
  try { sessionStorage.setItem(jobSerialKey, serial) } catch { /* the form just opens empty */ }
}
export function peekJobSerial(): string {
  try { return sessionStorage.getItem(jobSerialKey) ?? '' } catch { return '' }
}
export function clearJobSerial() {
  try { sessionStorage.removeItem(jobSerialKey) } catch { /* nothing kept */ }
}

/**
 * Serial numbers in a run (BUSY's auto serials): from "GDJ00098" and 4, GDJ00098, GDJ00099, GDJ00100, GDJ00101. The
 * number at the end goes up and keeps its zeros; a serial with no number at the end gets -1, -2 and so on.
 */
export function serialRange(start: string, count: number): string[] {
  const s = start.trim().toUpperCase()
  if (!s || !(count > 0)) return []
  const n = Math.min(Math.floor(count), 500)
  const m = /^(.*?)(\d+)$/.exec(s)
  if (!m) return Array.from({ length: n }, (_, i) => (i === 0 ? s : `${s}-${i}`))
  const [, head, digits] = m
  const first = BigInt(digits)
  return Array.from({ length: n }, (_, i) => `${head}${(first + BigInt(i)).toString().padStart(digits.length, '0')}`)
}
