import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import './PieceTiles.css'

const icon = (d: string) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
export type PieceView = 'whole' | 'bill' | 'grid'
const VIEWS: { key: PieceView; d: string }[] = [
  { key: 'whole', d: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' },
  { key: 'bill', d: 'M4 5h16v14H4zM14 5v14' },
  { key: 'grid', d: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14' },
]

/** Pictures | Beside the bill | Grid, and From estimate: they stand in the same bar as the search. */
export function PieceTools({ view, wide, onView, faces }: { view: PieceView; wide: boolean; onView: (v: PieceView) => void; /** Menu | Counter above changes pictures to grid and back: no second switch here. */ faces?: boolean }) {
  const { t } = useTranslation()
  return (
    <>
      {!faces && <span role="group" aria-label={t('pieceShow.layout')} className="pt-view">
        {VIEWS.map(({ key, d }) => (
          <button key={key} type="button" aria-pressed={view === key} onClick={() => onView(key)} title={key === 'whole' ? t('pieceShow.whole') : key === 'bill' && wide ? t('pieceShow.beside') : undefined}>
            {icon(d)}{t(key === 'grid' ? 'entryGrid.grid' : key === 'whole' ? 'pieceShow.pictures' : wide ? 'pieceShow.besideShort' : 'pieceShow.theBill')}</button>
        ))}
      </span>}
    </>
  )
}

/** The bar along the top of the jewellery counter's pictures and its grid: the one search box, the views and Customer view. */
export function PieceHead({ children, tools, note, forCustomer, onCustomer, error }: { /** The search box itself. */ children: ReactNode; tools: ReactNode; /** Opens under the bar: the open estimates. */ note?: ReactNode; forCustomer: boolean; onCustomer: () => void; error: string }) {
  const { t } = useTranslation()
  return (
    <div className="pt-top">
      <div className="pt-head">
        {children}
        {tools}
        {/* Customer view is opened from More; while it is on, this ends it. */}
        {forCustomer && <button type="button" className="pt-cv" onClick={onCustomer}>{t('pieceShow.customerEnd')}</button>}
      </div>
      {error && <p role="alert" className="bg-due-soft px-4 py-2 font-semibold text-due">{error}</p>}
      {note && <div className="pt-note">{note}</div>}
    </div>
  )
}

export const FindIcon = () => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
