import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import './EntryGrid.css'
import type { BillCharge } from '../lib/data'
import { chargeNamed, exact } from '../lib/entryRow'
import type { billTax } from '../lib/gst'

export interface TypedCharge { kind: BillCharge['kind']; amount: string; name: string; /** Typed as a percent of the items: the amount follows them. */ percent?: string }
const KINDS = ['freight', 'packing', 'loading'] as const
const MAX = 5
const digits = (text: string) => text.replace(/[^\d.]/g, '')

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

/**
 * The band under the entry grid: other charges, tax summary, note and price on the left, the grand total on the right.
 * It shows and changes the bill screen's own bill, so the payment steps that follow carry the same figures.
 */
export function EntryFoot({ charges, setCharges, amountOf, off, offForm, setOffForm, onOff, onOffRemove, tax, taxNote, taxOpen, setTaxOpen, gst, noteOn, note, totals }: {
  charges: TypedCharge[]; setCharges: (next: TypedCharge[]) => void; amountOf: (c: TypedCharge) => number
  /** The discount on the whole bill, once given. */ off: number | null
  offForm: { value: string; percent: boolean } | null; setOffForm: (f: { value: string; percent: boolean } | null) => void; onOff: () => void; onOffRemove: () => void
  /** None when the bill carries no GST. */ tax: ReturnType<typeof billTax> | null; /** What kind of bill this is. */ taxNote: string; taxOpen: boolean; setTaxOpen: (open: boolean) => void
  /** Only for a shop that may choose. */ gst: { without: boolean; set: (without: boolean) => void } | null
  noteOn: boolean; note: ReactNode; totals: ReactNode
}) {
  const { t } = useTranslation()
  const table = useRef<HTMLTableElement>(null)
  const [noteOpen, setNoteOpen] = useState(noteOn)
  const label = (c: TypedCharge) => (c.kind === 'other' ? c.name : t(`charges.${c.kind}`))
  const change = (i: number, next: Partial<TypedCharge>) => {
    if (i < charges.length) setCharges(charges.map((c, k) => (k === i ? { ...c, ...next } : c)))
    // A figure typed first: a charge with no name yet is "Other".
    else setCharges([...charges, { kind: 'other', name: t('charges.other'), amount: '', ...next }])
  }
  const named = (text: string): Partial<TypedCharge> => {
    const kind = chargeNamed(text, KINDS.map((k) => [k, t(`charges.${k}`)]))
    return kind ? { kind, name: '' } : { kind: 'other', name: text }
  }
  const less = off !== null || offForm !== null
  // "Less" chosen: its amount is the next thing to type.
  const asked = offForm !== null && off === null
  const was = useRef(asked)
  useEffect(() => { if (asked && !was.current) document.getElementById('ef-less')?.focus(); was.current = asked }, [asked])
  const asLess = (i: number) => {
    const c = charges[i]
    setOffForm({ value: c?.percent || c?.amount || '', percent: !!c?.percent })
    if (c) setCharges(charges.filter((_, k) => k !== i))
  }
  // Enter goes to the next box of the table, as in the grid above.
  const next = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)) return
    e.preventDefault()
    const boxes = [...table.current!.querySelectorAll<HTMLElement>('input, select')]
    ;(boxes[boxes.indexOf(e.target) + 1] ?? document.getElementById('eg-save'))?.focus()
  }
  const rows = charges.length < MAX ? [...charges, null] : charges
  const igst = tax?.rows.some((r) => r.igst > 0)

  return (
    <div className="eg max-lg:hidden">
      <div className="ef">
        <div className="ef-charges">
          <datalist id="ef-names">{KINDS.map((k) => <option key={k} value={t(`charges.${k}`)} />)}</datalist>
          <table ref={table} onKeyDown={next}>
            <colgroup><col /><col style={{ width: 80 }} /><col style={{ width: 58 }} /><col style={{ width: 96 }} /><col style={{ width: 40 }} /></colgroup>
            <thead><tr><th className="eg-left">{t('entryGrid.charges')}</th><th className="eg-left">{t('entryGrid.type')}</th><th>%</th><th>{t('entryGrid.amount')}</th><th><span className="sr-only">{t('remove')}</span></th></tr></thead>
            <tbody>
              {rows.map((c, i) => (
                <tr key={i}>
                  <td className="eg-left"><input list="ef-names" maxLength={40} value={c ? label(c) : ''} placeholder={c ? undefined : t('entryGrid.chargeHint')} aria-label={t('charges.name')}
                    onChange={(e) => change(i, named(e.target.value))}
                    onBlur={() => { if (!c || label(c).trim()) return; if (amountOf(c) > 0) change(i, { kind: 'other', name: t('charges.other') }); else setCharges(charges.filter((_, k) => k !== i)) }} /></td>
                  <td className="eg-left"><select value="add" disabled={less} aria-label={t('entryGrid.type')} onChange={() => asLess(i)}><option value="add">{t('entryGrid.add')}</option><option value="less">{t('entryGrid.less')}</option></select></td>
                  <td><input inputMode="decimal" value={c?.percent ?? ''} aria-label={t('entryGrid.chargePercent')} onChange={(e) => change(i, { percent: digits(e.target.value) || undefined, amount: '' })} /></td>
                  <td><input inputMode="decimal" value={c ? (c.percent ? amountOf(c).toFixed(2) : c.amount) : ''} aria-label={t('charges.amount')} onChange={(e) => change(i, { amount: digits(e.target.value), percent: undefined })} /></td>
                  <td>{c && <button type="button" className="eg-x" aria-label={t('charges.remove')} title={t('charges.remove')} onClick={() => setCharges(charges.filter((_, k) => k !== i))}>×</button>}</td>
                </tr>
              ))}
              {less && (
                <tr>
                  <td className="eg-left eg-text">{t('billOff.amount')}</td>
                  <td className="eg-left eg-text">{t('entryGrid.less')}</td>
                  {off !== null ? <><td /><td className="eg-text">{exact(off)}</td></> : <>
                    <td><input inputMode="decimal" value={offForm!.percent ? offForm!.value : ''} aria-label={t('billOff.percent')} onChange={(e) => setOffForm({ value: digits(e.target.value), percent: true })} /></td>
                    <td><input id="ef-less" inputMode="decimal" value={offForm!.percent ? '' : offForm!.value} aria-label={t('billOff.amount')} onChange={(e) => setOffForm({ value: digits(e.target.value), percent: false })}
                      onKeyDown={(e) => { if (e.key === 'Enter' && Number(offForm!.value) > 0) { e.preventDefault(); e.stopPropagation(); onOff() } }} /></td></>}
                  <td><button type="button" className="eg-x" aria-label={t('billOff.remove')} title={t('billOff.remove')} onClick={() => (off !== null ? onOffRemove() : setOffForm(null))}>×</button></td>
                </tr>
              )}
            </tbody>
          </table>
          {asked && Number(offForm!.value) > 0 && <button type="button" className="ef-apply" onClick={onOff}>{t('entryGrid.applyLess')}</button>}
        </div>

        <div className="ef-mid">
          <Fold label={t('entryGrid.taxSummary')} open={taxOpen} onToggle={() => setTaxOpen(!taxOpen)}>
            {!tax ? <p className="ef-hint">{taxNote}</p> : tax.rows.length === 0 && tax.unset === 0 ? <p className="ef-hint">{t('entryGrid.taxNone')}</p> : <>
              {tax.rows.length > 0 && <table className="ef-tax">
                <thead><tr><th className="eg-left">GST</th><th>{t('entryGrid.taxable')}</th>{igst ? <th>IGST</th> : <><th>CGST</th><th>SGST</th></>}</tr></thead>
                <tbody>{tax.rows.map((r) => <tr key={r.rate}><td className="eg-left">{r.rate}%</td><td>{exact(r.taxable)}</td>{igst ? <td>{exact(r.igst)}</td> : <><td>{exact(r.cgst)}</td><td>{exact(r.sgst)}</td></>}</tr>)}</tbody>
              </table>}
              {tax.unset > 0 && <p className="ef-hint font-semibold text-warn">{t('gstLine.noRate', { amount: exact(tax.unset) })}</p>}
            </>}
          </Fold>
          <Fold label={t('entryGrid.note')} open={noteOpen} onToggle={() => setNoteOpen(!noteOpen)}>{note}</Fold>
          <label className="ef-price"><span>{t('entryGrid.priceKind')}</span>
            {gst ? (
              <select value={gst.without ? 'none' : 'in'} onChange={(e) => gst.set(e.target.value === 'none')}>
                <option value="in">{t('entryGrid.gstIn')}</option><option value="none">{t('gstLine.noGstBill')}</option>
              </select>
            ) : <b>{taxNote}</b>}
          </label>
          {gst?.without && <p className="rounded-xl bg-warn-soft p-2 text-sm text-warn-ink">{t('gstLine.noGstHint')}</p>}
        </div>

        {totals}
      </div>
    </div>
  )
}
