import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import './EntryGrid.css'
import { exact, goTo } from '../lib/entryRow'
import { karat, type JewelleryLine, type JewelleryPiece } from '../lib/jewellery'
import { formatRupees } from '../lib/format'
import { NumberCell } from './NumberCell'
import { PhoneGrid } from './PhoneGrid'
import { PieceFinder } from './PieceFinder'

export interface PieceRow { pieceId: string | null; label: string; rate: string; making: string; wastage: string; discount: string; locked?: boolean }
const COLS = ['rate', 'wastage', 'making', 'discount'] as const
type Col = (typeof COLS)[number]
const cell = (row: number, col: string) => `pg-${row}-${col}`
const ROWS = 12
/** To the box the next piece is added from: the grid's own last row. */
const back = () => goTo('jwl-tag') || goTo('jwl-find')
/** The "g" is left out on a phone: the heading says it. */
const Weight = ({ of }: { of: number }) => <>{of.toFixed(3)}<span className="eg-g"> g</span></>
/** Paise are left out where the table is narrow. */
const Money = ({ of }: { of: number }) => { return <><span className="eg-paise">{exact(of)}</span><span className="eg-round">{exact(Math.round(of)).slice(0, -3)}</span></> }

/**
 * The jewellery bill typed as a grid: scan or type a tag, then its rate, wastage, making and discount in the row, all from the
 * keyboard. The rows are the counter's own bill, so its payment steps (cash or udhaar, old gold, save) are unchanged.
 */
