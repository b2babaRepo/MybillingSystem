import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ask } from '../lib/ask'
import { DEFAULT_BUTTONS, MOST_BUTTONS, readButtons, shortQty, smallUnit, writeButtons, type LooseButtons } from '../lib/loose'
import type { Unit } from '../lib/types'
import { Field } from './ui'

const PER = [0.1, 0.25, 1]
const MORE: LooseButtons = { weights: [25, 2000], rupees: [] }

interface Props {
  unit: Unit
  /** The rate per kg (or litre), as the form holds it. */
  price: string
  onPrice: (price: string) => void
  /** The item's own buttons as kept ("50,100|5,10"); empty: the usual ones. */
  value: string
  onChange: (value: string) => void
}

/** An item sold loose: its rate typed per 100 g, 250 g or kg, and the weights and amounts the bill offers as buttons. */
export function LooseSetup({ unit, price, onPrice, value, onChange }: Props) {
  const { t } = useTranslation()
  const small = smallUnit(unit)!
  const [per, setPer] = useState(1)
  // What is being typed; null: the form's own rate, worked out for the chosen weight.
  const [typed, setTyped] = useState<string | null>(null)
  const [seen, setSeen] = useState<LooseButtons>(() => {
    const own = readButtons(value)
    const all = (k: keyof LooseButtons) => [...new Set([...DEFAULT_BUTTONS[k], ...MORE[k], ...own[k]])].sort((a, b) => a - b)
    return { weights: all('weights'), rupees: all('rupees') }
  })
  const on = readButtons(value)
  const label = (g: number) => { const s = shortQty(g / 1000, unit); return `${s.n} ${t(`units.${s.unit}`, { count: s.n })}` }
  const shown = typed ?? (Number(price) > 0 ? String(Math.round(Number(price) * per * 100) / 100) : '')

  const toggle = (k: keyof LooseButtons, n: number) => {
    const next = on[k].includes(n) ? on[k].filter((x) => x !== n) : [...on[k], n]
    // At least one button stays, and no more than fit the screen.
    if (next.length > MOST_BUTTONS || (next.length === 0 && on[k === 'weights' ? 'rupees' : 'weights'].length === 0)) return
    onChange(writeButtons({ ...on, [k]: next }))
  }
  async function addOwn(k: keyof LooseButtons) {
    const n = Math.round(Number((await ask(t(k === 'weights' ? `looseSale.ask_${small}` : 'looseSale.askRupees')))?.replace(/[^\d.]/g, '')))
    if (!(n > 0 && n <= 100_000)) return
    setSeen((s) => ({ ...s, [k]: [...new Set([...s[k], n])].sort((a, b) => a - b) }))
    if (!on[k].includes(n)) toggle(k, n)
  }
  const pick = (key: string, pressed: boolean, text: string, click: () => void) => (
    <button key={key} type="button" aria-pressed={pressed} onClick={click} className={`min-h-12 rounded-xl border-2 px-0.5 text-[15px] font-bold whitespace-nowrap ${pressed ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-white text-ink'}`}>{text}</button>
  )
  const row = (k: keyof LooseButtons, title: string) => (
    <div>
      <p className="mb-1.5 text-sm font-semibold">{title}</p>
      <div className="grid grid-cols-4 gap-2">
        {seen[k].map((n) => pick(String(n), on[k].includes(n), k === 'weights' ? label(n) : `₹${n}`, () => toggle(k, n)))}
        <button type="button" onClick={() => void addOwn(k)} className="min-h-12 rounded-xl border-2 border-dashed border-line px-0.5 text-[15px] whitespace-nowrap font-semibold text-muted">+ {t('looseSale.addOwn')}</button>
      </div>
    </div>
  )
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-line p-3">
      <legend className="px-1 font-bold">{t('looseSale.setup')}</legend>
      <div>
        <div className="flex items-end gap-2">
          <div className="w-24 shrink-0"><Field label={t('looseSale.rateFor')} value={shown} inputMode="decimal"
            onChange={(e) => { const raw = e.target.value.replace(/[^\d.]/g, ''); setTyped(raw); onPrice(raw === '' ? '' : String(Math.round((Number(raw) / per) * 100) / 100)) }} /></div>
          <div className="grid flex-1 grid-cols-3 gap-1.5">{PER.map((p) => pick(String(p), per === p, label(p * 1000), () => { setPer(p); setTyped(null) }))}</div>
        </div>
        {per !== 1 && Number(price) > 0 && <p className="mt-1 text-sm text-muted">{t('looseSale.thatIs', { rate: `₹${price}`, unit: t(`units.${unit}`) })}</p>}
      </div>
      {row('weights', t('looseSale.weightButtons'))}
      {row('rupees', t('looseSale.rupeeButtons'))}
    </fieldset>
  )
}
