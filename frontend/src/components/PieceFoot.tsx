import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import './EntryGrid.css'
import { exact } from '../lib/entryRow'
import { priceBeforeTax, type JewelleryQuote } from '../lib/jewellery'
import { Fold, TotalCard } from './EntryFoot'

/** The band under the jewellery grid: old gold and tax, then how the total is made up. The figures are the server's own. */
export function PieceFoot({ away, quote, count, old, taxNote, action, onAction }: {
  /** The goods go to another state: IGST. */ away: boolean; quote: JewelleryQuote | null; count: number; old: ReactNode; taxNote: string
  action: string; onAction: () => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const sum = (of: (l: JewelleryQuote['lines'][number]) => number) => Math.round((quote?.lines ?? []).reduce((n, l) => n + of(l), 0) * 100) / 100
  const row = (label: string, value: number): [string, string][] => (value === 0 ? [] : [[label, exact(value)]])
  return (
    <div className="eg">
      <div className="ef">
        <div className="ef-charges">{old}</div>
        <div className="ef-mid">
          <Fold label={t('entryGrid.taxSummary')} open={open} onToggle={() => setOpen(!open)}>
            {quote?.gstCharged ? (
              <table className="ef-tax">
                <thead><tr><th className="eg-left">GST</th><th>{t('entryGrid.taxable')}</th><th>GST ₹</th></tr></thead>
                <tbody><tr><td className="eg-left">3%</td><td>{exact(quote.taxable)}</td><td>{exact(quote.gst)}</td></tr></tbody>
              </table>
            ) : <p className="ef-hint">{quote ? taxNote : t('entryGrid.taxNone')}</p>}
          </Fold>
        </div>
        <TotalCard total={quote ? exact(quote.toPay) : count > 0 ? '…' : exact(0)} action={action} disabled={!quote || count === 0} onAction={onAction} rows={[
          ...row(t('jwl.colMetal'), sum((l) => l.metalValue)), ...row(t('jwl.colWastage'), sum((l) => l.wastageValue)), ...row(t('jwl.colMaking'), sum((l) => l.makingAmount)),
          ...row(t('jwl.colStones'), sum((l) => l.stoneValue)), ...row(t('jwl.otherCharges'), sum((l) => l.hallmarkCharge)), ...row(t('discount.total'), -sum((l) => l.discount ?? 0)),
          [t('pieceShow.count', { count }), exact(quote ? priceBeforeTax(quote) : 0)],
          ...(quote?.gstCharged ? row(t(quote.gstIncluded ? 'jwl.gstInside' : away ? 'jwl.igst3' : 'jwl.gst3'), quote.gst) : []), ...row(t('jwl.roundOff'), quote?.roundOff ?? 0), ...row(t('jwl.lessOld'), -(quote?.oldMetalValue ?? 0)),
        ]} />
      </div>
    </div>
  )
}
