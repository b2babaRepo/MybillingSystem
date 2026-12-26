import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { formatRupees } from '../lib/format'
import { useBackToClose } from '../lib/backClose'
import { useBillsGoThemselves } from '../lib/shopWhatsApp'
import './PhoneBill.css'

export interface PayChoice { key: string; label: string }
export interface MoreChoice { label: string; onPick: () => void; warn?: boolean; disabled?: boolean }

/** A phone's bar over the menu once something is on the bill: how much, and Next. */
export function PhoneNext({ count, total, onNext, busy = false }: { count: number; total: number | null; onNext: () => void; busy?: boolean }) {
  const { t } = useTranslation()
  return createPortal(
    <div className="pb-next print:hidden" role="region" aria-label={t('billStyle.sheet')}>
      <p aria-live="polite">{t('pieceShow.barCount', { count })}<b>{total === null ? '…' : formatRupees(total)}</b></p>
      <button type="button" id="phone-next" onClick={onNext} disabled={busy || total === null}>{t('phoneBill.next')}</button>
    </div>, document.body)
}

/**
 * A phone's one window after the items: who is buying, the total with its GST, how it is paid, and saving. Every shop's bill
 * screens open the same one; what is special to a screen comes in as `above` (old gold, a doctor's details, serial numbers).
 */
export function PhoneBill({ party, above, count, total, breakup, gst, ways, others, way, onWay, got, status, refs, below, more, save, whatsApp, saveOnly, onClose }: {
  /** The customer box. */ party: ReactNode; above?: ReactNode; count: number; total: number; breakup: [label: string, value: string][]; gst?: ReactNode
  ways: PayChoice[]; /** Used less often: in the list. */ others: PayChoice[]; way: string; onWay: (key: string) => void
  /** The money in hand, for cash. */ got?: { value: string; onChange: (value: string) => void } | null
  status: { text: string; tone: 'ok' | 'wait' } | null; /** A cheque's or UPI payment's own boxes, a split. */ refs?: ReactNode; /** Seldom needed, folded away: a comment on the bill. */ below?: ReactNode
  more: MoreChoice[]; save: { label: string; onSave: () => void; disabled?: boolean }
  /** Saves and opens the shopkeeper's own WhatsApp with the bill. */ whatsApp?: () => void; /** Saves, and stays. */ saveOnly?: () => void; onClose: () => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  useBackToClose(true, onClose)
  // A shop whose bills already go by themselves keeps the plain bar.
  const byHand = !useBillsGoThemselves() && whatsApp
  const list = !byHand && saveOnly ? [{ label: t('phoneBill.saveOnly'), onPick: saveOnly, disabled: save.disabled }, ...more] : more
  const inOthers = others.some((o) => o.key === way)
  return createPortal(
    <div className="pb print:hidden" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
      <button type="button" className="pb-dim" aria-label={t('billStyle.closeSheet')} onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={t('billStyle.sheet')} className="pb-sheet">
        <span aria-hidden className="pb-grip" />
        <header className="pb-row pb-head"><b>{t('billStyle.sheet')}</b><button type="button" className="pb-link" onClick={onClose}>{t('billStyle.closeSheet')}</button></header>
        <div className="pb-body">
          {party}
          {above}
          <div className="pb-row pb-total"><span>{t('billCounter.items', { count })}</span><b>{formatRupees(total)}</b></div>
          <p className="pb-tax">{breakup.map(([label, value]) => <span key={label}>{label} <b>{value}</b></span>)}</p>
          {gst}
          <div role="group" aria-label={t('payPanel.title')} className="pb-ways">
            {ways.map((w) => <button key={w.key} type="button" aria-pressed={way === w.key} onClick={() => onWay(w.key)}>{w.label}</button>)}
            <select aria-label={t('payPanel.other')} value={inOthers ? way : ''} data-on={inOthers || undefined} onChange={(e) => onWay(e.target.value)}>
              <option value="" disabled hidden>{t('payPanel.other')}</option>
              {others.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </div>
          {refs}
          {(got || status) && (
            <div className="pb-got">
              {got && <label><span>{t('payPanel.got')}</span><input id="phone-got" inputMode="decimal" value={got.value} onFocus={(e) => e.target.select()} onChange={(e) => got.onChange(e.target.value.replace(/[^\d.]/g, ''))}
                onKeyDown={(e) => { if (e.key === 'Enter' && !save.disabled) { e.preventDefault(); save.onSave() } }} /></label>}
              {status && <p role="status" data-tone={status.tone} className={got && status.tone === 'ok' ? 'pb-beside' : undefined}>{status.text}</p>}
            </div>
          )}
          {below && <details className="pb-below"><summary>{t('phoneBill.comment')}</summary>{below}</details>}
        </div>
        <footer>
          {open && <div className="pb-more">{list.map((m) => <button key={m.label} type="button" disabled={m.disabled} data-warn={m.warn || undefined} onClick={m.onPick}>{m.label}</button>)}</div>}
          {byHand && <button type="button" id="phone-wa" className="pb-wa" onClick={byHand} disabled={save.disabled}>{t('waFree.payWa')}</button>}
          <div className="pb-save" data-second={byHand ? '' : undefined}>
            <button type="button" aria-expanded={open} aria-label={t('a11y.more')} onClick={() => setOpen(!open)}>{open ? '×' : '⋯'}</button>
            <button type="button" id="phone-save" onClick={save.onSave} disabled={save.disabled}>{save.label}</button>
            {byHand && saveOnly && <button type="button" onClick={saveOnly} disabled={save.disabled}>{t('waFree.payOnly')}</button>}
          </div>
        </footer>
      </section>
    </div>, document.body)
}
