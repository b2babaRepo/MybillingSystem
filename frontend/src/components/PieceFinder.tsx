import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { grams, karat, type JewelleryPiece } from '../lib/jewellery'
import { shownError } from '../lib/notify'
import { findPieces as find, isTag, likeliest, pieceFor } from '../lib/pieceFind'
import { FindIcon } from './PieceHead'
import { UnderBox } from './UnderBox'

/** Not on a phone: it would open the keyboard over the grid. */
const finePointer = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches

/**
 * The jewellery counter's one box for adding a piece. A scanned or typed tag adds its piece at once. A name, category
 * or HUID lists the pieces in stock to choose from: two rings differ in weight, so a name never picks one by itself
 * unless it is the only one.
 */
export function PieceFinder({ shopId, onBill, onPick, onError, onEmpty, bar = false }: { shopId: string; onBill: string[]; onPick: (piece: JewelleryPiece) => void; onError: (text: string) => void; /** In the entry grid's last row: no button, and Enter on nothing means the pieces are done. */ onEmpty?: () => void; /** In the bar over the grid: a second box, so with its own id, and the grid's row has the cursor first. */ bar?: boolean }) {
  const { t } = useTranslation()
  const id = bar ? 'jwl-find' : 'jwl-tag'
  const option = `${id}-piece`
  const [text, setText] = useState('')
  const [asked, setAsked] = useState('')
  const [open, setOpen] = useState(false)
  /** The row the arrows are on; -1: none yet, so a name's first match is taken. */
  const [active, setActive] = useState(-1)
  const query = text.trim()
  const tag = isTag(query)
  useEffect(() => {
    const wait = window.setTimeout(() => setAsked(query), 200)
    return () => window.clearTimeout(wait)
  }, [query])
  const { data, error } = useQuery({ queryKey: [shopId, 'jewellery', 'pieces', 'in', asked], queryFn: () => find('in', asked), enabled: open })
  const ready = asked === query && data != null
  const all = ready ? likeliest(data.filter((p) => !onBill.includes(p.id)), query) : []
  const matches = all.slice(0, 20)
  // Clicked: the pieces in stock at once. A tag shows its piece, and a scan still adds by its number on Enter.
  const shown = open && (!tag || matches.length > 0 || error != null)
  const at = Math.min(query && !tag ? Math.max(active, 0) : active, matches.length - 1)
  useEffect(() => { if (shown && at >= 0) document.getElementById(`${option}-${at}`)?.scrollIntoView({ block: 'nearest' }) }, [shown, at, option])

  const pick = (piece: JewelleryPiece) => { onPick(piece); setText(''); setOpen(false); setActive(-1) }

  async function add() {
    if (shown && matches[at]) { onError(''); return pick(matches[at]!) }
    if (!query) return onEmpty?.()
    onError('')
    try {
      const got = await pieceFor(query, onBill)
      if (got === 'many') { setAsked(query); setOpen(true); return }
      if ('id' in got) return pick(got)
      setOpen(false)
      // A wrong tag is cleared, or the next scan would be joined to it.
      if (isTag(query)) setText('')
      onError(t(got.why, got.values))
    } catch (e) {
      onError(shownError(e))
    }
  }

  const list = () => (
    <>
      {matches.length > 0 && <div aria-hidden className="sticky top-0 z-[1] flex items-center gap-3 border-b border-line bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand-deep"><span className="w-14 shrink-0">{t('jwl.tag')}</span><span className="min-w-0 flex-1">{t('jwl.item')}</span><span className="shrink-0">{t('jwl.colWeight')}</span></div>}
      <ul id={`${id}-list`} role="listbox" aria-label={t('jwl.addByTag')}>
        {matches.map((p, i) => (
          <li key={p.id} id={`${option}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}
            className={`flex min-h-12 cursor-pointer items-center gap-3 border-b border-line px-3 py-1.5 text-sm hover:bg-brand-soft ${i === at ? 'bg-brand-soft' : ''}`}>
            <span className="w-14 shrink-0 font-mono font-bold">J-{p.tagNo}</span>
            <span className="min-w-0 flex-1"><b className="block truncate">{p.name}</b>
              <span className="block truncate text-xs text-muted">{[karat(p.metal, p.purity), p.category, p.tray, p.huid].filter(Boolean).join(' · ')}</span></span>
            <span className="shrink-0 text-right"><b className="block tabular-nums">{grams(p.net)}</b>
              {p.onApproval && <span className="block text-xs font-semibold text-warn-ink">{t('jwl2.onApproval')}</span>}</span>
          </li>
        ))}
      </ul>
      {error != null && <p role="alert" className="px-3 py-3 text-sm font-semibold text-due">{shownError(error)}</p>}
      {!ready && error == null && <p className="px-3 py-3 text-sm text-muted">…</p>}
      {ready && matches.length === 0 && <p className="px-3 py-3 text-sm text-muted">{query ? t('jwl.nameNotFound', { name: query }) : t('pieceShow.empty')}</p>}
      {all.length > matches.length && <p className="border-t border-line px-3 py-2 text-xs text-muted">{t('jwl.moreMatches', { count: all.length - matches.length })}</p>}
    </>
  )

  return (
    <form onSubmit={(e) => { e.preventDefault(); void add() }} role={bar ? 'search' : undefined} className={bar ? 'pt-find' : 'flex gap-2'}>
      {bar && <FindIcon />}
      <div className="relative min-w-0 flex-1">
        <input id={id} autoFocus={!bar && finePointer} autoComplete="off" value={text} placeholder={t('pieceShow.scan')} aria-label={t(bar ? 'pieceShow.scan' : 'jwl.addByTag')}
          role="combobox" aria-expanded={shown} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={shown && at >= 0 ? `${option}-${at}` : undefined}
          onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); onError('') }}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && !shown && !tag) { e.preventDefault(); setOpen(true); return }
            if (!shown) return
            if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && matches.length > 0) { e.preventDefault(); setActive(e.key === 'ArrowDown' ? (at + 1) % matches.length : at <= 0 ? matches.length - 1 : at - 1) }
            else if (e.key === 'Escape') setOpen(false)
          }}
          onFocus={() => { if (query) setOpen(true) }} onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          className={onEmpty || bar ? undefined : 'h-11 w-full min-w-0 rounded-xl border border-line bg-[#f6faf9] px-3 outline-none focus:border-brand-line'} />
        {shown && (onEmpty || bar ? <UnderBox anchor={id}>{list()}</UnderBox> : (
          <div className="absolute top-full right-0 left-0 z-30 mt-1 max-h-80 overflow-auto rounded-xl border border-line bg-white text-left shadow-lg max-sm:-right-20">{list()}</div>
        ))}
      </div>
      {!onEmpty && !bar && <button className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{t('jwl.add')}</button>}
    </form>
  )
}
