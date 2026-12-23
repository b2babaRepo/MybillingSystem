/** A bill number as it will print, for the settings preview: the server's BillNumbers.Text. */
export function billNumberText(shortName: string, short: boolean, year: string, number: number): string {
  if (!shortName) return `${year}/${String(number).padStart(4, '0')}`
  if (!short) return `${shortName}/${year}/${String(number).padStart(4, '0')}`
  return `${shortName}${/\d$/.test(shortName) ? '-' : ''}${String(number).padStart(3, '0')}/${year.slice(2)}`
}

/** India's financial year, April to March: "2026-27". */
export function financialYear(on: Date): string {
  const start = on.getMonth() >= 3 ? on.getFullYear() : on.getFullYear() - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}
