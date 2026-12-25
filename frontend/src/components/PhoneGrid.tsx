import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import './PhoneGrid.css'

export interface PhoneCol { key: string; label: string; width: number; /** Words, not a number: from the left. */ left?: boolean }

/**
 * A phone's bill as a grid: every field in one row, like a spreadsheet. The item's name and its amount stay in place while the
 * boxes between them move left and right (a swipe, or the arrows). Few enough fields fit, and then nothing moves.
 */
export function PhoneGrid({ cols, count, name, sub, cell, amount, under, open, onOpen, onRemove, lit }: {
  cols: PhoneCol[]; count: number; name: (row: number) => string; sub: (row: number) => ReactNode; cell: (row: number, key: string) => ReactNode; amount: (row: number) => string
  /** What opens under a row when its name is tapped: things that are not a box. */ under?: (row: number) => ReactNode
  open?: number | null; onOpen?: (row: number | null) => void; onRemove: (row: number) => void; /** The row just added or raised. */ lit?: number | null
}) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ left: false, right: false })
  const look = () => {
    const el = box.current
    if (!el) return
    const most = el.scrollWidth - el.clientWidth
    const next = { left: el.scrollLeft > 2, right: el.scrollLeft < most - 2 }
    setEdge((was) => (was.left === next.left && was.right === next.right ? was : next))
  }
  useEffect(() => {
    const el = box.current
    if (!el) return
    look()
    const watch = new ResizeObserver(look)
    watch.observe(el)
    if (el.firstElementChild) watch.observe(el.firstElementChild)
    return () => watch.disconnect()
  }, [])
  const move = (by: 1 | -1) => box.current?.scrollBy({ left: by * 160, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const long = edge.left || edge.right
  return (
    <section aria-label={t('entryGrid.title')} className="pg" data-few={cols.length <= 3 || undefined}>
      {long && (
        <div className="pg-move">
          <button type="button" aria-label={t('phoneBill.left')} disabled={!edge.left} onClick={() => move(-1)}>‹</button>
          <span>{t('phoneBill.swipe')}</span>
          <button type="button" aria-label={t('phoneBill.right')} disabled={!edge.right} onClick={() => move(1)}>›</button>
        </div>
      )}
      <div ref={box} onScroll={look} className="pg-box" data-left={edge.left || undefined} data-right={edge.right || undefined}>
        <table>
          <thead><tr><th className="pg-item">{t('print.item')}</th>{cols.map((c) => <th key={c.key} style={{ minWidth: c.width, textAlign: c.left ? 'left' : 'right' }}>{c.label}</th>)}<th><span className="sr-only">{t('remove')}</span></th><th className="pg-amt">{t('print.amount')}</th></tr></thead>
          {Array.from({ length: count }, (_, i) => (
            <tbody key={i} data-line={i} data-lit={lit === i || undefined}>
              <tr>
                <td className="pg-item">{onOpen
                  ? <button type="button" aria-expanded={open === i} onClick={() => onOpen(open === i ? null : i)}><b>{name(i)}</b><small>{sub(i)} <span aria-hidden>{open === i ? '▴' : '▾'}</span></small></button>
                  : <><b>{name(i)}</b><small>{sub(i)}</small></>}</td>
                {cols.map((c) => <td key={c.key} style={{ textAlign: c.left ? 'left' : 'right' }}>{cell(i, c.key)}</td>)}
                <td><button type="button" className="pg-x" aria-label={`${t('remove')}: ${name(i)}`} onClick={() => onRemove(i)}>×</button></td>
                <td className="pg-amt">{amount(i)}</td>
              </tr>
              {open === i && under && <tr className="pg-under"><td colSpan={cols.length + 3}><div>{under(i)}</div></td></tr>}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  )
}
