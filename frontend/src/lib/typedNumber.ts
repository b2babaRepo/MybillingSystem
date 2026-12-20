/** Keeps a number box to a number as it is typed: "1,000" is 1000 and "5 kg" is 5, never thrown away on saving. */
export function typedNumber(text: string): string {
  const [whole, ...rest] = text.replace(/[^\d.]/g, '').split('.')
  return rest.length ? `${whole}.${rest.join('')}` : whole
}
