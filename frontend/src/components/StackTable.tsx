import { useLayoutEffect, useRef, type ReactNode } from 'react'

/**
 * A table on a computer; on a phone each row is a card that names every value, so nothing hides off the right edge.
 * The names come from the table's own headings, and a value that is only "—" is left out of the card.
 */
export function StackTable({ className = '', children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLTableElement>(null)
  // After every render: rows come and go as the bill grows.
  useLayoutEffect(() => {
    const table = ref.current
    if (!table) return
    const heads = [...table.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '')
    for (const row of table.querySelectorAll<HTMLTableRowElement>('tbody tr')) {
      let at = 0
      for (const cell of row.cells) {
        if (cell.colSpan > 1) cell.removeAttribute('data-l')
        else cell.dataset.l = heads[at] ?? ''
        cell.toggleAttribute('data-none', cell.textContent?.trim() === '—')
        at += cell.colSpan
      }
    }
  })
  return <table ref={ref} className={`stack-table ${className}`}>{children}</table>
}
