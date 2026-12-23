import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addLine, maxComment, oftenUsed, type BillNote } from '../lib/billComment'

/** "Comment on this bill": typed or tapped, printed on the bill or kept for the shop. Takes the counter's own colours there. */
export function BillCommentBox({ shopId, value, onChange }: { shopId: string; value: BillNote; onChange: (note: BillNote) => void }) {
  const { t } = useTranslation()
  const id = useId()
  const [ready] = useState(() => oftenUsed(shopId, [t('billNote.ready1'), t('billNote.ready2'), t('billNote.ready3')]))
  const muted = 'text-[var(--bl-muted,var(--color-muted))]'
  return (
    <section className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-[var(--bl-accent,var(--color-brand))] bg-[var(--bl-soft,var(--color-brand-soft))] p-3">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="font-bold">{t('billNote.title')}</label>
        {value.text.length > 0 && <span className={`text-xs tabular-nums ${muted}`}>{value.text.length} / {maxComment}</span>}
      </div>
      <textarea id={id} rows={2} maxLength={maxComment} value={value.text} aria-describedby={`${id}-help`} onChange={(e) => onChange({ ...value, text: e.target.value })}
        className="w-full rounded-xl border border-[var(--bl-line,var(--color-line))] bg-[var(--bl-card,var(--card,#fff))] px-3 py-2 text-base outline-none focus:border-[var(--bl-accent,var(--color-brand-line))]" />
      <div className="flex flex-wrap gap-2">
        {ready.map((line) => (
          <button key={line} type="button" onClick={() => onChange({ ...value, text: addLine(value.text, line) })}
            className="min-h-10 rounded-xl border border-[var(--bl-line,var(--color-line))] bg-[var(--bl-card,var(--card,#fff))] px-3 text-left text-sm font-semibold">+ {line}</button>
        ))}
      </div>
      {value.text.trim() && (
        <label className="flex min-h-11 items-center gap-2 font-semibold">
          <input type="checkbox" checked={!value.shopOnly} onChange={(e) => onChange({ ...value, shopOnly: !e.target.checked })} className="h-5 w-5 accent-[var(--bl-accent,var(--color-brand))]" />{t('billNote.print')}
        </label>
      )}
      <p id={`${id}-help`} className={`text-xs ${muted}`}>{t(!value.text.trim() ? 'billNote.empty' : value.shopOnly ? 'billNote.shopOnlyHint' : 'billNote.printHint')}</p>
    </section>
  )
}
