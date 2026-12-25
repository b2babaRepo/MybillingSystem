import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import './EntryGrid.css'
import type { BillCharge } from '../lib/data'

export interface TypedCharge { kind: BillCharge['kind']; amount: string; name: string; /** Typed as a percent of the items: the amount follows them. */ percent?: string }

/** The card at the right end of the band: how the grand total is made up, and the button that takes the bill on. */
export function TotalCard({ rows, total, action, disabled, onAction }: { rows: [label: string, value: string][]; total: string; action: string; disabled: boolean; onAction: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="ef-total">
      {rows.map(([label, value]) => <p key={label}><span>{label}</span><span>{value}</span></p>)}
      <p className="ef-grand"><span>{t('entryGrid.grand')}</span><b>{total}</b></p>
      <button type="button" id="eg-save" disabled={disabled} onClick={onAction}>{action}</button>
    </div>
  )
}

/** A heading in the band that opens and closes what is under it. */
export function Fold({ label, open, onToggle, children }: { label: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div>
      <button type="button" className="ef-fold" aria-expanded={open} onClick={onToggle}>{label}
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={open ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} /></svg>
      </button>
      {open && children}
    </div>
  )
}
