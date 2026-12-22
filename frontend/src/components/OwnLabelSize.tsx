import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { uuidv7 } from '../lib/ids'
import { sizeProblem, type OwnSize } from '../lib/labels'
import { shownError } from '../lib/notify'

type Num = 'width' | 'height' | 'across' | 'down' | 'top' | 'left' | 'gapX' | 'gapY'

/** The shop's own label paper: measured with a ruler, named, and kept for every counter of the shop. */
export function OwnLabelSize({ size, onSaved, onCancel }: { size: OwnSize | null; onSaved: (saved: OwnSize) => void | Promise<void>; onCancel: () => void }) {
  const { t } = useTranslation()
  const [name, setName] = useState(size?.name ?? '')
  const [roll, setRoll] = useState(size?.roll ?? true)
  const [v, setV] = useState<Record<Num, string>>(() => ({
    width: String(size?.width ?? ''), height: String(size?.height ?? ''), across: String(size?.across ?? 1), down: String(size?.down ?? 1),
    top: String(size?.top ?? 0), left: String(size?.left ?? 0), gapX: String(size?.gapX ?? 0), gapY: String(size?.gapY ?? 0),
  }))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const n = (k: Num) => Math.round((Number(v[k]) || 0) * 10) / 10
  const value = { roll, width: n('width'), height: n('height'), across: n('across'), down: roll ? 1 : n('down'), top: roll ? 0 : n('top'), left: n('left'), gapX: n('gapX'), gapY: roll ? 0 : n('gapY') }
  const problem = v.width && v.height ? sizeProblem(value) : null
  const box = (k: Num) => (
    <label key={k} className="flex min-w-0 flex-col justify-end gap-1 text-sm">{t(`labels.size.${k}`)}
      <input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/[^\d.]/g, '') })} inputMode="decimal" className="h-11 min-w-0 rounded-xl border border-line px-2 text-right" /></label>
  )

  async function save() {
    setBusy(true)
    setError('')
    try {
      const id = size?.id ?? uuidv7()
      await onSaved(await api<OwnSize>(`/v1/label-sizes/${id}`, 'PUT', { id, name: name.trim(), ...value }))
    } catch (e) {
      setError(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-brand-line bg-brand-soft/40 p-3">
      <h3 className="font-bold">{t(size ? 'labels.editSize' : 'labels.ownSize')}</h3>
      <p className="text-xs text-muted">{t('labels.size.hint')}</p>
      <label className="flex flex-col gap-1 text-sm">{t('labels.size.name')}
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={t('labels.size.namePlaceholder')} className="h-11 rounded-xl border border-line px-3" /></label>
      <div className="flex gap-2">
        {([true, false] as const).map((r) => (
          <button key={String(r)} type="button" aria-pressed={roll === r} onClick={() => setRoll(r)}
            className={`min-h-11 flex-1 rounded-xl border-2 px-2 text-sm font-semibold ${roll === r ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line bg-white'}`}>{t(r ? 'labels.size.roll' : 'labels.size.sheet')}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">{(roll ? (['width', 'height', 'across', 'gapX', 'left'] as const) : (['width', 'height', 'across', 'down', 'gapX', 'gapY', 'left', 'top'] as const)).map(box)}</div>
      {problem && <p role="status" className="text-sm font-semibold text-due">{t(`labels.size.problem.${problem}`)}</p>}
      {error && <p role="alert" className="text-sm text-due">{error}</p>}
      <div className="flex items-center gap-3">
        <button type="button" disabled={busy || !name.trim() || !v.width || !v.height || !!problem} onClick={() => void save()} className={`h-11 flex-1 rounded-xl ${btn.solid}`}>{t('labels.size.save')}</button>
        <button type="button" onClick={onCancel} className={`min-h-11 px-2 ${btn.quiet}`}>{t('cancel')}</button>
      </div>
    </div>
  )
}
