import { useQuery } from '@tanstack/react-query'
import { api } from './api'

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

/** What the server's master lists say an HSN takes (every trade). Empty rates: the code isn't known there. */
interface HsnRatesDto { hsn: string; rates: number[] }

/** The HSN code as 4–8 digits, or null. */
export function cleanHsn(hsn: string | null | undefined): string | null {
  const code = (hsn ?? '').replace(/\s/g, '')
  return /^\d{4,8}$/.test(code) ? code : null
}

/**
 * The usual GST rate(s) for the item's HSN, as text ("5" or "5 / 18"), when the item's rate isn't one of them, else
 * null. The fixed hardware table above wins; otherwise the master item lists on the server decide.
 */
export function useHsnRateWarning(hsn: string | null | undefined, gstRate: number | null | undefined): string | null {
  const code = cleanHsn(hsn)
  const fixed = hsnRateMismatch(code, gstRate)
  const known = expectedGst(code) != null
  const server = useQuery({
    queryKey: ['hsn-rates', code], queryFn: () => api<HsnRatesDto>(`/v1/hsn-rates?hsn=${code}`),
    enabled: code != null && gstRate != null && !known, staleTime: Infinity, retry: false,
  }).data
  if (gstRate == null || code == null) return null
  if (known) return fixed == null ? null : String(fixed)
  const rates = server?.hsn === code ? server.rates : []
  return rates.length > 0 && !rates.includes(gstRate) ? rates.join(' / ') : null
}
