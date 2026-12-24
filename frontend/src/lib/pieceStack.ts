import type { JewelleryPiece } from './jewellery'

/**
 * Pieces nobody could tell apart (ten 10 g silver coins) share one tile with a count. Each still has its own tag, so
 * "one more" puts the next one's tag on the bill. A piece with its own photo or a stone certificate stands alone, and so
 * does one out on approval.
 */
export function stackAlike(pieces: JewelleryPiece[]): JewelleryPiece[][] {
  const stacks = new Map<string, JewelleryPiece[]>()
  for (const p of pieces) {
    const alone = !!p.photoAt || p.onApproval || !!p.stones?.some((s) => s.certNo)
    const key = alone ? p.id : JSON.stringify([p.name.trim().toLowerCase(), p.category, p.metal, p.purity, p.gross, p.stone, p.net, p.wastagePercent, p.makingType, p.makingValue, p.stoneValue, p.hallmarkCharge, p.fixedPrice, p.stones ?? []])
    const known = stacks.get(key)
    if (known) known.push(p)
    else stacks.set(key, [p])
  }
  return [...stacks.values()]
}

/** "J-34, J-36 +2": the first tags of a stack. */
export function tagsShort(pieces: JewelleryPiece[], most = 2): string {
  return pieces.slice(0, most).map((p) => `J-${p.tagNo}`).join(', ') + (pieces.length > most ? ` +${pieces.length - most}` : '')
}
