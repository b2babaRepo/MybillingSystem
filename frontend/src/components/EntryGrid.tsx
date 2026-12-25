import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import './EntryGrid.css'
import { rankItems } from '../lib/counterSearch'
import type { CartLine } from '../lib/data'
import { asBags, asLoose, exact, goTo as go, priceAt } from '../lib/entryRow'
import { formatRupees } from '../lib/format'
import { garmentRate } from '../lib/gst'
import { round2 } from '../lib/local'
import { cartAmount, formatStripQty } from '../lib/stripQty'
import type { Product } from '../lib/types'
import { NumberCell } from './NumberCell'
import { UnderBox } from './UnderBox'

const cell = (row: number, col: string) => `eg-${row}-${col}`
const COLS = ['qty', 'unit', 'price', 'disc']
const ROWS = 16

/**
 * The bill typed as a grid across the whole window, one row an item, the way desktop billing programs do it: name,
 * quantity, unit, list price, discount, next row, without leaving the keyboard. It works on the bill screen's own open
 * bill, so the payment steps after it (cash or udhaar, customer, save) are the same ones the pictures use. A price typed
 * under the item's usual one is a discount off it, as everywhere in the app, and the row then shows it as one.
 */
export function EntryGrid({ products, cart, setCart, onAdd, onCode, onLoose, onDone, setQuantity, setPrice, regularOf, offOf, bagUnitPrice, gst }: {
  products: Product[]; cart: CartLine[]; setCart: (change: (now: CartLine[]) => CartLine[]) => void
  onAdd: (item: Product) => void; /** A scanned or typed code: true when it was an item. */ onCode: (code: string) => boolean | Promise<boolean>
  onLoose: (name: string) => void; /** Enter on an empty row: the items are done, on to the money. */ onDone: () => void
  setQuantity: (row: number, n: number) => void; setPrice: (row: number, n: number) => void
  regularOf: (l: CartLine) => number; offOf: (l: CartLine) => { percent: number; amount: number } | null; bagUnitPrice: (item: Product) => number; /** This bill carries GST. */ gst: boolean
}) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const query = text.trim()
  const hits = open && query ? rankItems(products, query, null, 12) : []
  const at = Math.min(active, Math.max(0, hits.length - 1))
  useEffect(() => { if (hits.length > 0) document.getElementById(`eg-hit-${at}`)?.scrollIntoView({ block: 'nearest' }) }, [at, hits.length])

  // The item just picked: once it is on the bill, its quantity is the next thing to type.
  const added = useRef<string | null>(null)
  useEffect(() => {
    if (!added.current) return
    const row = cart.findLastIndex((l) => l.productId === added.current && !l.bags)
    if (row < 0) return
    added.current = null
    go(cell(row, 'qty'))
  }, [cart])
  const pick = (item: Product) => { added.current = item.id; setText(''); setOpen(false); setActive(0); onAdd(item) }

  async function enter() {
    if (!query) { onDone(); return }
    // A scanner's code first: it is exact, a name match is a guess.
    // A name with a number in it ("Sugar 5 kg") is no code: asking the server about it would hold up the typing.
    const name = hits.length > 0 && /\s/.test(query)
    if (!name && /\d/.test(query) && await onCode(query)) { setText(''); setOpen(false); return }
    if (hits.length > 0 && !/^\d{8,14}$/.test(query)) pick(hits[at]!)
  }

  const move = (row: number, col: string) => (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Enter') {
      e.preventDefault()
      for (const next of COLS.slice(COLS.indexOf(col) + 1)) if (next !== 'unit' && go(cell(row, next))) return
      go('eg-new')
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      // The arrows change a unit's own choice, so there they stay in the box.
      if (col === 'unit') return
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      for (let r = row + step; r >= 0 && r < cart.length; r += step) if (go(cell(r, col))) return
      if (step > 0) go('eg-new')
    }
  }

  // The row being typed in, and what is worth knowing about its item.
  const [now, setNow] = useState(-1)
  // A row the search box or a scan put in (or added to) lights up, scrolled into sight inside the grid only.
  const before = useRef(cart)
  useEffect(() => {
    const was = before.current
    before.current = cart
    const box = document.getElementById('eg-new')?.closest<HTMLElement>('.eg-frame')
    if (!box || cart.length < was.length || box.contains(document.activeElement)) return
    const row = cart.findIndex((l, i) => l !== was[i])
    if (row < 0) return
    setNow(row)
    const tr = box.querySelectorAll<HTMLElement>('tbody tr')[row]
    if (tr) box.scrollTop = Math.max(0, tr.offsetTop - box.clientHeight / 2)
  }, [cart])
  const line = cart[now]
  const its = line && products.find((p) => p.id === line.productId)
  const rate = its && gst ? garmentRate(its.hsnCode, its.gstRate, line.unitPrice) : null
  return (
    <section className="eg eg-sale" aria-label={t('entryGrid.title')}>
      <div className="eg-frame">
        <table>
          <colgroup><col className="eg-w-no" /><col /><col className="eg-w-qty" /><col className="eg-w-unit" /><col className="eg-w-list" /><col className="eg-w-disc" /><col className="eg-w-off" /><col className="eg-w-amt" /><col className="eg-w-x" /></colgroup>
          <thead>
            <tr>
              <th className="eg-no">#</th><th className="eg-left">{t('entryGrid.item')}</th><th>{t('entryGrid.qty')}</th><th className="eg-left">{t('entryGrid.unit')}</th>
              <th>{t('entryGrid.list')}</th><th>{t('entryGrid.disc')}</th><th className="eg-off">{t('entryGrid.off')}</th><th>{t('entryGrid.amount')}</th><th><span className="sr-only">{t('remove')}</span></th>
            </tr>
          </thead>
          <tbody>
            {cart.map((l, i) => {
              const item = products.find((p) => p.id === l.productId)
              const size = item?.bagSize ?? 0
              const list = regularOf(l)
              const off = l.bags ? null : offOf(l)
              const pack = l.bags ? l.packPrice ?? round2(l.unitPrice * size) : null
              return (
                <tr key={`${l.productId ?? l.name}-${i}`} className={now === i ? 'eg-now' : undefined} onFocus={() => setNow(i)}>
                  <td className="eg-no">{i + 1}</td>
                  <td className="eg-left eg-text eg-name break-words">{l.name}</td>
                  <td data-l={t('entryGrid.qty')}><NumberCell id={cell(i, 'qty')} value={l.bags ?? l.quantity} decimals={3} perPack={l.bags ? null : item?.unitsPerPack} label={`${t('entryGrid.qty')}: ${l.name}`} onMove={move(i, 'qty')}
                    onChange={(n) => { if (!(n > 0)) return; if (l.bags && item) setCart((now) => now.map((x, k) => (k === i ? asBags(x, item, n, bagUnitPrice(item)) : x))); else setQuantity(i, n) }} /></td>
                  <td className="eg-left" data-l={t('entryGrid.unit')}>{item && size > 0 ? (
                    <select id={cell(i, 'unit')} value={l.bags ? 'bag' : 'one'} aria-label={`${t('entryGrid.unit')}: ${l.name}`} onKeyDown={move(i, 'unit')}
                      onChange={(e) => { const bag = e.target.value === 'bag'; setCart((now) => now.map((x, k) => (k === i ? (bag ? asBags(x, item, x.quantity, bagUnitPrice(item)) : asLoose(x, item)) : x))) }}>
                      <option value="one">{t(`units.${l.unit}`)}</option>
                      <option value="bag">{t('entryGrid.bag', { size })}</option>
                    </select>
                  ) : <span className="eg-text block">{t(`units.${l.unit}`)}</span>}</td>
                  <td data-l={t('entryGrid.list')} className={l.unitPrice > 0 ? undefined : 'eg-missing'}><NumberCell id={cell(i, 'price')} value={pack ?? (l.unitPrice > 0 ? Math.max(l.unitPrice, off ? list : 0) : null)} disabled={pack !== null} label={`${t('entryGrid.list')}: ${l.name}`} onMove={move(i, 'price')}
                    onChange={(n) => setPrice(i, round2(n))} /></td>
                  <td data-l={t('entryGrid.disc')}><NumberCell id={cell(i, 'disc')} value={off?.percent ?? null} disabled={!!l.bags || !(list > 0)} label={`${t('entryGrid.disc')}: ${l.name}`} onMove={move(i, 'disc')}
                    onChange={(n) => { const price = priceAt(list, n); if (price !== null) setPrice(i, price) }} onClear={() => { if (off) setPrice(i, list) }} /></td>
                  <td className="eg-text eg-off">{exact(off?.amount ?? 0)}</td>
                  <td className="eg-text eg-amount" data-l={t('entryGrid.amount')}>{exact(cartAmount(l))}</td>
                  <td className="eg-cut"><button type="button" className="eg-x" aria-label={t('entryGrid.remove', { name: l.name })} title={t('entryGrid.remove', { name: l.name })}
                    onClick={() => { setCart((now) => now.filter((_, k) => k !== i)); go('eg-new') }}>×</button></td>
                </tr>
              )
            })}
            <tr className={`eg-new ${now === cart.length ? 'eg-now' : ''}`} onFocus={() => setNow(cart.length)}>
              <td className="eg-no">{cart.length + 1}</td>
              <td className="eg-left eg-name eg-find">
                <input id="eg-new" value={text} placeholder={t('entryGrid.find')} aria-label={t('entryGrid.item')} autoComplete="off" autoCapitalize="off"
                  role="combobox" aria-expanded={hits.length > 0} aria-controls="eg-hits" aria-autocomplete="list" aria-activedescendant={hits.length > 0 ? `eg-hit-${at}` : undefined}
                  onChange={(e) => { setText(e.target.value); setOpen(true); setActive(0) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
                  onKeyDown={(e) => {
                    if (e.ctrlKey || e.metaKey || e.altKey) return
                    if (e.key === 'Enter') { e.preventDefault(); void enter() }
                    else if (e.key === 'Escape') { setText(''); setOpen(false) }
                    else if (e.key === 'ArrowDown' && hits.length > 0) { e.preventDefault(); setActive((at + 1) % hits.length) }
                    else if (e.key === 'ArrowUp') { e.preventDefault(); if (hits.length > 0) setActive((at + hits.length - 1) % hits.length); else if (cart.length > 0) go(cell(cart.length - 1, 'qty')) }
                  }} />
                {open && query && (
                  <UnderBox anchor="eg-new"><ul id="eg-hits" role="listbox" aria-label={t('entryGrid.item')}>
                    {hits.map((p, k) => (
                      <li key={p.id} id={`eg-hit-${k}`} role="option" aria-selected={k === at} onMouseDown={(e) => { e.preventDefault(); pick(p) }}>
                        <span className="min-w-0 flex-1"><b className="block break-words">{p.name}</b>
                          <span className={`block text-sm ${!p.uncounted && !p.isService && p.stock <= 0 ? 'font-semibold text-due' : 'text-muted'}`}>{p.isService ? '' : p.uncounted ? t('stock.notCounted') : t('entryGrid.stock', { n: formatStripQty(p.stock, p.unitsPerPack), unit: t(`units.${p.unit}`) })}</span></span>
                        <b className="shrink-0">{p.sellingPrice > 0 ? formatRupees(p.sellingPrice) : t('stock.noPrice')}</b>
                      </li>
                    ))}
                    {hits.length === 0 && <>
                      <p className="px-3 pt-3 text-sm text-muted">{t('entryGrid.none', { text: query })}</p>
                      {!/^\d+$/.test(query) && <li role="option" aria-selected={false} className="font-semibold text-brand" onMouseDown={(e) => { e.preventDefault(); onLoose(query); setText('') }}>+ {t('entryGrid.loose', { text: query })}</li>}
                    </>}
                  </ul></UnderBox>
                )}
              </td>
              {[0, 1, 2, 3, 4, 5, 6].map((n) => <td key={n} className={n === 4 ? 'eg-off' : undefined} />)}
            </tr>
            {Array.from({ length: Math.max(0, ROWS - 1 - cart.length) }, (_, k) => (
              <tr key={`blank-${k}`} className="eg-blank" aria-hidden="true" onClick={() => go('eg-new')}><td className="eg-no">{cart.length + 2 + k}</td>{[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <td key={n} className={n === 5 ? 'eg-off' : undefined} />)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="eg-info">{its ? <>
        {!its.isService && !its.uncounted && <span className={line.quantity > its.stock ? 'font-semibold text-due' : undefined}>{t('entryGrid.stock', { n: formatStripQty(its.stock, its.unitsPerPack), unit: t(`units.${its.unit}`) })}{line.quantity > its.stock ? ` · ${t('entryGrid.over')}` : ''}</span>}
        {rate !== null && <span>GST <b>{rate}%</b></span>}
        {(offOf(line)?.amount ?? 0) > 0 && !line.bags && <span>{t('entryGrid.each')} <b>{exact(line.unitPrice)}</b></span>}
      </> : <span className="max-lg:hidden">{t('entryGrid.hint')}</span>}</p>
    </section>
  )
}
