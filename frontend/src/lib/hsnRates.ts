/**
 * GST rate a hardware / building-material HSN code should carry (rates from 22 Sep 2025).
 * Longest prefix wins, so 8-digit exceptions (bricks, hand pumps, stone blocks) beat their chapter.
 * Only codes we are sure of are listed: an unknown HSN gives no warning.
 */
const HSN_RATES: Record<string, number> = {
  // 18%: iron and steel, pipes, fasteners, plastics, sanitary, valves, paint, tiles, cement, glass, ply, stone, wire, switches, pumps, tools
  '7213': 18, '7214': 18, '7215': 18, '7306': 18, '7317': 18, '7318': 18,
  '3917': 18, '3922': 18, '6910': 18, '8481': 18,
  '3208': 18, '3209': 18, '3210': 18, '3214': 18,
  '6907': 18, '2523': 18, '7005': 18, '7007': 18, '4412': 18, '6802': 18,
  '8544': 18, '8536': 18, '8413': 18, '8205': 18,
  // 12%: clay bricks
  '69041000': 12,
  // 5%: marble and granite blocks, hand pumps
  '2515': 5, '2516': 5, '84131100': 5, '84131991': 5,
}

/** Expected GST % for an HSN, or null when the code is not in the table. */
export function expectedGst(hsn: string | null | undefined): number | null {
  const code = (hsn ?? '').replace(/\D/g, '')
  for (let len = Math.min(code.length, 8); len >= 4; len--) {
    const rate = HSN_RATES[code.slice(0, len)]
    if (rate !== undefined) return rate
  }
  return null
}

/** The rate the HSN expects when it differs from the item's rate, else null. */
export function hsnRateMismatch(hsn: string | null | undefined, gstRate: number | null | undefined): number | null {
  if (gstRate == null) return null
  const expected = expectedGst(hsn)
  return expected != null && expected !== gstRate ? expected : null
}
