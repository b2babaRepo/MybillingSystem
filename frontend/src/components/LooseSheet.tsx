import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'
import { shortQty, smallUnit, worthOf, type LooseButtons } from '../lib/loose'
import { lineAmount } from '../lib/stripQty'
import type { Unit } from '../lib/types'
import { Keypad } from './Keypad'
import { Sheet } from './ui'

/** What the customer asked for: a weight (in the item's unit), or so many rupees' worth. */
export type LooseAsk = { kind: 'weight'; quantity: number } | { kind: 'rupees'; rupees: number }
type PadUnit = 'small' | 'rupees' | 'whole'

interface Props {
  name: string
  unit: Unit
  /** The rate per unit on this bill; 0: not set, so only weights can be asked. */
  rate: number
  /** The rate for that much of it (wholesale from its quantity). */
  rateAt?: (quantity: number) => number
  buttons: LooseButtons
  /** The rate rules for a rupee amount (see worthOf). */
  rules: { noLess?: boolean; noMore?: boolean }
  /** Off on a "rate + GST" bill, where the amount is not yet what the customer pays. */
  rupeesOk: boolean
  /** The line being changed; none: a new one. */
  now?: LooseAsk
  onPick: (ask: LooseAsk) => void
  onClose: () => void
}

/**
 * Sells loose goods the way they are asked for: "50 g mangrela" or "₹10 ajwain". Each button shows the other half, so
 * nobody works it out; "Other" opens a number pad for any weight or amount.
 */
export function LooseSheet({ name, unit, rate, rateAt = () => rate, buttons, rules, rupeesOk, now, onPick, onClose }: Props) {
  const { t } = useTranslation()
  const small = smallUnit(unit)!
  const rupees = rupeesOk && rate > 0
  const [ask, setAsk] = useState<LooseAsk>(now ?? (buttons.weights.length || !rupees ? { kind: 'weight', quantity: (buttons.weights[0] ?? 50) / 1000 } : { kind: 'rupees', rupees: buttons.rupees[0] }))
  const [pad, setPad] = useState<PadUnit | null>(null)
  const [typed, setTyped] = useState('')

  const weight = (q: number) => { const s = shortQty(q, unit); return `${s.n} ${t(`units.${s.unit}`, { count: s.n })}` }
  const worth = (r: number) => worthOf(r, rate, rules)
  const n = Number(typed)
  // Grams are whole; kilos go to three places, which is the gram again.
  const typedAsk: LooseAsk | null = !(n > 0) ? null : pad === 'rupees' ? { kind: 'rupees', rupees: n } : { kind: 'weight', quantity: Math.round(pad === 'small' ? n : n * 1000) / 1000 }
  const chosen = pad ? typedAsk : ask
  const w = chosen?.kind === 'rupees' ? worth(chosen.rupees) : null
  const ready = !!chosen && (chosen.kind === 'weight' ? chosen.quantity > 0 : !!w)
  const both = !chosen ? null : chosen.kind === 'weight'
    ? { weight: weight(chosen.quantity), money: rate > 0 ? formatRupees(lineAmount(chosen.quantity, rateAt(chosen.quantity), unit)) : null }
    : w && { weight: weight(w.quantity), money: formatRupees(chosen.rupees) }

  const chip = (key: string, on: boolean, top: string, below: string | null, pick: () => void) => (
    <button key={key} type="button" aria-pressed={on} onClick={pick}
      className={`min-h-[60px] rounded-[14px] border-2 px-1 py-1.5 leading-tight ${on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink'}`}>
      <span className="block text-lg font-bold">{top}</span>
      {below && <span className={`block text-sm ${on ? '' : 'text-muted'}`}>{below}</span>}
    </button>
  )
  const openPad = (u: PadUnit) => { setTyped(''); setPad(u) }
  const padUnits: [PadUnit, string][] = [['small', t(`looseSale.${small}`)], ...(rupees ? [['rupees', t('looseSale.rupees')] as [PadUnit, string]] : []), ['whole', t(`units.${unit}`)]]

  return (
    <Sheet title={name} onClose={onClose}>
      <div className="flex flex-col gap-3 text-ink">
        {rate > 0 && <p className="-mt-3 text-muted">{t('looseSale.rate', { rate: formatRupees(rate), unit: t(`units.${unit}`), small: formatRupees(lineAmount(0.1, rate)), hundred: `100 ${t(`units.${small}`)}` })}</p>}
        {pad ? (
          <>
            <div role="group" className="flex gap-1 rounded-[14px] bg-line p-1">
              {padUnits.map(([u, label]) => (
                <button key={u} type="button" aria-pressed={pad === u} onClick={() => openPad(u)} className={`h-11 flex-1 rounded-[11px] font-bold ${pad === u ? 'bg-white text-brand shadow-sm' : 'text-muted'}`}>{label}</button>
              ))}
            </div>
            <div className="flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border-2 border-brand bg-white px-4 py-2">
              <output className="text-4xl font-bold tabular-nums">{pad === 'rupees' ? `₹${typed || '0'}` : `${typed || '0'} ${t(`units.${pad === 'small' ? small : unit}`, { count: n })}`}</output>
              {both && <span className="text-right text-sm text-muted">{t(pad === 'rupees' ? 'looseSale.weigh' : 'looseSale.comesTo')}<b className="block text-2xl text-ink tabular-nums">{pad === 'rupees' ? both.weight : both.money ?? '—'}</b></span>}
            </div>
            <Keypad value={typed} onChange={setTyped} maxDecimals={pad === 'small' ? 0 : pad === 'rupees' ? 2 : 3} />
          </>
        ) : (
          <>
            <div>
              <h3 className="mb-2 font-bold">{t('looseSale.byWeight')}</h3>
              <div className="grid grid-cols-3 gap-2">
                {buttons.weights.map((g) => chip(`w${g}`, ask.kind === 'weight' && ask.quantity === g / 1000, weight(g / 1000), rate > 0 ? formatRupees(lineAmount(g / 1000, rateAt(g / 1000), unit)) : null, () => setAsk({ kind: 'weight', quantity: g / 1000 })))}
                {chip('wo', false, t('looseSale.other'), t(`looseSale.type_${small}`), () => openPad('small'))}
              </div>
            </div>
            {rupees && buttons.rupees.length > 0 && (
              <div>
                <h3 className="mb-2 font-bold">{t('looseSale.byRupees')}</h3>
                <div className="grid grid-cols-3 gap-2">
                  {/* An amount too small to weigh (₹5 of cardamom is under 3 g) has no button. */}
                  {buttons.rupees.map((r) => ({ r, got: worth(r) })).filter((x) => x.got && x.got.quantity >= 0.003).map(({ r, got }) =>
                    chip(`r${r}`, ask.kind === 'rupees' && ask.rupees === r, `₹${r}`, weight(got!.quantity), () => setAsk({ kind: 'rupees', rupees: r })))}
                  {chip('ro', false, t('looseSale.other'), t('looseSale.typeRupees'), () => openPad('rupees'))}
                </div>
              </div>
            )}
          </>
        )}
        <button type="button" disabled={!ready} onClick={() => chosen && onPick(chosen)} className={`min-h-14 w-full rounded-2xl text-xl font-bold ${btn.solid} disabled:opacity-40`}>
          {both && ready ? t(now ? 'looseSale.change' : 'looseSale.add', { what: [both.weight, both.money].filter(Boolean).join(', ') }) : t('looseSale.enter')}
        </button>
      </div>
    </Sheet>
  )
}
