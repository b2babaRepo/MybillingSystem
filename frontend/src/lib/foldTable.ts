/**
 * A table on a narrow screen stays a table: columns that do not fit fold, and what they said stands under the row's name
 * ("Making ₹32/g · HUID AB12CD"). Which column carries the name and which amounts stay is read from the table itself;
 * `data-lead` and `data-keep` on a heading decide it where reading would be wrong.
 */
const SKIP = '[aria-hidden="true"], select, input, svg, .sr-only'

/** The words in a cell: pieces of one element run together, neighbours stand apart. */
export function cellText(cell: Element): string {
  let text = ''
  let last: Node | null = null
  const walk = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        if (text && last !== node && !/\s$/.test(text)) text += ' '
        text += child.textContent ?? ''
        last = node
      } else if (child instanceof Element && !child.matches(SKIP)) walk(child)
    }
  }
  walk(cell)
  return text.replace(/\s+/g, ' ').trim()
}

/** A name, not a date, a number or a bill number: more letters than digits, three of them together. */
export const isName = (text: string) => /\p{L}[\p{L}\p{M}]{2}/u.test(text) && !/^[#\d]/.test(text) && (text.match(/\p{L}/gu)?.length ?? 0) > (text.match(/\d/g)?.length ?? 0)

export interface Col { name: string; samples: string[]; control: boolean; right: boolean; lead?: boolean; keep?: boolean }
/** The column that carries the name, and the others in the order they fold: the last first, the amounts that matter last of all. */
export function foldPlan(cols: Col[]): { lead: number; order: number[] } {
  const named = cols.findIndex((c) => c.lead)
  const guess = cols.findIndex((c) => !c.right && c.name && c.samples.filter(isName).length * 2 > c.samples.length)
  const lead = named >= 0 ? named : guess >= 0 ? guess : Math.max(0, cols.findIndex((c) => c.name && !c.control))
  const free = cols.map((_, i) => i).filter((i) => i !== lead && !cols[i]!.control)
  const kept = free.filter((i) => cols[i]!.keep)
  const main = kept.length ? kept : free.filter((i) => cols[i]!.right).slice(-1)
  return { lead, order: [...free.filter((i) => !main.includes(i)).reverse(), ...main.slice(1).reverse()] }
}

const spanOf = (cell: HTMLTableCellElement) => Number(cell.dataset.span ?? cell.colSpan) || 1

/** Folds the table to its box; safe to call again after any change. */
export function foldTable(table: HTMLTableElement) {
  const box = table.parentElement
  const heads = [...(table.tHead?.rows[table.tHead.rows.length - 1]?.cells ?? [])]
  if (!box || !heads.length || !box.clientWidth) return
  const rows = [...table.tBodies].flatMap((b) => [...b.rows])
  const foot = [...(table.tFoot?.rows ?? [])]
  const spanned = [...rows, ...foot].filter((r) => [...r.cells].some((c) => spanOf(c) > 1))
  const cut = new Set<number>()
  const apply = () => {
    if (cut.size) table.dataset.cut = [...cut].map((i) => i + 1).join(' ')
    else delete table.dataset.cut
    // A cell over several columns shrinks by those that folded.
    for (const row of spanned) {
      row.dataset.spans = ''
      let at = 0
      for (const cell of row.cells) {
        const span = spanOf(cell)
        const left = Array.from({ length: span }, (_, k) => at + k).filter((i) => !cut.has(i)).length
        if (span > 1) { cell.dataset.span = String(span); cell.colSpan = Math.max(1, left) }
        cell.toggleAttribute('data-gone', left === 0)
        at += span
      }
    }
  }
  // On a phone a row's buttons stand on a line of their own across the row, so they take no column from the words.
  const plainRows = rows.filter((r) => ![...r.cells].some((c) => spanOf(c) > 1) && r.cells.length === heads.length)
  const acts = box.clientWidth < 480 && heads.length > 2 && plainRows.some((r) => (r.cells[r.cells.length - 1]?.querySelectorAll('button, a').length ?? 0) > 1)
  table.toggleAttribute('data-acts', acts)
  for (const row of plainRows) row.style.removeProperty('--acts')
  const seatActs = () => { if (acts) for (const row of plainRows) { const h = row.cells[row.cells.length - 1]!.offsetHeight; if (h > 20) row.style.setProperty('--acts', `${h}px`) } }
  const tooWide = () => table.offsetWidth > box.clientWidth + 1
  delete table.dataset.tight
  apply()
  const old = table.querySelectorAll('[data-fold]')
  if (!tooWide()) { old.forEach((c) => c.removeAttribute('data-fold')); seatActs(); return }

  const plain = rows.filter((r) => !('spans' in r.dataset))
  const sample = plain.slice(0, 6)
  const cols = heads.map((th, i): Col => ({
    name: th.dataset.name ?? cellText(th), lead: 'lead' in th.dataset, keep: 'keep' in th.dataset, right: th.classList.contains('text-right'),
    control: sample.some((r) => r.cells[i]?.querySelector('button, a, input, select')), samples: sample.map((r) => (r.cells[i] ? cellText(r.cells[i]!) : '')).filter(Boolean),
  }))
  const { lead, order } = foldPlan(cols)
  for (const i of order) {
    if (!tooWide()) break
    cut.add(i)
    apply()
  }
  // Its buttons go one under another before anything runs off the edge.
  if (tooWide()) table.dataset.tight = ''
  // Boxes to type in take all the room: the amount that matters most stands under the name too.
  const last = cols.findIndex((c, i) => i !== lead && !c.control && !cut.has(i))
  if (tooWide() && last >= 0) { cut.add(last); apply() }
  const folded = [...cut].sort((a, b) => a - b)
  for (const row of [...plain, ...foot]) {
    const cells: (HTMLTableCellElement | undefined)[] = []
    for (const cell of row.cells) for (let k = 0; k < spanOf(cell); k++) cells.push(k ? undefined : cell)
    const said = folded.map((i) => {
      const text = cells[i] ? cellText(cells[i]!) : ''
      return text && text !== '—' ? `${cols[i]!.name} ${text}`.trim() : ''
    }).filter(Boolean).join(' · ')
    const holder = cells[lead] ?? cells.slice(0, lead + 1).reverse().find(Boolean) ?? row.cells[0]
    for (const cell of row.cells) if (cell !== holder) cell.removeAttribute('data-fold')
    if (holder && said) holder.dataset.fold = said
    else holder?.removeAttribute('data-fold')
  }
  seatActs()
}
