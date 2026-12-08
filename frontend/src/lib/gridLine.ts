import { parseStripQty } from './stripQty'
import type { Product } from './types'

/** One row of the shared bill grid. Quantity is typed as shown ("2+4" is 2 strips and 4 tablets). */
export interface GridLine { productId: string; batchId: string; batchNo: string; expiry: string; quantity: string; rate: string }
export interface GridBatch { id: string; batchNo: string; expiry: string; mrp: number; costPrice: number | null; quantity: number; expired: boolean }

export const blankLine = (): GridLine => ({ productId: '', batchId: '', batchNo: '', expiry: '', quantity: '', rate: '' })
export const lineQty = (l: GridLine, p?: Product): number | null => parseStripQty(l.quantity, p?.unitsPerPack)

