import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { addKhataEntry } from '../lib/data'
import { formatRupees } from '../lib/format'
import { shownDone, shownError } from '../lib/notify'

// By the kind of payment: the Income-tax Act, 2025 (from April 2026) renumbers the sections, so the old number is only a hint.
// The note is kept in English, for the CA.
const TDS_KINDS = { contract: 'contract work (old 194C)', goods: 'purchase of goods (old 194Q)', professional: 'professional or technical (old 194J)', commission: 'commission (old 194H)', rent: 'rent (old 194I)', other: 'other' } as const
type TdsKind = keyof typeof TDS_KINDS

/**
 * A company or business customer pays less and keeps back income tax (TDS) for the government: the shop notes it, so
 * the khata settles, the cash book stays true, and the CA can match it with Form 26AS. Owner only.
 */
export function TdsKeptBack({ shopId, customer }: { shopId: string; customer: { id: string; name: string } }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [d, setD] = useState<{ amount: string; section: TdsKind; cert: string }>({ amount: '', section: 'contract', cert: '' })
  const [error, setError] = useState('')
  const amount = Number(d.amount)
  async function save() {
    setError('')
    try {
      const note = [`TDS ${TDS_KINDS[d.section]}`, d.cert.trim()].filter(Boolean).join(' · ')
      await addKhataEntry(shopId, customer, 'tds', amount, 'cash', note)
      shownDone(t('tdsIn.saved', { amount: formatRupees(amount) }))
      setOpen(false)
      setD({ amount: '', section: 'contract', cert: '' })
    } catch (e) {
      setError(shownError(e))
    }
  }
  if (!open) return <button onClick={() => setOpen(true)} className={`self-start px-1 text-sm ${btn.link}`}>{t('tdsIn.add')}</button>
  return (
    <div className="flex flex-col gap-2 rounded-card border border-line bg-white p-3">
      <h3 className="m-0 font-bold">{t('tdsIn.title')}</h3>
      <p className="m-0 text-xs text-muted">{t('tdsIn.hint')}</p>
      <div className="grid grid-cols-3 gap-2">
        <label className="flex flex-col gap-1 text-sm">{t('tdsIn.amount')}<input value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} inputMode="decimal" className="h-11 rounded-xl border border-line bg-white px-3" /></label>
        <label className="flex flex-col gap-1 text-sm">{t('tdsIn.section')}
          <select value={d.section} onChange={(e) => setD({ ...d, section: e.target.value as TdsKind })} className="h-11 rounded-xl border border-line bg-white px-2">
            {(Object.keys(TDS_KINDS) as TdsKind[]).map((k) => <option key={k} value={k}>{t(`tdsIn.kinds.${k}`)}</option>)}
          </select></label>
        <label className="flex flex-col gap-1 text-sm">{t('tdsIn.cert')}<input value={d.cert} onChange={(e) => setD({ ...d, cert: e.target.value })} maxLength={40} className="h-11 rounded-xl border border-line bg-white px-3" /></label>
      </div>
      <div className="flex gap-2">
        <button disabled={!(amount > 0)} onClick={() => void save()} className={`h-11 rounded-xl px-4 ${btn.solid}`}>{t('tdsIn.save')}</button>
        <button onClick={() => setOpen(false)} className={`px-2 ${btn.quiet}`}>{t('cancel')}</button>
      </div>
      {error && <p className="m-0 text-sm text-due">{error}</p>}
    </div>
  )
}
