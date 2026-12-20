import { splitLine } from './catalogue'

/** One application on the government's panchayat list. Caste category is on the list too; it is dropped here and never sent. */
export interface ListRow {
  referenceNo: string
  registrationId: string | null
  name: string
  district: string | null
  block: string | null
  panchayat: string | null
  village: string | null
  implement: string
  make: string | null
  appliedOn: string | null
  scheme: string | null
  status: string | null
}

export interface ListArea { district: string; block: string; panchayat: string }

export interface ParsedList {
  area: ListArea
  rows: ListRow[]
  /** Applications the farmer hasn't finished: left out. */
  unfinished: number
  /** Application numbers Excel has rounded off ("1.7032E+15"): left out, since they can't be matched. */
  damaged: number
}

export type ListProblem = 'oldExcel' | 'notList' | 'noNumbers' | 'totals'
export class ListError extends Error {
  problem: ListProblem
  constructor(problem: ListProblem) {
    super(problem)
    this.problem = problem
  }
}

const HEADS = {
  referenceNo: /^(referenceno|referencenumber|refno)$/, registrationId: /^(registrationid|registrationno)$/, name: /^(farmername|name)$/, village: /^village(name)?$/, scheme: /^scheme(name)?$/,
  implement: /^implement(name)?$/, make: /^make$/, status: /^status$/, appliedOn: /^(applicationdate|applydate)$/, district: /^district(name)?$/, block: /^block(name)?$/, panchayat: /^(panchayat|grampanchayat)(name)?$/,
}
type Head = keyof typeof HEADS
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const tidy = (s: string | undefined) => {
  const out = (s ?? '').replace(/[\s\u00a0]+/g, ' ').trim()
  return out === '' || out === '-' ? null : out
}

/** "07/11/2026" (the portal's day first) or Excel's day count, as "2026-11-07". */
export function listDate(text: string | null): string | null {
  if (!text) return null
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(text)
  if (m) {
    const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
    const at = new Date(`${iso}T00:00:00Z`)
    return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(iso) ? iso : null
  }
  if (/^\d{5}(\.\d+)?$/.test(text)) return new Date((Math.floor(Number(text)) - 25_569) * 86_400_000).toISOString().slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const decode = (s: string) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, code: string) => {
  if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? all
  const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
})

