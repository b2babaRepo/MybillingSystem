/** The number in what was typed: "1,000" and "5 kg" are read as 1000 and 5. A minus stays, so it is refused in words, never saved as a plus. */
export function typedNumber(text: string): string {
  const minus = /^\s*-/.test(text) ? '-' : ''
  const [whole, ...rest] = text.replace(/[^\d.]/g, '').split('.')
  return minus + (rest.length ? `${whole}.${rest.join('')}` : whole)
}
