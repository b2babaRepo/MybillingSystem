import { useTranslation } from 'react-i18next'

export interface Rx { doctorName: string; doctorAddress: string; doctorRegNo: string; patientName: string; patientAddress: string; prescribedOn: string }
const FIELDS = [['doctorName', 'rx.doctor'], ['doctorRegNo', 'rx.regNo'], ['doctorAddress', 'rx.doctorAddress'], ['patientName', 'rx.patient'], ['patientAddress', 'rx.patientAddress']] as const

/**
 * A prescription medicine is on the bill: one line that says so and opens the boxes for the doctor and patient. A reminder
 * only, by the shop owner's choice: the bill saves without them, and the register then shows them as not filled.
 */
export function RxNote({ schedules, rx, onChange }: { schedules: readonly (string | null | undefined)[]; rx: Rx; onChange: (patch: Partial<Rx>) => void }) {
  const { t } = useTranslation()
  const strictest = (['x', 'h1', 'h'] as const).find((s) => schedules.includes(s))
  if (!strictest) return null
  const said = [rx.doctorName.trim(), rx.patientName.trim()].filter(Boolean).join(' · ')
  return (
    <details data-rx className="rounded-xl bg-warn-soft px-3 text-warn-ink">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 py-1.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <span>{t(`rx.remind_${strictest}`)}{said && <b className="block text-ink">{said}</b>}</span><span aria-hidden>▾</span>
      </summary>
      <div className="grid gap-2 pb-3 text-ink sm:grid-cols-2">
        {FIELDS.map(([k, label]) => (
          <input key={k} aria-label={t(label)} placeholder={t(label)} value={rx[k]} onChange={(e) => onChange({ [k]: e.target.value })} className="h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-base" />
        ))}
        {strictest === 'x' && <label className="text-xs">{t('xRegister.prescribedOn')}<input type="date" value={rx.prescribedOn} onChange={(e) => onChange({ prescribedOn: e.target.value })} className="block h-11 w-full rounded-xl border border-line bg-white px-3 text-base" /></label>}
      </div>
    </details>
  )
}
