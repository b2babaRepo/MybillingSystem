import { useTranslation } from 'react-i18next'
import { indiaToday } from '../lib/format'

/** The next 30 Apr (after the rabi harvest) or 30 Nov (after kharif) from today, as "2027-04-30". */
export function nextHarvest(monthDay: '04-30' | '11-30', today = indiaToday()): string {
  const year = Number(today.slice(0, 4))
  return today.slice(5) <= monthDay ? `${year}-${monthDay}` : `${year + 1}-${monthDay}`
}

const addDays = (today: string, n: number) => new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

/** "Due by" for the part of a bill left on credit: after the rabi or kharif harvest, in 30 days, or a picked date. */
export function DueByPicker({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const { t } = useTranslation()
  const today = indiaToday()
  const picks = [['harvest.rabi', nextHarvest('04-30', today)], ['harvest.kharif', nextHarvest('11-30', today)], ['harvest.in30', addDays(today, 30)]] as const
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm" role="group" aria-label={t('harvest.dueBy')}>
      <span className="font-semibold text-muted">{t('harvest.dueBy')}</span>
      {picks.map(([key, iso]) => (
        <button key={key} type="button" onClick={() => onChange(value === iso ? '' : iso)} aria-pressed={value === iso}
          className={`min-h-9 rounded-full px-3 font-semibold ${value === iso ? 'bg-udhaar text-white' : 'border border-line bg-white'}`}>{t(key)}</button>
      ))}
      <input type="date" value={value} min={today} max={addDays(today, 400)} onChange={(e) => onChange(e.target.value)} aria-label={t('harvest.pick')}
        className="h-9 rounded-full border border-line bg-white px-2" />
    </div>
  )
}
