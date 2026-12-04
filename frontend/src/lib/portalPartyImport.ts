import { splitLine } from './catalogue'

export interface PortalPartyRow { name: string; code: string | null; gstin: string | null }

// The portal's party report names its columns its own way: "Party Name", "Party Code", "GSTIN No." and so on.
const GSTIN = /gst/i
const CODE = /code|\bid\b|party\s*no/i
const NAME = /name|party|customer/i
const looksLikeGstin = (cell: string) => /^\d{2}[A-Z0-9]{13}$/i.test(cell.replace(/\s/g, ''))

/**
 * A company portal's party list from a paste or a CSV. A header row says which column is which, in any order (GSTIN
 * and code are looked for before the name, since "Party Code" also says "party"). Without one: name, code, GSTIN.
 * Lines with no name are left out. A GSTIN in the code column is moved to where it belongs.
 */
export function parsePortalParties(text: string): PortalPartyRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
  const first = lines[0] ? splitLine(lines[0]) : []
  const taken = new Set<number>()
  const find = (pattern: RegExp) => {
    const i = first.findIndex((c, x) => !taken.has(x) && pattern.test(c))
    if (i >= 0) taken.add(i)
    return i
  }
  const hasHeader = first.some((c) => NAME.test(c)) && !first.some(looksLikeGstin)
  const columns = hasHeader ? { gstin: find(GSTIN), code: find(CODE), name: find(NAME) } : { name: 0, code: 1, gstin: 2 }
  const cell = (cells: string[], i: number) => (i >= 0 ? (cells[i] ?? '').trim() : '')
  return (hasHeader ? lines.slice(1) : lines).map((line) => {
    const cells = splitLine(line)
    let code = cell(cells, columns.code) || null
    let gstin = cell(cells, columns.gstin).replace(/\s/g, '').toUpperCase() || null
    if (!gstin && code && looksLikeGstin(code)) [gstin, code] = [code.replace(/\s/g, '').toUpperCase(), null]
    return { name: cell(cells, columns.name).replace(/\s+/g, ' '), code, gstin }
  }).filter((r) => r.name.length >= 2)
}
