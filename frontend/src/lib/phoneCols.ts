import { gridFields } from './itemDetails'
import { sizedUnits, type LineSize } from './format'
import type { Product, Unit } from './types'

/** Shops whose bill needs little more than a quantity and a rate: their phone grid fits without moving. */
const FEW = ['kirana', 'restaurant', 'sweets', 'dairy', 'water_supply', 'beauty', 'lodge', 'banquet', 'toys']
interface Line { name: string; unit: Unit; productId?: string | null; bags?: number | null; size?: LineSize | null }

/** Sold by a sheet's or a length's size (8×4 ft, 10 pieces of 7 ft). Timber by the cft has its own sheet on the bill. */
export const bySize = (l: Line) => !l.bags && sizedUnits.includes(l.unit) && l.unit !== 'cft'

/**
 * The columns of a phone's bill grid: the boxes used on every bill first, then what this kind of shop and these items ask
 * for. The same for the counter's grid and the menu's, so a shop learns it once.
 */
export function phoneCols(t: (key: string) => string, lines: readonly Line[], itemOf: (l: Line) => Product | undefined, types: readonly string[], opts: { batch?: boolean; free?: boolean; gst: boolean }) {
  const medical = types.includes('medical')
  const fields = gridFields(lines.map((l) => ({ name: l.name, hsnCode: itemOf(l)?.hsnCode })), types)
  const few = !medical && fields.length === 0 && types.every((x) => FEW.includes(x))
  const unit = !medical && lines.some((l) => l.unit !== 'piece' || !!itemOf(l)?.bagSize)
  const unitCol = (width: number) => (unit ? [{ key: 'unit', label: t('phoneBill.unit'), width, left: true }] : [])
  return { few, unit, cols: [
    ...(lines.some(bySize) ? [{ key: 'length', label: t('phoneBill.length'), width: 70 }, { key: 'width', label: t('phoneBill.width'), width: 66 }, { key: 'pieces', label: t('phoneBill.pieces'), width: 62 }] : []),
    { key: 'qty', label: t('print.qty'), width: few ? 52 : 62 }, ...(few ? unitCol(56) : []),
    { key: 'rate', label: t('print.rate'), width: few ? 56 : 74 }, ...(few ? [] : unitCol(78)),
    ...(opts.batch ? [{ key: 'batch', label: t('billLook.batch'), width: 118, left: true }] : []),
    ...fields.filter((f) => f !== 'size' || !lines.every(bySize)).map((f) => ({ key: `d:${f}`, label: t(`itemDetail.f.${f}`), width: f === 'size' || f === 'colour' ? 84 : 118, left: true })),
    ...(few ? [] : [
      ...(opts.free ? [{ key: 'free', label: t('freeQty.label'), width: 56 }] : []), ...(lines.some((l) => itemOf(l)?.mrp) ? [{ key: 'mrp', label: t('phoneBill.mrp'), width: 64 }] : []),
      { key: 'disc', label: t('billTable.disc'), width: 64 }, ...(opts.gst ? [{ key: 'gst', label: t('billLook.gst'), width: 52 }] : [])]),
  ] as { key: string; label: string; width: number; left?: boolean }[] }
}
