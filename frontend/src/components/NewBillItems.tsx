import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'

/** What the server suggests adding an unknown bill line as: from the common list when it matched one. */
export interface NewItemSuggestion { name: string; unit: string; category: string | null; gstRate: number | null; hsnCode: string | null; mrp: number | null; masterItemId: number | null; unitsPerPack?: number | null; schedule?: string | null; styleName?: string | null; size?: string | null; colour?: string | null; sellingPrice?: number | null; marginPercent?: number | null }

/** One line of the read bill with no item yet. */
export interface UnknownLine { index: number; read: string; suggestion: NewItemSuggestion; similar: { id: string; name: string }[] }

interface Choice { on: boolean; name: string; price: string }

/**
 * Lines of a read supplier bill that aren't in the shop's list yet. The owner ticks the ones to add, checks the name
 * and sets the selling price (it starts at the bill's cost plus the shop's usual margin, never above the MRP). Added items fill their
 * lines, and the supplier's words are remembered so the next bill matches by itself.
 */
export function NewBillItems({ lines, supplierId, onAdded }: { lines: UnknownLine[]; supplierId: string; onAdded: (index: number, productId: string) => void }) {
  const { t } = useTranslation()
  const [choices, setChoices] = useState<Record<number, Choice>>(() =>
    Object.fromEntries(lines.map((l) => [l.index, { on: true, name: l.suggestion.name, price: l.suggestion.sellingPrice ? String(l.suggestion.sellingPrice) : l.suggestion.mrp ? String(l.suggestion.mrp) : '' }])))
  // One ID per line, kept across taps, so pressing Add twice adds each item once.
  const [ids] = useState<Record<number, string>>(() => Object.fromEntries(lines.map((l) => [l.index, crypto.randomUUID()])))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const picked = lines.filter((l) => choices[l.index]?.on)
  const ready = picked.length > 0 && picked.every((l) => choices[l.index].name.trim().length >= 2 && Number(choices[l.index].price) > 0)
  const set = (index: number, change: Partial<Choice>) => setChoices({ ...choices, [index]: { ...choices[index], ...change } })

  const add = async () => {
    setBusy(true)
    setMessage('')
    try {
      const result = await api<{ added: { id: string; name: string }[]; errors: Record<string, string> }>('/v1/suppliers/purchases/photo/new-items', 'POST', {
        supplierId,
        items: picked.map((l) => ({
          id: ids[l.index], read: l.read, name: choices[l.index].name.trim(), unit: l.suggestion.unit, sellingPrice: Number(choices[l.index].price),
          mrp: l.suggestion.mrp, gstRate: l.suggestion.gstRate, hsnCode: l.suggestion.hsnCode, category: l.suggestion.category, masterItemId: l.suggestion.masterItemId,
          unitsPerPack: l.suggestion.unitsPerPack ?? null, schedule: l.suggestion.schedule ?? null,
          styleName: l.suggestion.styleName ?? null, size: l.suggestion.size ?? null, colour: l.suggestion.colour ?? null,
        })),
      })
      for (const l of picked) if (result.added.some((a) => a.id === ids[l.index])) onAdded(l.index, ids[l.index])
      const failed = Object.values(result.errors)
      setMessage(failed.length > 0 ? t('invoicePhoto.newItems.failed', { count: failed.length, why: failed[0] }) : t('invoicePhoto.newItems.added', { count: result.added.length }))
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-brand bg-brand-soft p-2 text-sm">
      <p className="font-semibold">{t('invoicePhoto.newItems.title', { count: lines.length })}</p>
      <p className="text-xs text-muted">{t('invoicePhoto.newItems.hint')}</p>
      {lines.map((l) => {
        const c = choices[l.index]
        return (
          <div key={l.index} className="grid grid-cols-[auto_1fr_6rem] items-center gap-2 rounded-lg bg-white p-2">
            <input type="checkbox" aria-label={t('invoicePhoto.newItems.pick', { name: l.read })} checked={c.on} onChange={(e) => set(l.index, { on: e.target.checked })} className="h-5 w-5" />
            <input aria-label={t('invoicePhoto.newItems.name')} value={c.name} maxLength={120} onChange={(e) => set(l.index, { name: e.target.value })} className="h-11 min-w-0 rounded-lg border border-line px-2" />
            <input aria-label={t('invoicePhoto.newItems.price')} placeholder={t('invoicePhoto.newItems.price')} value={c.price} inputMode="decimal" onChange={(e) => set(l.index, { price: e.target.value })} className="h-11 min-w-0 rounded-lg border border-line px-2" />
            {l.similar.length > 0 && (
              <div className="col-span-3 flex flex-wrap items-center gap-1 text-xs">
                <span className="text-muted">{t('invoicePhoto.newItems.maybe')}</span>
                {l.similar.map((s) => (
                  <button key={s.id} type="button" onClick={() => onAdded(l.index, s.id)} className="min-h-9 rounded-lg border border-brand bg-white px-2 font-semibold text-brand">{t('invoicePhoto.newItems.useThis', { name: s.name })}</button>
                ))}
              </div>
            )}
            <p className="col-span-3 text-xs text-muted">
              {t('invoicePhoto.read', { name: l.read })}
              {l.suggestion.masterItemId ? ` · ${t('invoicePhoto.newItems.fromList')}` : ''}
              {l.suggestion.mrp ? ` · MRP ${formatRupees(l.suggestion.mrp)}` : ''}
              {l.suggestion.marginPercent != null ? ` · ${t('invoicePhoto.newItems.margin', { percent: l.suggestion.marginPercent })}` : ''}
              {l.suggestion.gstRate != null ? ` · GST ${l.suggestion.gstRate}%` : ''}
              {l.suggestion.unitsPerPack ? ` · ${t('invoicePhoto.newItems.perStrip', { count: l.suggestion.unitsPerPack })}` : ''}
              {l.suggestion.schedule ? ` · ${t('invoicePhoto.newItems.schedule', { schedule: l.suggestion.schedule.toUpperCase() })}` : ''}
            </p>
          </div>
        )
      })}
      <button type="button" disabled={!ready || busy} onClick={() => void add()} className={`h-11 rounded-xl ${btn.solid}`}>{t('invoicePhoto.newItems.add', { count: picked.length })}</button>
      {message && <p role="status" className="text-xs">{message}</p>}
    </div>
  )
}
