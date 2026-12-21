/** Strips and loose tablets in a quantity: 1.333 of 15 is 1 strip and 5 tablets. */
export function stripsOf(quantity: number, perPack: number) {
  const all = Math.round(quantity * perPack)
  return { strips: Math.floor(all / perPack), tablets: all % perPack }
}

/** What a pack of tablets is called: older medicines were saved as pieces, but nobody asks for "1 pc" of tablets. */
export const packName = (unit: string) => (unit === 'piece' ? 'strip' : unit)

/** "2 tablets", "1 strip + 5 tablets": how a chemist says it, never 0.133 strips. */
export function stripText(quantity: number, perPack: number, unit: string, t: (key: string, o: { count: number }) => string): string {
  const { strips, tablets } = stripsOf(quantity, perPack)
  const said = [strips ? `${strips} ${t(`units.${packName(unit)}`, { count: strips })}` : null, tablets ? t('stripSale.tablets', { count: tablets }) : null].filter(Boolean).join(' + ')
  return said || String(quantity)
}

const r3 = (n: number) => Math.round(n * 1000) / 1000

/** Two quantities together; by whole tablets when it has them, so 2 of 15 and 2 of 15 make 4 of 15 (0.267, not 0.266). */
export const addStrips = (a: number, b: number, perPack?: number | null) => (!perPack || perPack <= 1 ? r3(a + b) : r3(Math.round((a + b) * perPack) / perPack))

/** Where − and + take a medicine: a strip at a time, or a tablet while a strip is open. 0: the line goes. */
export function stripStep(quantity: number, by: 1 | -1, perPack: number): number {
  const all = Math.round(quantity * perPack)
  return Math.max(0, r3((all + by * (all % perPack ? 1 : perPack)) / perPack))
}
