import { useTranslation } from 'react-i18next'
import { ADMIN_REASONS, type AdminReason } from '../lib/ask'
import { readReason } from '../lib/reasonReady'

/** An admin's reason: a tap on one of the reasons, and a note (needed for "other"). Kept as JSON in the box's text. */
export function ReasonPicker({ text, setText }: { text: string; setText: (value: string) => void }) {
  const { t } = useTranslation()
  const r = readReason(text)
  const set = (next: Partial<AdminReason>) => setText(JSON.stringify({ ...r, ...next }))
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {ADMIN_REASONS.map((x) => (
          <button key={x} type="button" aria-pressed={r.reason === x} onClick={() => set({ reason: x })}
            className={`min-h-10 rounded-full border px-3 text-sm font-semibold ${r.reason === x ? 'border-brand bg-brand text-white' : 'border-line'}`}>{t(`reason.${x}`)}</button>
        ))}
      </div>
      <input value={r.caseRef ?? ''} onChange={(e) => set({ caseRef: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16) })} placeholder={t('reason.caseRef')}
        className="h-12 w-full rounded-xl border border-line px-3 font-mono text-[16px] outline-none focus:border-brand-line" />
      <input value={r.note} onChange={(e) => set({ note: e.target.value.slice(0, 300) })} placeholder={t(r.reason === 'other' ? 'reason.noteNeeded' : 'reason.note')}
        className="h-12 w-full rounded-xl border border-line px-3 text-[16px] outline-none focus:border-brand-line" />
    </div>
  )
}