/** The cells of a web page or of an ".xls" that is really a web page, as government sites often export. Text only: nothing in it runs. */
function htmlCells(html: string): string[][] {
  return html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ')
    .replace(/<\/t[dh]\s*>/gi, '\t').replace(/<\/(tr|div|p|h\d|table|li)\s*>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
    .split('\n').map((line) => line.split('\t').map((c) => decode(c).trim()))
}

/** A pasted page or sheet (tabs) or a CSV (commas). */
export function textCells(text: string): string[][] {
  if (/<t(able|r|d)\b/i.test(text)) return htmlCells(text)
  return text.split(/\r?\n/).map((line) => (line.includes('\t') ? line.split('\t').map((c) => c.trim().replace(/^"(.*)"$/, '$1')) : splitLine(line)))
}

/** District, block and panchayat as written above the table: "District : Buxar", or the name in the next cell or line. */
function areaAbove(cells: string[]): ListArea {
  const area: ListArea = { district: '', block: '', panchayat: '' }
  const label = /^(district|block|panchayat)\s*(?:name)?\s*:\s*(.*)$/i
  cells.forEach((cell, i) => {
    const m = label.exec(cell)
    if (!m) return
    const next = cells[i + 1] ?? ''
    const value = m[2].trim() || (label.test(next) || next.includes(':') ? '' : next)
    if (value) area[m[1].toLowerCase() as keyof ListArea] = value
  })
  return area
}

export function parseList(cells: string[][]): ParsedList {
  const headAt = cells.findIndex((r) => r.some((c) => HEADS.implement.test(plain(c))) && r.some((c) => HEADS.name.test(plain(c))))
  // The district, block and panchayat reports only count applications; the farmers are one step further down.
  if (headAt < 0) throw new ListError(cells.some((r) => r.some((c) => /^total(app|application)s?$/.test(plain(c)))) ? 'totals' : 'notList')
  const at = {} as Record<Head, number>
  for (const key of Object.keys(HEADS) as Head[]) at[key] = cells[headAt].findIndex((c) => HEADS[key].test(plain(c)))
  // The "DDAE Verified Applications" list has no application number, so a farmer on it can't be matched next time.
  if (at.referenceNo < 0) throw new ListError('noNumbers')

  const area = areaAbove(cells.slice(0, headAt).flat().map((c) => tidy(c) ?? '').filter(Boolean))
  const rows = new Map<string, ListRow>()
  let unfinished = 0
  let damaged = 0
  for (const r of cells.slice(headAt + 1)) {
    const cell = (key: Head) => (at[key] < 0 ? null : tidy(r[at[key]]))
    const referenceNo = cell('referenceNo')?.replace(/^'/, '') ?? ''
    const name = cell('name')
    const implement = cell('implement')
    if (!name || !implement) continue
    // Excel keeps 15 digits: the portal's 18-digit number loses its zeros in front and its last digits.
    if (/e\+?\d+$/i.test(referenceNo) || /^[1-9]\d{15}$/.test(referenceNo)) { damaged++; continue }
    if (!/^\d{10,30}$/.test(referenceNo)) continue
    const status = cell('status')
    if (status && /not\s*finali/i.test(status)) { unfinished++; continue }
    rows.set(referenceNo, {
      referenceNo, registrationId: cell('registrationId'), name, village: cell('village'), implement, make: cell('make'), appliedOn: listDate(cell('appliedOn')),
      scheme: cell('scheme'), status, district: cell('district'), block: cell('block'), panchayat: cell('panchayat'),
    })
  }
  if (rows.size === 0 && unfinished === 0 && damaged === 0) throw new ListError('notList')
  return { area, rows: [...rows.values()], unfinished, damaged }
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** The first sheet of a real .xlsx workbook, as text cells. */
async function xlsxCells(bytes: Uint8Array): Promise<string[][]> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let end = bytes.length - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new ListError('notList')
  const text = new TextDecoder()
  const files = new Map<string, { at: number; size: number; packed: boolean }>()
  let p = view.getUint32(end + 16, true)
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    const nameLength = view.getUint16(p + 28, true)
    files.set(text.decode(bytes.subarray(p + 46, p + 46 + nameLength)), { at: view.getUint32(p + 42, true), size: view.getUint32(p + 20, true), packed: view.getUint16(p + 10, true) === 8 })
    p += 46 + nameLength + view.getUint16(p + 30, true) + view.getUint16(p + 32, true)
  }
  const read = async (name: string) => {
    const f = files.get(name)
    if (!f) return ''
    const start = f.at + 30 + view.getUint16(f.at + 26, true) + view.getUint16(f.at + 28, true)
    const data = bytes.subarray(start, start + f.size)
    return text.decode(f.packed ? await inflate(data) : data)
  }
  const words = (xml: string) => [...xml.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map((m) => decode(m[1] ?? '')).join('')
  const shared = [...(await read('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => words(m[1]))
  const sheet = [...files.keys()].filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))[0]
  if (!sheet) throw new ListError('notList')
  return [...(await read(sheet)).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map((row) => {
    const out: string[] = []
    for (const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1]
      const col = ref ? [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : out.length
      const kind = /\bt="(\w+)"/.exec(c[1])?.[1]
      const v = /<v>([\s\S]*?)<\/v>/.exec(c[2] ?? '')?.[1] ?? ''
      out[col] = kind === 's' ? shared[Number(v)] ?? '' : kind === 'inlineStr' ? words(c[2] ?? '') : decode(v)
    }
    return Array.from(out, (x) => x ?? '')
  })
}

/** Reads a downloaded list: a real workbook, the web-page kind named .xls, or CSV. */
export async function readListFile(file: Blob): Promise<ParsedList> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return parseList(await xlsxCells(bytes))
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new ListError('oldExcel')
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8'
  return parseList(textCells(new TextDecoder(encoding).decode(bytes)))
}
