import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import './PieceTiles.css'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'
import { grams, karat, piecePrice, type JewelleryPiece, type JewelleryQuote, type MetalRates, gstBody, type GstWay } from '../lib/jewellery'
import { notify, shownError } from '../lib/notify'
import { nameIn } from '../lib/categoryTree'
import { kindArt, kindOf } from '../lib/pieceArt'
import { categoryOfGroup, categoryOfPiece, plainName, useCounterTree } from '../lib/pieceMenu'
import { isTag, pieceFor } from '../lib/pieceFind'
import { useShopSettings } from '../lib/reports'
import { FindIcon, PieceHead } from './PieceHead'
import { PiecePhotoButtons, PiecePicture } from './PiecePhoto'
import { PieceSizer } from './PieceSizer'
import { stackAlike, tagsShort } from '../lib/pieceStack'
import { savedSizes, saveSizes, type PieceSizes } from '../lib/pieceSizes'
import { Drawer } from './ui'

const PAGE = 48

/**
 * The counter's collection, one window: every piece in stock as a picture on velvet, by group, at today's price. A tap
 * opens the piece with how its price is made; from there it goes on the bill. The one search box also takes a scanned
 * tag, which goes straight on the bill. The bill and the money are taken in the bill panel.
 */
export function PieceTiles({ away, shopId, onBill, gstWay, onAdd, onRemove, onStock, error, onError, focus, foot, gst: gstPick, tools, note, forCustomer, onCustomer, slot = null }: { /** A phone's bill: the search stands in the app's top bar. */ slot?: HTMLElement | null;
  /** The bill's goods go to another state: IGST. */ away: boolean; shopId: string; onBill: string[]; gstWay: GstWay; onAdd: (piece: JewelleryPiece) => void; onRemove: (pieceId: string) => void; onStock: () => void
  /** Why the last tag was not added; shown in the window's head, which stays in view. */ error: string; onError: (text: string) => void
  /** Start in the search box, ready for the scanner (not on a phone, where it would open the keyboard). */ focus: boolean
  /** The bill so far, along the bottom. */ foot?: ReactNode
  /** How GST goes on the bill, beside the search. */ gst?: ReactNode
  /** The bar's other buttons, and what opens under it. */ tools: ReactNode; note?: ReactNode
  /** A customer is looking: tag numbers are hidden. */ forCustomer: boolean; onCustomer: () => void
}) {
  const { t, i18n } = useTranslation()
  const tree = useCounterTree()
  const [sizes, setSizes] = useState<PieceSizes>(savedSizes)
  const [sizing, setSizing] = useState(false)
  const pieces = useQuery({ queryKey: [shopId, 'jewellery', 'pieces', 'in', ''], queryFn: () => api<JewelleryPiece[]>('/v1/jewellery/pieces?status=in&q=') })
  const rates = useQuery({ queryKey: [shopId, 'jewellery', 'rates'], queryFn: () => api<MetalRates>('/v1/jewellery/rates') }).data?.current
  const settings = useShopSettings(shopId).data
  const gst = !!settings?.gstin && !settings.gstComposition && gstWay !== 'none'
  const [group, setGroup] = useState('')
  const [text, setText] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [shown, setShown] = useState(PAGE)
  const frame = useRef<HTMLElement>(null)
  // The categories stand on one line: a mouse wheel over it slides it sideways, until its end, then the page moves on.
  const [line, setLine] = useState<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = line
    if (!el) return
    const slide = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || el.scrollWidth <= el.clientWidth + 1) return
      const at = el.scrollLeft
      el.scrollLeft += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
      if (el.scrollLeft !== at) e.preventDefault()
    }
    el.addEventListener('wheel', slide, { passive: false })
    return () => el.removeEventListener('wheel', slide)
  }, [line])
  const pickGroup = (key: string) => {
    setGroup(key); setText(''); setShown(PAGE); onError('')
    // Far down one group, the next one starts from its top.
    if (frame.current && frame.current.getBoundingClientRect().top < 0) frame.current.scrollIntoView({ block: 'start' })
  }

  // The shop's own groups; a piece without one goes under its category as the platform names it.
  const groupName = (p: JewelleryPiece) => p.category?.trim() || nameIn(categoryOfPiece(p, tree), i18n.language)
  const groupKey = (p: JewelleryPiece) => plainName(groupName(p))
  const all = useMemo(() => pieces.data ?? [], [pieces.data])
  const groups = new Map<string, { label: string; count: number; art: string; picture?: string; place: number; hidden: boolean }>()
  const places = tree.flatMap((d) => d.categories)
  for (const p of all) {
    const label = groupName(p)
    const key = groupKey(p)
    const known = groups.get(key)
    if (known) { known.count++; continue }
    const own = categoryOfGroup(label, tree)
    const cat = own ?? categoryOfPiece(p, tree)
    groups.set(key, { label, count: 1, art: kindArt(kindOf(p), p.metal), picture: cat.picture, place: own ? places.indexOf(own) : places.length, hidden: !!own?.hidden })
  }
  // In the platform's order, so each stays where the hand knows it. A hidden one leaves the row; its pieces stay under All.
  const rail = [...groups].filter(([, g]) => !g.hidden).sort((a, b) => a[1].place - b[1].place || b[1].count - a[1].count || a[1].label.localeCompare(b[1].label))
  // The group was emptied (its last piece sold): back to everything.
  const chosen = groups.has(group) ? group : ''
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  // A search looks through every group.
  const list = all.filter((p) => (words.length > 0 || !chosen || groupKey(p) === chosen)
    && words.every((w) => `j-${p.tagNo} ${p.tagNo} ${p.name} ${p.category ?? ''} ${karat(p.metal, p.purity)} ${p.huid ?? ''}`.toLowerCase().includes(w)))
  const stacks = stackAlike(list)
  const price = (p: JewelleryPiece) => { const n = rates ? piecePrice(p, rates) : null; return n === null ? null : Math.round(gst && gstWay === 'plus' ? n * 1.03 : n) }
  /** Enter, or the scanner's own: a tag adds its piece, a name adds the only one left showing. */
  async function enter() {
    const query = text.trim()
    if (!query) return
    onError('')
    const free = list.filter((p) => !onBill.includes(p.id))
    const alike = stackAlike(free).length === 1
    if (!isTag(query) && free.length > 0 && !alike) return
    try {
      const got = !isTag(query) && alike ? free[0]! : await pieceFor(query, onBill)
      if (got === 'many') return
      if ('id' in got) onAdd(got)
      else onError(t(got.why, got.values))
      // The next scan starts clean; a name nobody found stays, to be put right.
      if ('id' in got || isTag(query)) setText('')
    } catch (e) { onError(shownError(e)) }
  }
  const piece = open ? all.find((p) => p.id === open) : undefined

  if (pieces.isLoading) return <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">…</p>
  if (pieces.isError && !pieces.data) return <p className="rounded-card bg-due-soft p-4 text-sm font-semibold text-due">{pieces.error.message}</p>
  if (all.length === 0) return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-white p-8 text-center shadow-sm">
      <img src={kindArt('necklace', 'gold')} alt="" className="h-28 w-28" />
      <p className="text-muted">{t('pieceShow.empty')}</p>
      <button type="button" onClick={onStock} className={`min-h-11 rounded-xl px-5 ${btn.solid}`}>+ {t('jwl.addPiece')}</button>
    </div>
  )

  const finder = (
        <form className="pt-find" role="search" onSubmit={(e) => { e.preventDefault(); void enter() }}>
          <FindIcon />
          <input id="jwl-tag" type="search" autoFocus={focus} autoComplete="off" value={text} placeholder={t('pieceShow.scan')} aria-label={t('pieceShow.scan')} title="F2"
            onChange={(e) => { setText(e.target.value); setShown(PAGE); onError('') }} />
        </form>
  )
  const px = (n?: number) => (n ? `${n}px` : undefined)
  const ownSizes = { '--cat-w': px(sizes.catW), '--cat-h': px(sizes.catH), '--pic-w': px(sizes.picW), '--pic-h': px(sizes.picH) } as CSSProperties
  return (
    <>
    <section ref={frame} aria-label={t('pieceShow.frame')} className="pt" data-own-width={sizes.picW ? '' : undefined} style={ownSizes}>
      <div className="pt-frame">
      {slot ? <>{createPortal(<div className="pt pt-over"><div className="pt-head">{finder}</div></div>, slot)}{error && <p role="alert" className="bg-due-soft px-4 py-2 font-semibold text-due">{error}</p>}{note && <div className="pt-note">{note}</div>}</> : (
      <PieceHead tools={tools} note={note} forCustomer={forCustomer} onCustomer={onCustomer} error={error}>
        {finder}
        {gstPick}
      </PieceHead>)}
      {sizing && <PieceSizer sizes={sizes} onChange={(s) => { setSizes(s); saveSizes(s) }} onClose={() => setSizing(false)} />}
      <div className="pt-body">
        <div ref={setLine} className="pt-rail" role="group" aria-label={t('jwl.category')}>
          <div className="pt-rail-title"><span>{t('jwl.category')}</span><button type="button" aria-expanded={sizing} title={t('pieceShow.sizeHint')} onClick={() => setSizing(!sizing)}>{t('pieceShow.size')}</button></div>
          <button type="button" className="pt-group" aria-pressed={!chosen && words.length === 0} onClick={() => pickGroup('')}><img src={kindArt('earring', 'gold')} alt="" /><span>{t('pieceShow.all')}</span></button>
          {rail.map(([key, g]) => (
            <button key={key} type="button" className="pt-group" aria-pressed={chosen === key && words.length === 0} onClick={() => pickGroup(key)}><img src={g.picture ?? g.art} alt="" className={g.picture ? 'pt-own' : undefined} /><span>{g.label}</span></button>
          ))}
        </div>
        <div className="pt-list">
          <div className="pt-grid">
            {stacks.slice(0, shown).map((stack) => {
              const billed = stack.filter((s) => onBill.includes(s.id))
              const next = stack.find((s) => !onBill.includes(s.id))
              const p = next ?? stack[0]!
              const amount = price(p)
              const on = billed.length > 0
              return (
                <div key={stack[0]!.id} className="pt-tile" data-on={on || undefined}>
                <button type="button" className="pt-open" onClick={() => setOpen((billed[0] ?? p).id)}>
                  <span className="pt-velvet">
                    <PiecePicture shopId={shopId} piece={p} size="thumb" category={categoryOfPiece(p, tree).picture} />
                    {on && <span className="pt-on">{t('pieceShow.onBill')}</span>}
                  </span>
                  <span className="pt-text">
                    <span className="pt-name">{p.name}</span>
                    <span className="text-sm text-muted">{p.metal === 'gold' ? t('pieceShow.gold', { karat: karat(p.metal, p.purity) }) : `${t('jwl.silver')} ${p.purity}`}, {grams(p.net)}{!forCustomer && ` · ${tagsShort(on ? billed : stack)}`}</span>
                    {(stack.length > 1 || on) && <span className="text-sm font-semibold">{t('pieceShow.inStock', { count: stack.length })}</span>}
                    {p.onApproval && !forCustomer && <span className="text-xs font-semibold text-warn-ink">{t('jwl2.onApproval')}</span>}
                    <b className="pt-price">{amount === null ? <span className="text-sm font-semibold text-warn-ink">{t('pieceShow.noRate')}</span> : formatRupees(amount)}</b>
                  </span>
                </button>
                {/* One tap puts it on the bill, out on approval or not. Only a piece with no rate opens first: it says what is wrong. */}
                {on ? (
                  <div className="pt-count" role="group" aria-label={p.name}>
                    <button type="button" aria-label={t('pieceShow.less1', { name: p.name })} onClick={() => { onError(''); onRemove(billed[billed.length - 1]!.id) }}>−</button>
                    <b aria-live="polite">{billed.length}</b>
                    <button type="button" aria-label={t('pieceShow.more1', { name: p.name })} aria-disabled={!next} onClick={() => (next ? onAdd(next) : notify.info(t('pieceShow.noMore', { name: p.name, count: billed.length })))}>+</button>
                  </div>
                ) : (
                  <button type="button" className="pt-add" aria-label={`${t('pieceShow.addShort')}: ${p.name}`} onClick={() => (rates && amount === null ? setOpen(p.id) : onAdd(p))}>+ {t('pieceShow.addShort')}</button>
                )}
                </div>
              )
            })}
          </div>
          {list.length === 0 && <p className="rounded-card bg-white p-6 text-center text-muted shadow-sm">{t('pieceShow.noneFound')}</p>}
          {stacks.length > shown && <button type="button" onClick={() => setShown(shown + PAGE)} className={`min-h-11 self-center rounded-xl px-5 ${btn.outline}`}>{t('pieceShow.more', { count: stacks.length - shown })}</button>}
          {gst && list.length > 0 && <p className="text-xs text-muted">{t('pieceShow.withGst')}</p>}
        </div>
      </div>
      {foot}
      </div>
    </section>
    {piece && <PieceSheet away={away} shopId={shopId} piece={piece} picture={categoryOfPiece(piece, tree).picture} gstWay={gstWay} forCustomer={forCustomer} on={onBill.includes(piece.id)} onClose={() => setOpen(null)}
        onAdd={() => { onAdd(piece); setOpen(null) }} onRemove={() => { onRemove(piece.id); setOpen(null) }} />}
    </>
  )
}

