const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The next time this day of the year comes round (today counts). */
export function nextOn(month: number, day: number, today = new Date()): string {
  const year = today.getFullYear()
  const thisYear = new Date(year, month - 1, day)
  return iso(thisYear >= new Date(year, today.getMonth(), today.getDate()) ? thisYear : new Date(year + 1, month - 1, day))
}
