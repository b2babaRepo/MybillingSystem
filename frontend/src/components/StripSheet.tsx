import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'
import { lineAmount } from '../lib/stripQty'
import { packName, stripText } from '../lib/stripSale'
import type { Unit } from '../lib/types'
import { Keypad } from './Keypad'
import { Sheet } from './ui'

const TABLETS = [1, 2, 3, 4, 5, 6, 10]
const STRIPS = [1, 2, 3, 5, 10]

interface Props {
  name: string
  unit: Unit
  perPack: number
  /** The rate a strip for that many strips (wholesale from its quantity). */
  rateAt: (quantity: number) => number
  /** The line being changed, in strips; none: a new one. */
  now?: number
  onPick: (quantity: number) => void
  onClose: () => void
}

/** Sells a medicine the way it is asked for: "2 tablets" or "1 strip", each with what it comes to. Bills stay in strips. */
export function StripSheet({ name, unit, perPack, rateAt, now, onPick, onClose }: Props) {
  const { t } = useTranslation()
  // In tablets. One strip to start with, the usual sale.
  const [picked, setPicked] = useState(now === undefined ? perPack : Math.round(now * perPack))
  const [pad, setPad] = useState<'strips' | 'tablets' | null>(null)
  const [typed, setTyped] = useState('')
  const n = Math.floor(Number(typed)) || 0
  const all = pad === 'strips' ? n * perPack : pad === 'tablets' ? n : picked
  const quantity = Math.round((all / perPack) * 1000) / 1000
  const rate = rateAt(quantity)
  const said = stripText(quantity, perPack, unit, t)
  const money = (q: number) => { const r = rateAt(q); return r > 0 ? formatRupees(lineAmount(Math.round(q * 1000) / 1000, r)) : null }

  const chip = (key: string, on: boolean, top: string, below: string | null, pick: () => void) => (
    <button key={key} type="button" aria-pressed={on} onClick={pick}
      className={`min-h-[60px] rounded-[14px] border-2 px-1 py-1.5 leading-tight ${on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink'}`}>
      <span className="block text-lg font-bold">{top}</span>
      {below && <span className={`block text-sm ${on ? '' : 'text-muted'}`}>{below}</span>}
    </button>
  )
  const openPad = (u: 'strips' | 'tablets') => { setTyped(''); setPad(u) }

  return (
    <Sheet title={name} onClose={onClose}>
      <div className="flex flex-col gap-3 text-ink">
        {rateAt(1) > 0 && <p className="-mt-3 text-muted">{t('stripSale.rate', { rate: formatRupees(rateAt(1)), n: perPack, each: formatRupees(lineAmount(Math.round(1000 / perPack) / 1000, rateAt(1))) })}</p>}
        {pad ? (
          <>
            <div role="group" className="flex gap-1 rounded-[14px] bg-line p-1">
              {(['tablets', 'strips'] as const).map((u) => (
                <button key={u} type="button" aria-pressed={pad === u} onClick={() => openPad(u)} className={`h-11 flex-1 rounded-[11px] font-bold ${pad === u ? 'bg-white text-brand shadow-sm' : 'text-muted'}`}>{t(u === 'tablets' ? 'stripSale.tabs' : `units.${packName(unit)}`, { count: 2 })}</button>
              ))}
            </div>
            <div className="flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border-2 border-brand bg-white px-4 py-2">
              <output className="text-4xl font-bold tabular-nums">{typed || '0'}</output>
              {all > 0 && <span className="text-right text-sm text-muted">{said}<b className="block text-2xl text-ink tabular-nums">{money(quantity)}</b></span>}
            </div>
            <Keypad value={typed} onChange={setTyped} maxDecimals={0} />
          </>
        ) : (
          <>
            <div>
              <h3 className="mb-2 font-bold">{t('stripSale.loose')}</h3>
              <div className="grid grid-cols-4 gap-2">
                {TABLETS.filter((x) => x < perPack).map((x) => chip(`t${x}`, picked === x, String(x), money(x / perPack), () => setPicked(x)))}
                {chip('to', false, t('looseSale.other'), null, () => openPad('tablets'))}
              </div>
            </div>
            <div>
              <h3 className="mb-2 font-bold">{t('stripSale.strips')}</h3>
              <div className="grid grid-cols-3 gap-2">
                {STRIPS.map((x) => chip(`s${x}`, picked === x * perPack, `${x} ${t(`units.${packName(unit)}`, { count: x })}`, money(x), () => setPicked(x * perPack)))}
                {chip('so', false, t('looseSale.other'), t('stripSale.typeNumber'), () => openPad('strips'))}
              </div>
            </div>
          </>
        )}
        <button type="button" disabled={all <= 0} onClick={() => onPick(quantity)} className={`min-h-14 w-full rounded-2xl text-xl font-bold ${btn.solid} disabled:opacity-40`}>
          {all > 0 ? t(now === undefined ? 'looseSale.add' : 'looseSale.change', { what: [said, rate > 0 ? money(quantity) : null].filter(Boolean).join(', ') }) : t('looseSale.enter')}
        </button>
      </div>
    </Sheet>
  )
}
