import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import './FoldTable.css'
import { foldTable } from '../lib/foldTable'

/** A table at every width. Where it runs out of room its lesser columns fold under the row's name (lib/foldTable). */
export function FoldTable({ className = '', label, children }: { className?: string; label?: string; children: ReactNode }) {
  const ref = useRef<HTMLTableElement>(null)
  // After every render: rows come, go and change.
  useLayoutEffect(() => { if (ref.current) foldTable(ref.current) })
  useEffect(() => {
    const table = ref.current
    const box = table?.parentElement
    if (!table || !box || typeof ResizeObserver === 'undefined') return
    let width = box.clientWidth
    const watch = new ResizeObserver(() => { if (box.clientWidth !== width) { width = box.clientWidth; foldTable(table) } })
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  return <table ref={ref} aria-label={label} className={`fold-table ${className}`}>{children}</table>
}