/** One piece close up: its picture and how today's price is made, as the server works it out for the bill. */
function PieceSheet({ away, shopId, piece, picture, gstWay, forCustomer, on, onClose, onAdd, onRemove }: {
  away: boolean; shopId: string; piece: JewelleryPiece; /** The platform's picture of its category. */ picture?: string; gstWay: GstWay; forCustomer: boolean; on: boolean; onClose: () => void; onAdd: () => void; onRemove: () => void
}) {
  const { t } = useTranslation()
  const quote = useQuery({
    queryKey: [shopId, 'jewellery', 'quote', 'piece', piece.id, gstWay], retry: false,
    queryFn: () => api<JewelleryQuote>('/v1/jewellery/quote', 'POST', { customerId: null, ...gstBody(gstWay), lines: [{ pieceId: piece.id }], oldMetal: [] }),
  })
  const line = quote.data?.lines[0]
  const row = (label: string, value: string, strong = false) => <p className={`flex justify-between gap-3 ${strong ? 'border-t border-line pt-2 text-xl font-bold' : ''}`}><span className={strong ? '' : 'text-muted'}>{label}</span><span className="tabular-nums">{value}</span></p>
  return (
    <Drawer title={piece.name} onClose={onClose}>
      <div className="pt-velvet pt-big shrink-0 rounded-card"><PiecePicture shopId={shopId} piece={piece} category={picture} /></div>
      {picture && !piece.photoAt && <p className="text-sm text-muted">{t('pieceShow.categoryPicture')}</p>}
      {!forCustomer && <PiecePhotoButtons shopId={shopId} piece={piece} />}
      <p className="text-sm text-muted">{[piece.metal === 'gold' ? karat(piece.metal, piece.purity) : `${t('jwl.silver')} ${piece.purity}`, `${t('jwl.gross')} ${grams(piece.gross)}`, piece.stone > 0 && `${t('jwl.stoneWt')} ${grams(piece.stone)}`, `${t('jwl.net')} ${grams(piece.net)}`,
        piece.huid && `HUID ${piece.huid}`, !forCustomer && `J-${piece.tagNo}`, !forCustomer && piece.tray].filter(Boolean).join(' · ')}</p>
      {piece.onApproval && !forCustomer && <p className="rounded-xl bg-warn-soft p-2 text-sm font-semibold text-warn-ink">{t('jwl2.onApproval')}</p>}
      {quote.isError && <p className="rounded-xl bg-due-soft p-3 text-sm font-semibold text-due">{quote.error.message}</p>}
      {quote.data?.problems.map((p) => <p key={p} className="rounded-xl bg-warn-soft p-2 text-sm font-semibold text-warn-ink">{p}</p>)}
      {line && quote.data && (
        <div className="flex flex-col gap-1.5 rounded-card bg-white p-4 shadow-sm">
          {!line.fixedPrice && row(`${t('jwl.colMetal')} · ${grams(line.net)} × ${formatRupees(line.ratePerGram)}`, formatRupees(line.metalValue))}
          {line.wastageValue > 0 && row(`${t('jwl.colWastage')} · ${line.wastagePercent}%`, formatRupees(line.wastageValue))}
          {line.makingAmount > 0 && row(t('jwl.colMaking'), formatRupees(line.makingAmount))}
          {!line.fixedPrice && line.stoneValue > 0 && row(t('jwl.colStones'), formatRupees(line.stoneValue))}
          {!line.fixedPrice && line.hallmarkCharge > 0 && row(t('jwl.otherCharges'), formatRupees(line.hallmarkCharge))}
          {quote.data.gstCharged && row(t(quote.data.gstIncluded ? 'jwl.gstInside' : away ? 'jwl.igst3' : 'jwl.gst3'), formatRupees(quote.data.gst))}
          {row(t('pieceShow.priceToday'), formatRupees(quote.data.total), true)}
        </div>
      )}
      <div className="sticky -bottom-6 -mx-4 mt-auto flex gap-2 border-t border-line bg-ground px-4 pt-3 pb-6">
        <button type="button" onClick={onClose} className={`min-h-12 rounded-xl px-5 ${btn.outline}`}>{t('pieceShow.back')}</button>
        {on ? <button type="button" onClick={onRemove} className={`min-h-12 flex-1 ${btn.dangerOutline}`}>{t('pieceShow.takeOff')}</button>
          : <button type="button" autoFocus onClick={onAdd} disabled={!line} className={`min-h-12 flex-1 rounded-xl ${btn.solid}`}>{line ? t('pieceShow.add', { amount: formatRupees(quote.data!.total) }) : '…'}</button>}
      </div>
    </Drawer>
  )
}
