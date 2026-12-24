import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { grams, karat, type JewelleryPiece } from '../lib/jewellery'
import { shownError } from '../lib/notify'
import { isTag, likeliest } from '../lib/pieceFind'

const find = (status: 'in' | 'all', text: string) => api<JewelleryPiece[]>(`/v1/jewellery/pieces?status=${status}&q=${encodeURIComponent(text)}`)

/**
 * The jewellery counter's one box for adding a piece. A scanned or typed tag adds its piece at once. A name, category
 * or HUID lists the pieces in stock to choose from: two rings differ in weight, so a name never picks one by itself
 * unless it is the only one.
 */
export function PieceFinder({ shopId, onBill, onPick, onError }: { shopId: string; onBill: string[]; onPick: (piece: JewelleryPiece) => void; onError: (text: string) => void }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [asked, setAsked] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const query = text.trim()
  const byName = query.length > 1 && !isTag(query)
  useEffect(() => {
    const wait = window.setTimeout(() => setAsked(query), 200)
    return () => window.clearTimeout(wait)
  }, [query])
  const { data, isError } = useQuery({ queryKey: [shopId, 'jewellery', 'pieces', 'in', asked], queryFn: () => find('in', asked), enabled: asked.length > 1 && !isTag(asked) })
  const ready = byName && asked === query && data != null
  const all = ready ? likeliest(data.filter((p) => !onBill.includes(p.id)), query) : []
  const matches = all.slice(0, 20)
  const shown = open && byName && !isError
  const at = Math.min(active, matches.length - 1)
  useEffect(() => { if (shown) document.getElementById(`jwl-piece-${at}`)?.scrollIntoView({ block: 'nearest' }) }, [shown, at])

  const pick = (piece: JewelleryPiece) => { onPick(piece); setText(''); setOpen(false); setActive(0) }

  async function add() {
    if (!query) return
    onError('')
    if (shown && matches.length > 0) return pick(matches[at]!)
    try {
      const found = await find('all', query)
      const free = found.filter((p) => !p.sold && !onBill.includes(p.id))
      if (free.length === 1 || (free.length > 0 && isTag(query))) return pick(free[0]!)
      if (free.length > 1) { setAsked(query); setOpen(true); return }
      // Say why: on this bill already, sold before, or nothing like it.
      const here = found.find((p) => onBill.includes(p.id))
      const sold = found.find((p) => p.sold)
      setOpen(false)
      onError(here ? t('jwl.tagOnBill', { tag: `J-${here.tagNo}` }) : !isTag(query) ? t('jwl.nameNotFound', { name: query }) : sold ? t('jwl.tagSold', { tag: `J-${sold.tagNo}` }) : t('jwl.tagNotFound', { tag: query }))
    } catch (e) {
      onError(shownError(e))
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void add() }} className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <input id="jwl-tag" autoFocus autoComplete="off" value={text} placeholder={t('jwl.tagPlaceholder')} aria-label={t('jwl.addByTag')}
          role="combobox" aria-expanded={shown} aria-controls="jwl-pieces" aria-autocomplete="list" aria-activedescendant={shown && matches.length > 0 ? `jwl-piece-${at}` : undefined}
          onChange={(e) => { setText(e.target.value); setOpen(true); setActive(0); onError('') }}
          onKeyDown={(e) => {
            if (!shown) return
            if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && matches.length > 0) { e.preventDefault(); setActive((at + (e.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length) }
            else if (e.key === 'Escape') setOpen(false)
          }}
          onFocus={() => setOpen(true)} onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          className="h-11 w-full min-w-0 rounded-xl border border-line bg-[#f6faf9] px-3 outline-none focus:border-brand-line" />
        {shown && (
          <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-line bg-white shadow-lg max-sm:-right-20">
            <ul id="jwl-pieces" role="listbox" aria-label={t('jwl.addByTag')} className="max-h-80 overflow-auto">
              {matches.map((p, i) => (
                <li key={p.id} id={`jwl-piece-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 px-3 py-1.5 text-sm hover:bg-brand-soft ${i === at ? 'bg-brand-soft' : ''}`}>
                  <span className="w-14 shrink-0 font-mono font-bold">J-{p.tagNo}</span>
                  <span className="min-w-0 flex-1"><b className="block truncate">{p.name}</b>
                    <span className="block truncate text-xs text-muted">{[karat(p.metal, p.purity), p.category, p.tray, p.huid].filter(Boolean).join(' · ')}</span></span>
                  <span className="shrink-0 text-right"><b className="block tabular-nums">{grams(p.net)}</b>
                    {p.onApproval && <span className="block text-xs font-semibold text-warn-ink">{t('jwl2.onApproval')}</span>}</span>
                </li>
              ))}
            </ul>
            {!ready && <p className="px-3 py-3 text-sm text-muted">…</p>}
            {ready && matches.length === 0 && <p className="px-3 py-3 text-sm text-muted">{t('jwl.nameNotFound', { name: query })}</p>}
            {all.length > matches.length && <p className="border-t border-line px-3 py-2 text-xs text-muted">{t('jwl.moreMatches', { count: all.length - matches.length })}</p>}
          </div>
        )}
      </div>
      <button className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{t('jwl.add')}</button>
    </form>
  )
}