export function PieceGrid({ shopId, rows, priced, total, onPick, onError, onRemove, onSet, onDone, phone = false }: { /** The grid that moves left and right; pieces are added from the top bar. */ phone?: boolean;
  shopId: string; rows: PieceRow[]; /** The rows as the server priced them; none while it is working. */ priced?: JewelleryLine[]; total: number | null
  onPick: (piece: JewelleryPiece) => void; onError: (text: string) => void; onRemove: (row: number) => void; onSet: (row: number, col: Col, value: string) => void; onDone: () => void
}) {
  const { t } = useTranslation()
  // While a change is being priced the row keeps its last figures, so nothing jumps under the cursor.
  const [last, setLast] = useState(priced)
  if (priced && priced !== last) setLast(priced)
  const lineOf = (r: PieceRow, i: number) => (priced ?? last)?.find((l) => l.pieceId === r.pieceId) ?? priced?.[i]

  // A piece just added: its making is what the counter bargains on, but the next scan matters more, so the cursor stays in the last row.
  const [now, setNow] = useState(-1)
  const count = useRef(rows.length)
  useEffect(() => {
    if (rows.length > count.current) {
      // Added from the box in the bar: the cursor stays there for the next one, and the new row comes into view.
      const last = document.querySelector<HTMLElement>('.eg-short .eg-new')
      const box = last?.closest<HTMLElement>('.eg-frame')
      if (document.activeElement?.id !== 'jwl-find') document.getElementById('jwl-tag')?.focus()
      else if (last && box) box.scrollTop = last.offsetTop + last.offsetHeight - box.clientHeight + 40
    }
    count.current = rows.length
  }, [rows.length])

  const move = (row: number, col: Col) => (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Enter') {
      e.preventDefault()
      for (const next of COLS.slice(COLS.indexOf(col) + 1)) if (goTo(cell(row, next))) return
      back()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      for (let r = row + step; r >= 0 && r < rows.length; r += step) if (goTo(cell(r, col))) return
      if (step > 0) back()
    }
  }
  const weight = (priced ?? last ?? []).filter((l) => rows.some((r) => r.pieceId === l.pieceId)).reduce((n, l) => n + l.net, 0)
  const heads: Record<Col, string> = { rate: t('jwl.colRate'), wastage: t('jwl.wastagePct'), making: t('jwl.colMaking'), discount: t('discount.total') }

  const box = (r: PieceRow, i: number, c: Col) => {
    const l = lineOf(r, i)
    const fixed = !l || l.fixedPrice
    return <NumberCell late id={cell(i, c)} disabled={(c === 'discount' ? !l : fixed) || (c === 'rate' && !!r.locked)} label={`${heads[c]}: ${l?.name ?? r.label}`} onMove={move(i, c)}
      value={r[c] !== '' ? Number(r[c]) : !l ? null : c === 'discount' ? l.discount ?? 0 : l.fixedPrice ? null : c === 'rate' ? l.ratePerGram : c === 'wastage' ? l.wastagePercent : l.makingValue}
      onChange={(n) => { if (c !== 'rate' || n > 0) onSet(i, c, String(n)) }} onClear={() => onSet(i, c, '')} />
  }
  if (phone) {
    const purity = (l: JewelleryLine) => (l.metal === 'gold' ? karat(l.metal, l.purity) : `${t('jwl.silver')} ${l.purity}`)
    const text = (i: number, of: (l: JewelleryLine) => string) => { const l = lineOf(rows[i], i); return <span className="pg-text">{l ? of(l) : '…'}</span> }
    if (rows.length === 0) return <p className="rounded-2xl bg-white p-6 text-center text-muted shadow-sm">{t('jwl.emptyBill')}</p>
    return <PhoneGrid count={rows.length} onRemove={onRemove} name={(i) => lineOf(rows[i], i)?.name ?? rows[i].label} amount={(i) => { const l = lineOf(rows[i], i); return l ? formatRupees(l.taxable) : '…' }}
      sub={(i) => { const l = lineOf(rows[i], i); return l ? [l.tagNo ? `J-${l.tagNo}` : '', purity(l)].filter(Boolean).join(' · ') : '' }}
      cols={[{ key: 'gross', label: t('jwl.gross'), width: 66 }, { key: 'rate', label: heads.rate, width: 84 }, { key: 'making', label: heads.making, width: 78 }, { key: 'wastage', label: heads.wastage, width: 78 }, { key: 'discount', label: heads.discount, width: 80 },
        { key: 'stone', label: t('jwl.stoneWt'), width: 66 }, { key: 'net', label: t('jwl.colNet'), width: 70 }, { key: 'stoneValue', label: t('jwl.colStones'), width: 78 }, { key: 'huid', label: 'HUID', width: 76, left: true }]}
      cell={(i, key) => (COLS as readonly string[]).includes(key) ? box(rows[i], i, key as Col) : text(i, (l) => key === 'gross' ? l.gross.toFixed(3) : key === 'net' ? l.net.toFixed(3) : key === 'stone' ? (l.stone ? l.stone.toFixed(3) : '—') : key === 'huid' ? l.huid ?? '—' : l.stoneValue ? formatRupees(l.stoneValue) : '—')} />
  }

  return (
    <section className="eg from-right" aria-label={t('entryGrid.title')}>
      <div className="eg-frame eg-short eg-tab">
        <table>
          <colgroup><col className="eg-w-no" /><col /><col className="eg-w-list eg-w-net" /><col className="eg-w-list" /><col className="eg-w-list" /><col className="eg-w-list" /><col className="eg-w-list" /><col className="eg-w-amt" /><col className="eg-w-x" /></colgroup>
          <thead>
            <tr><th className="eg-no">#</th><th className="eg-left">{t('jwl.colItem')}</th><th title={t('jwl.colNet')}>{t('jwl.colWeight')}</th><th>{heads.rate}</th><th title={heads.wastage}>{t('jwl.colWastage')}</th><th>{heads.making}</th>
              <th>{heads.discount}</th><th>{t('entryGrid.amount')}</th><th><span className="sr-only">{t('remove')}</span></th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const l = lineOf(r, i)
              const name = l?.name ?? r.label
              return (
                <tr key={r.pieceId ?? i} className={now === i ? 'eg-now' : undefined} onFocus={() => setNow(i)}>
                  <td className="eg-no">{i + 1}</td>
                  <td className="eg-left eg-text eg-name break-words">{name}{l && <span className="block text-xs font-normal text-muted">{l.tagNo ? `J-${l.tagNo} · ` : ''}{l.metal === 'gold' ? karat(l.metal, l.purity) : `${t('jwl.silver')} ${l.purity}`}{l.huid ? ` · HUID ${l.huid}` : ''}</span>}</td>
                  <td className="eg-text" data-l={t('jwl.colNet')}>{l ? <Weight of={l.net} /> : '…'}</td>
                  {COLS.map((c) => (
                    <td key={c} data-l={c === 'making' && l ? t(`jwl.makingKind.${l.makingType}`) : heads[c]} title={c === 'making' && l ? t(`jwl.makingKind.${l.makingType}`) : undefined}>
                      {box(r, i, c)}
                    </td>
                  ))}
                  <td className="eg-text eg-amount" data-l={t('entryGrid.amount')}>{l ? <Money of={l.taxable} /> : '…'}</td>
                  <td className="eg-cut"><button type="button" className="eg-x" aria-label={t('entryGrid.remove', { name })} title={t('entryGrid.remove', { name })} onClick={() => { onRemove(i); back() }}>×</button></td>
                </tr>
              )
            })}
            <tr className={`eg-new ${now === rows.length ? 'eg-now' : ''}`} onFocus={() => setNow(rows.length)}>
              <td className="eg-no">{rows.length + 1}</td>
              <td className="eg-left eg-name" colSpan={2}><PieceFinder shopId={shopId} onBill={rows.flatMap((r) => r.pieceId ?? [])} onError={onError} onPick={onPick} onEmpty={onDone} /></td>
              {[0, 1, 2, 3, 4, 5].map((n) => <td key={n} />)}
            </tr>
            {Array.from({ length: Math.max(0, ROWS - 1 - rows.length) }, (_, k) => (
              <tr key={`blank-${k}`} className="eg-blank" aria-hidden="true" onClick={() => back()}><td className="eg-no">{rows.length + 2 + k}</td>{[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <td key={n} />)}</tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot><tr><td /><td className="eg-left">{t('pieceShow.count', { count: rows.length })}</td><td><Weight of={weight} /></td><td /><td /><td /><td /><td>{total === null ? '…' : <Money of={total} />}</td><td /></tr></tfoot>
          )}
        </table>
      </div>
      <p className="eg-info max-lg:!hidden">{t('entryGrid.keys')}</p>
    </section>
  )
}
