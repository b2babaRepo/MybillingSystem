// Spots an item that is probably already in the shop under a slightly different spelling
// ("Panner Masala" vs "paneer masala"), so the shop does not end up with two of it.
const squash = (s: string) => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/(\p{L})\1+/gu, '$1')

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = keep
    }
  }
  return row[b.length]
}

export function similarNames(name: string, existing: string[], max = 3): string[] {
  const n = squash(name)
  if (n.length < 4) return []
  const allowed = n.length >= 10 ? 2 : 1
  return existing.filter((e) => { const m = squash(e); return m === n || distance(m, n) <= allowed }).slice(0, max)
}
