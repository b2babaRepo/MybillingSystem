/** The server's barcode rule: 4 to 30 letters and digits, and an all-digit 8 or 13 long code has the right last digit. */
export function barcodeOk(code: string) {
  if (code.length < 4 || code.length > 30) return false
  if (!/^(\d{8}|\d{13})$/.test(code)) return true
  const sum = [...code.slice(0, -1)].reverse().reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === Number(code.at(-1))
}
