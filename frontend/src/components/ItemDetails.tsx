import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { detailKind, detailKinds, detailLines, imeiLooksWrong, maxDetails, missingNumbers, readDetails, writeDetails, type DetailField, type DetailKind } from '../lib/itemDetails'

const tickKey = (kind: DetailKind) => `gk-detail-ticks:${kind}`
const ticksOf = (kind: DetailKind): DetailField[] => {
  try { const kept = JSON.parse(localStorage.getItem(tickKey(kind)) ?? '[]') as DetailField[]; return detailKinds[kind].filter((f) => kept.includes(f)) } catch { return [] }
}

/**
 * The details under an item on a bill. Closed, it shows what will print; open, it offers what suits the item (a mobile's
 * IMEI, a vehicle's engine and chassis number) as ticks: a box opens only for what the shopkeeper ticks, and the ticks
 * are kept on this device for the next item of that kind. An empty box prints nothing.
 */
export function ItemDetails({ item, types, value, onChange, onDone, pieces = 1 }: { /** How many are on the line: each machine has its own number. */ pieces?: number; item: { name: string; hsnCode?: string | null }; types: readonly string[]; value: string | null | undefined; onChange: (text: string) => void; /** "Done" pressed: where the details are saved on their own. */ onDone?: () => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<DetailKind | null>(null)
  const kind = picked ?? detailKind(item, types)
  // Each kind has its own ticks: the name typed next may be another kind of thing.
  const [changed, setChanged] = useState<Partial<Record<DetailKind, DetailField[]>>>({})
  const ticks = changed[kind] ?? ticksOf(kind)
  const muted = 'text-[var(--bl-muted,var(--color-muted))]'
  const accent = 'text-[var(--bl-accent,var(--link-ink,var(--color-brand-strong)))]'
  const short = missingNumbers(value, pieces)
  const shortNote = short && <span role="status" className="mt-0.5 block text-xs font-semibold text-[var(--bl-warn,var(--note-ink,var(--color-warn-ink)))]">{t('itemDetail.short', { pieces, have: short.have, field: t(`itemDetail.f.${short.field}`) })}</span>
  if (!open) {
    const lines = detailLines(value, t)
    return lines.length > 0
      ? <><button type="button" onClick={() => setOpen(true)} aria-label={t('itemDetail.edit', { name: item.name })} className={`block min-h-9 text-left text-xs ${muted}`}>{lines.map((x, i) => <span key={i} className="block">{x}</span>)}<span className={`font-semibold underline ${accent}`}>{t('itemDetail.change')}</span></button>{shortNote}</>
      : <button type="button" onClick={() => setOpen(true)} aria-label={t('itemDetail.edit', { name: item.name })} className={`block min-h-9 text-left text-xs font-semibold ${accent}`}>+ {t('itemDetail.add')}</button>
  }
  const { values, more } = readDetails(value)
  // What was typed under another kind stays in view, so nothing prints that can't be seen here.
  const fields = [...new Set<DetailField>([...detailKinds[kind], ...(Object.keys(values) as DetailField[])])]
  const on = (f: DetailField) => ticks.includes(f) || values[f] !== undefined
  function tick(f: DetailField, checked: boolean) {
    const next = checked ? [...ticks, f] : ticks.filter((x) => x !== f)
    setChanged({ ...changed, [kind]: next })
    try { localStorage.setItem(tickKey(kind), JSON.stringify(next)) } catch { /* no storage: ticked again next time */ }
    if (!checked) put(writeDetails({ ...values, [f]: '' }, more))
  }
  const put = (next: string) => { if (next.length <= maxDetails) onChange(next) }
  const box = 'h-11 w-full rounded-lg border border-[var(--bl-line,var(--color-line))] bg-[var(--bl-card,var(--card,#fff))] px-2 text-base font-normal outline-none focus:border-[var(--bl-accent,var(--color-brand-line))]'
  return (
    <div role="group" aria-label={t('itemDetail.edit', { name: item.name })} className="my-1 grid w-full grid-cols-1 gap-2 rounded-xl border border-[var(--bl-line,var(--color-line))] bg-[var(--bl-soft,var(--color-brand-soft))] p-2 sm:grid-cols-2">
      <label className="block text-xs font-semibold sm:col-span-2">{t('itemDetail.kind')}
        <select value={kind} onChange={(e) => setPicked(e.target.value as DetailKind)} className={box}>
          {(Object.keys(detailKinds) as DetailKind[]).map((k) => <option key={k} value={k}>{t(`itemDetail.k.${k}`)}</option>)}
        </select>
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="text-xs font-semibold">{t('itemDetail.tick')}</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {fields.map((f) => (
            <label key={f} className="flex min-h-11 items-center gap-2 rounded-lg border border-[var(--bl-line,var(--color-line))] bg-[var(--bl-card,var(--card,#fff))] px-3 text-sm font-semibold">
              <input type="checkbox" checked={on(f)} onChange={(e) => tick(f, e.target.checked)} className="h-5 w-5 accent-[var(--bl-accent,var(--color-brand))]" />{t(`itemDetail.f.${f}`)}
            </label>
          ))}
        </div>
      </fieldset>
      {fields.filter(on).map((f) => (
        <label key={f} className="block text-xs font-semibold">{t(`itemDetail.f.${f}`)}
          <input value={values[f] ?? ''} inputMode={f === 'imei' || f === 'imei2' ? 'numeric' : undefined} autoCapitalize={f.endsWith('No') ? 'characters' : undefined}
            onChange={(e) => put(writeDetails({ ...values, [f]: e.target.value }, more))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.ctrlKey) e.preventDefault() }} className={box} />
          {(f === 'imei' || f === 'imei2') && imeiLooksWrong(values[f]) && <span className="mt-0.5 block text-[var(--bl-warn,var(--note-ink,var(--color-warn-ink)))]">{t('itemDetail.imeiHint')}</span>}
        </label>
      ))}
      <label className="block text-xs font-semibold sm:col-span-2">{t('itemDetail.more')}
        <textarea rows={2} value={more} onChange={(e) => put(writeDetails(values, e.target.value))} className={`${box} h-auto py-2`} />
      </label>
      {shortNote && <div className="sm:col-span-2">{shortNote}</div>}
      <button type="button" onClick={() => { setOpen(false); onDone?.() }} className="min-h-11 rounded-lg border border-[var(--bl-accent,var(--color-brand))] bg-[var(--bl-card,var(--card,#fff))] px-4 text-sm font-bold sm:col-span-2 sm:justify-self-end">{t('itemDetail.done')}</button>
    </div>
  )
}
