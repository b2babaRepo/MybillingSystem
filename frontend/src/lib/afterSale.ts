/** Apart from itemDetails: the app's first load needs this alone. Labels are itemDetails' (and the server's BillTexts). */
const ownNumber = /^\s*(serial no\.|chassis no\.|engine no\.|imei|imei 2|vehicle no\.)\s*:\s*\S/i

/** An item's details once a machine is sold: the numbers that went on the bill are not the next one's. */
export function afterSale(details: string, sold: string | null | undefined): string {
  const gone = new Set((sold ?? '').split('\n').map((x) => x.trim()))
  return details.split('\n').filter((line) => !(ownNumber.test(line) && gone.has(line.trim()))).join('\n')
}
