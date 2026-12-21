import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TypeNameFields } from './TypeNameFields'
import { btn } from '../lib/buttonStyles'
import type { ShopType } from '../lib/reports'
import { eg } from '../lib/tradeWords'
import { cameraPossible } from '../lib/barcode'
import { addValues, BLANK, cellKey, MAX_VARIANTS, type VariantCell, type VariantInput, type VariantProblem } from '../lib/variantForm'

const ScanSheet = lazy(() => import('./ScanSheet').then((m) => ({ default: m.ScanSheet })))

export interface VariantDraft { labels: { size: string; colour: string }; sizes: string[]; colours: string[]; inputs: Record<string, VariantInput> }
export const NO_VARIANTS: VariantDraft = { labels: { size: '', colour: '' }, sizes: [], colours: [], inputs: {} }

/**
 * The variants part of Add item: name the two types, add their values as chips, then tick the combinations the shop
 * sells and fill each one's price, MRP, cost, stock and barcode.
 */
export function VariantFields({ draft, onChange, names, cells, problems, all, existing, trades }: {
  /** The shop's trades: their examples (S, M, L for clothes, not 1 kg). */
  trades: readonly ShopType[]
  draft: VariantDraft; onChange: (d: VariantDraft) => void; names: { size: string; colour: string }
  /** The combinations not in the shop yet, and how many of this product it has already. */
  cells: VariantCell[]; problems: Map<string, VariantProblem>; all: { price: string; cost: string }; existing: number
}) {
  const { t } = useTranslation()
  const [scanning, setScanning] = useState<string | null>(null)
  const put = (key: string, more: Partial<VariantInput>) => onChange({ ...draft, inputs: { ...draft.inputs, [key]: { ...BLANK, ...draft.inputs[key], ...more } } })
  const box = 'h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-base'
  return (
    // Enter (a hand scanner sends it after each code) must not save a half-filled table.
    <div className="flex flex-col gap-3" onKeyDown={(e) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault() }}>
      <TypeNameFields clothes={trades[0] === 'clothes'} value={draft.labels} onChange={(labels) => onChange({ ...draft, labels })} />
      <ChipsInput label={names.size} values={draft.sizes} onChange={(sizes) => onChange({ ...draft, sizes })} placeholder={t(eg(trades, 'first'))} />
      <ChipsInput label={t('variantForm.optional', { name: names.colour })} values={draft.colours} onChange={(colours) => onChange({ ...draft, colours })} placeholder={t(eg(trades, 'second'))} />
      {existing > 0 && <p className="rounded-xl bg-warn-soft p-3 text-sm font-semibold text-warn-ink">{t('variantForm.joins', { count: existing })}</p>}
      {cells.length > MAX_VARIANTS && <p className="text-sm font-semibold text-due">{t('variantForm.tooMany', { count: cells.length, max: MAX_VARIANTS })}</p>}
      {cells.length > 0 && cells.length <= MAX_VARIANTS && (
        <ul className="flex flex-col gap-2">
          {cells.map((c) => {
            const key = cellKey(c)
            const row = draft.inputs[key] ?? BLANK
            const label = [c.size, c.colour].filter(Boolean).join(' · ')
            const problem = problems.get(key)
            const field = (name: 'price' | 'mrp' | 'cost' | 'stock', text: string, placeholder = '') => (
              <label className="block min-w-0">
                <span className="mb-0.5 block text-xs font-semibold text-muted">{text}</span>
                <input aria-label={`${text} ${label}`} value={row[name]} onChange={(e) => put(key, { [name]: e.target.value })} inputMode="decimal" placeholder={placeholder} className={box} />
              </label>
            )
            return (
              <li key={key} className={`rounded-2xl border border-line bg-white p-3 ${row.off ? 'opacity-60' : ''}`}>
                <label className="flex min-h-9 items-center gap-2.5 font-bold">
                  <input type="checkbox" checked={!row.off} onChange={(e) => put(key, { off: !e.target.checked })} className="h-5 w-5" />{label}
                  {row.off && <span className="text-sm font-normal text-muted">{t('variantForm.notSold')}</span>}
                </label>
                {!row.off && (
                  <div className="mt-2 flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {field('price', t('sizeGrid.price'), all.price)}
                      {field('mrp', t('sizeGrid.mrp'))}
                      {field('stock', t('items2.colStock'), '0')}
                      {field('cost', t('variantForm.cost'), all.cost)}
                    </div>
                    <div className={`grid gap-2 ${cameraPossible() ? 'grid-cols-[1fr_auto]' : ''}`}>
                      <input aria-label={`${t('itemTable.barcode')} ${label}`} value={row.barcode} maxLength={30} inputMode="numeric" placeholder={t('itemTable.barcode')}
                        onChange={(e) => put(key, { barcode: e.target.value })} className={box} />
                      {cameraPossible() && <button type="button" onClick={() => setScanning(key)} className={`h-11 rounded-xl px-3 ${btn.outline}`}>{t('scan.scanIt')}</button>}
                    </div>
                    {problem && <p className="text-sm text-due">{t(`variantForm.problem.${problem}`)}</p>}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {scanning && (
        <Suspense fallback={null}>
          <ScanSheet onCode={(code) => { put(scanning, { barcode: code }); setScanning(null) }} onClose={() => setScanning(null)} />
        </Suspense>
      )}
    </div>
  )
}

/** Values as chips: type one (or several with commas) and press Enter, Add, or just move on. */
function ChipsInput({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const add = (typed: string) => { const next = addValues(values, typed); if (next.length !== values.length) onChange(next); setText('') }
  return (
    <div>
      <span className="mb-1 block text-sm font-semibold text-muted">{label}</span>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border-[1.5px] border-line bg-white p-2 focus-within:border-brand-line">
        {values.map((v) => (
          <button key={v} type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={t('itemFilter.remove', { name: v })}
            className="flex min-h-9 items-center gap-1.5 rounded-full bg-brand-soft px-3 font-semibold text-brand-strong">{v}<span aria-hidden>✕</span></button>
        ))}
        <input value={text} aria-label={label} placeholder={values.length === 0 ? placeholder : ''} maxLength={200}
          onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text) } }} onBlur={() => add(text)}
          className="h-9 min-w-24 flex-1 bg-transparent px-1 text-lg outline-none" />
        {text.trim() && <button type="button" onClick={() => add(text)} className={`h-9 rounded-xl px-3 ${btn.solid}`}>+ {t('pick.addOne')}</button>}
      </div>
    </div>
  )
}
