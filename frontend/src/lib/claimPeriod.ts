/** "2026-12-04" → the last full month (2026-11-01 to 2026-11-30), or the last full quarter (2026-07-01 to 2026-09-30). */
export function lastClaimPeriod(today: string, period: string): { from: string; to: string } {
  const [year, month] = today.split('-').map(Number)
  const months = period === 'quarter' ? 3 : 1
  // First month of the current month/quarter, counted from 0 in the year.
  const current = period === 'quarter' ? Math.floor((month - 1) / 3) * 3 : month - 1
  const start = new Date(Date.UTC(year, current - months, 1))
  const end = new Date(Date.UTC(year, current, 0))
  const day = (d: Date) => d.toISOString().slice(0, 10)
  return { from: day(start), to: day(end) }
}
