import { DataTable } from '../components/DataTable'
import { shownLocale } from '../i18n'
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ItemPicker } from '../components/ItemPicker'
import { Button, control } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { useProducts } from '../lib/products'
import { formatDateTime, formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'

interface Godown {
  id: string; name: string; address: string | null; isActive: boolean; items: number; units: number; value: number
  technicianUserId: string | null; technicianName: string | null; lastCountedAt: string | null; lastShortItems: number
}
interface CountResult { id: string; countedAt: string; by: string | null; shortItems: number; shortValue: number; lines: { productId: string; name: string; expected: number; counted: number; difference: number }[] }
interface StaffRow { userId: string; name: string; isActive: boolean }

/** Counted today on this phone's calendar. */
const today = (iso: string | null) => !!iso && new Date(iso).toDateString() === new Date().toDateString()
interface PlaceStock { productId: string; name: string; category: string; unit: string; total: number; shelf: number; godowns: Record<string, number> }
interface Transfer { id: string; number: number; from: string; to: string; occurredAt: string; note: string | null; cancelled: boolean; by: string | null; lines: { productId: string; name: string; quantity: number; bags: number | null; batchNo?: string | null }[] }
interface Row { text: string; productId: string; qty: string; batchId?: string }
interface BatchPlace { batchId: string; batchNo: string; expiry: string; total: number; shelf: number; godowns: Record<string, number> }

const input = control
const SHOP = ''
const blank: Row = { text: '', productId: '', qty: '' }

/**
 * Godowns: where the shop's stock is kept. Each item's stock is split into the shop shelf and each godown, and a move
 * takes goods from one place to another without changing the shop's total.
 */
export function GodownsScreen({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const godowns = useQuery({ queryKey: [shopId, 'godowns'], queryFn: () => api<Godown[]>('/v1/godowns') }).data ?? []
  const stock = useQuery({ queryKey: [shopId, 'godowns', 'stock'], queryFn: () => api<PlaceStock[]>('/v1/godowns/stock') }).data ?? []
  const transfers = useQuery({ queryKey: [shopId, 'godowns', 'transfers'], queryFn: () => api<Transfer[]>('/v1/godowns/transfers') }).data ?? []
  const { products } = useProducts(shopId)
  const [name, setName] = useState('')
  const [from, setFrom] = useState(SHOP)
  const [to, setTo] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [note, setNote] = useState('')
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  // A new godown can be a technician's bag: who carries it.
  const staff = useQuery({ queryKey: [shopId, 'staff'], queryFn: () => api<StaffRow[]>('/v1/shop/staff'), enabled: isOwner, retry: false }).data ?? []
  const [carrier, setCarrier] = useState('')
  const [counting, setCounting] = useState<string | null>(null)
  const active = godowns.filter((g) => g.isActive)
  const place = (id: string) => (id === SHOP ? t('godown.shop') : godowns.find((g) => g.id === id)?.name ?? '')
  const thereOf = (productId: string) => {
    const s = stock.find((x) => x.productId === productId)
    return s ? (from === SHOP ? s.shelf : s.godowns[from] ?? 0) : 0
  }
  const valid = (rows ?? []).filter((r) => r.productId && Number(r.qty) > 0)

  async function run(action: () => Promise<unknown>) {
    setMessage('')
    try {
      await action()
      await queryClient.invalidateQueries({ queryKey: [shopId, 'godowns'] })
      return true
    } catch (e) {
      setMessage(shownError(e))
      return false
    }
  }

  const addGodown = () => run(async () => { await api('/v1/godowns', 'POST', { id: crypto.randomUUID(), name: name.trim(), technicianUserId: carrier || null }); setName(''); setCarrier('') })
  const move = () => run(async () => {
    await api('/v1/godowns/transfers', 'POST', { id: crypto.randomUUID(), fromGodownId: from || null, toGodownId: to || null, note: note.trim() || null, lines: valid.map((r) => ({ productId: r.productId, quantity: Number(r.qty), batchId: r.batchId || null })) })
    setRows(null)
    setNote('')
  })
  const startMove = (fromId: string, toId: string) => { setFrom(fromId); setTo(toId); setRows([blank]) }
  const shown = stock.filter((s) => (s.total !== 0 || Object.keys(s.godowns).length > 0) && s.name.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <div className="flex flex-col gap-3 p-4">
      <header>
        <h1 className="text-xl font-bold">{t('godown.title')}</h1>
        <p className="text-sm text-muted">{t('godown.hint')}</p>
      </header>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {active.map((g) => (
          <div key={g.id} className="flex flex-col gap-1 rounded-card bg-white p-3 shadow-sm">
            <p className="font-bold">{g.technicianUserId ? '🎒' : '🏬'} {g.name}</p>
            {g.technicianName && <p className="text-xs">{t('techBag.carriedBy', { name: g.technicianName })}</p>}
            <p className="text-xs text-muted">{t('godown.holds', { items: g.items })}{isOwner ? ` · ${formatRupees(g.value)}` : ''}</p>
            {/* A technician's bag is counted every day: shortages show here until the next count. */}
            {g.technicianUserId && (
              <p className={`text-xs font-semibold ${!today(g.lastCountedAt) ? 'text-warn-ink' : g.lastShortItems > 0 ? 'text-due' : 'text-brand-strong'}`}>
                {!today(g.lastCountedAt) ? `⚠ ${t('techBag.notCounted')}` : g.lastShortItems > 0 ? `⚠ ${t('techBag.short', { count: g.lastShortItems })}` : `✓ ${t('techBag.countedOk')}`}
              </p>
            )}
            <div className="mt-1 flex flex-wrap gap-2 text-xs font-semibold text-brand">
              <button onClick={() => startMove(SHOP, g.id)} className="min-h-9">{t('godown.sendHere')}</button>
              <button onClick={() => startMove(g.id, SHOP)} className="min-h-9">{t('godown.bringToShop')}</button>
              <button onClick={() => setCounting(counting === g.id ? null : g.id)} className="min-h-9">{t('techBag.count')}</button>
            </div>
          </div>
        ))}
        {isOwner && (
          <div className="flex flex-col gap-2 rounded-card border border-dashed border-line p-3">
            <input aria-label={t('godown.name')} placeholder={t('godown.name')} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={input} />
            <select aria-label={t('techBag.carrier')} value={carrier} onChange={(e) => setCarrier(e.target.value)} className={input}>
              <option value="">{t('techBag.storeRoom')}</option>
              {staff.filter((x) => x.isActive).map((x) => <option key={x.userId} value={x.userId}>{t('techBag.bagOf', { name: x.name })}</option>)}
            </select>
            <Button disabled={!name.trim()} onClick={() => void addGodown()}>+ {t('godown.add')}</Button>
          </div>
        )}
      </section>

      {counting && godowns.find((g) => g.id === counting) && (
        <BagCount shopId={shopId} godown={godowns.find((g) => g.id === counting)!} stock={stock} isOwner={isOwner}
          onDone={() => void queryClient.invalidateQueries({ queryKey: [shopId, 'godowns'] })} onClose={() => setCounting(null)} />
      )}

      {active.length > 0 && !rows && <Button onClick={() => startMove(SHOP, active[0].id)}>⇄ {t('godown.move')}</Button>}

      {rows && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
          <h2 className="font-bold">{t('godown.move')}</h2>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-muted">{t('godown.from')}
              <select value={from} onChange={(e) => setFrom(e.target.value)} className={input}>
                <option value={SHOP}>{t('godown.shop')}</option>
                {active.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted">{t('godown.to')}
              <select value={to} onChange={(e) => setTo(e.target.value)} className={input}>
                <option value={SHOP}>{t('godown.shop')}</option>
                {active.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
          </div>
          {rows.map((r, i) => {
            const set = (next: Partial<Row>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...next } : x)))
            const there = r.productId ? thereOf(r.productId) : null
            return (
              <div key={i} className="grid grid-cols-[1fr_5rem] gap-2">
                <ItemPicker products={products.filter((p) => !p.isService)} text={r.text} placeholder={t('supplier2.itemSearch')}
                  onText={(text) => set({ text, productId: products.find((p) => p.name.toLowerCase() === text.trim().toLowerCase())?.id ?? '' })}
                  onPick={(p) => set({ text: p.name, productId: p.id, batchId: '' })} />
                <input aria-label={t('suppliers.qty')} placeholder={t('suppliers.qty')} value={r.qty} onChange={(e) => set({ qty: e.target.value })} inputMode="decimal" className={input} />
                {r.productId && <BatchPick shopId={shopId} productId={r.productId} from={from} value={r.batchId ?? ''} onChange={(batchId) => set({ batchId })} />}
                {there !== null && <p className={`col-span-2 text-xs ${Number(r.qty) > there ? 'font-semibold text-due' : 'text-muted'}`}>{t('godown.there', { qty: there, place: place(from) })}</p>}
              </div>
            )
          })}
          <button onClick={() => setRows([...rows, blank])} className={`min-h-11 self-start ${btn.add}`}>+ {t('suppliers.addRow')}</button>
          <input aria-label={t('po.note')} placeholder={t('godown.note')} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={input} />
          <div className="grid grid-cols-2 gap-2">
            <Button disabled={valid.length === 0 || from === to} onClick={() => void move()}>{t('godown.save')}</Button>
            <button onClick={() => setRows(null)} className="min-h-12 rounded-2xl border border-line font-semibold">{t('cancel')}</button>
          </div>
        </section>
      )}
      {message && <p className="text-sm text-due">{message}</p>}

      {active.length > 0 && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
          <h2 className="font-bold">{t('godown.whereTitle')}</h2>
          <input aria-label={t('godown.search')} placeholder={t('godown.search')} value={search} onChange={(e) => setSearch(e.target.value)} className={input} />
          <DataTable label={t('godown.item')} rows={shown.slice(0, 300)} rowKey={(s) => s.productId}
            columns={[
              { key: 'item', header: t('godown.item'), sortValue: (s) => s.name, render: (s) => s.name },
              { key: 'shop', header: t('godown.shop'), align: 'right', sortValue: (s) => s.shelf, render: (s) => <span className={`tabular-nums ${s.shelf < 0 ? 'font-semibold text-due' : ''}`}>{s.shelf}</span> },
              ...active.map((g) => ({ key: g.id, header: g.name, align: 'right' as const, sortValue: (s: typeof shown[number]) => s.godowns[g.id] ?? 0, render: (s: typeof shown[number]) => <span className="tabular-nums">{s.godowns[g.id] ?? '–'}</span> })),
              { key: 'total', header: t('godown.total'), align: 'right', sortValue: (s) => s.total, render: (s) => <span className="font-semibold tabular-nums">{s.total}</span> },
            ]} />
          {shown.some((s) => s.shelf < 0) && <p className="text-xs text-due">{t('godown.shelfShort')}</p>}
        </section>
      )}

      {transfers.length > 0 && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
          <h2 className="font-bold">{t('godown.moves')}</h2>
          {transfers.map((m) => (
            <div key={m.id} className={`flex flex-col gap-0.5 rounded-xl border border-line p-3 text-sm ${m.cancelled ? 'text-muted line-through' : ''}`}>
              <p className="flex justify-between font-semibold">
                <span>#{m.number} · {m.from === 'Shop' ? t('godown.shop') : m.from} → {m.to === 'Shop' ? t('godown.shop') : m.to}</span>
                <span className="text-xs text-muted">{new Date(m.occurredAt).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })}{m.by ? ` · ${m.by}` : ''}</span>
              </p>
              <p className="text-xs">{m.lines.map((l) => `${l.name}${l.batchNo ? ` (${l.batchNo})` : ''} × ${l.quantity}`).join(', ')}{m.note ? ` · ${m.note}` : ''}</p>
              {isOwner && !m.cancelled && (
                <button onClick={() => void run(() => api(`/v1/godowns/transfers/${m.id}/cancel`, 'POST', {}))} className={`min-h-9 self-start text-xs ${btn.dangerOutline}`}>{t('godown.undo')}</button>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

/**
 * Count what is really in a godown or technician's bag: each item it should hold, with the number found. Anything left
 * blank counts as not there. Shortages (and their value, for the owner) are saved with who counted.
 */
function BagCount({ shopId, godown, stock, isOwner, onDone, onClose }: { shopId: string; godown: Godown; stock: PlaceStock[]; isOwner: boolean; onDone: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  const held = stock.filter((s) => (s.godowns[godown.id] ?? 0) !== 0)
  const [counts, setCounts] = useState<Record<string, string>>({})
  const [result, setResult] = useState<CountResult | null>(null)
  const [error, setError] = useState('')
  const history = useQuery({ queryKey: [shopId, 'godowns', 'counts', godown.id], queryFn: () => api<CountResult[]>(`/v1/godowns/${godown.id}/counts`) }).data ?? []

  async function save() {
    setError('')
    try {
      const lines = held.map((s) => ({ productId: s.productId, counted: Number(counts[s.productId] || 0) }))
      setResult(await api<CountResult>(`/v1/godowns/${godown.id}/counts`, 'POST', { id: crypto.randomUUID(), lines }))
      onDone()
    } catch (e) { setError(shownError(e)) }
  }

  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm" aria-label={t('techBag.countOf', { name: godown.name })}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">{t('techBag.countOf', { name: godown.name })}</h2>
        <button onClick={onClose} className="min-h-9 text-sm text-muted">✕</button>
      </div>
      {!result && (
        <>
          {held.length === 0 && <p className="text-sm text-muted">{t('techBag.empty')}</p>}
          {held.map((s) => (
            <label key={s.productId} className="grid grid-cols-[1fr_6rem] items-center gap-2 text-sm">
              <span>{s.name} <span className="text-xs text-muted">({t('techBag.shouldHave', { qty: s.godowns[godown.id] })})</span></span>
              <input inputMode="decimal" value={counts[s.productId] ?? ''} onChange={(e) => setCounts({ ...counts, [s.productId]: e.target.value })} placeholder="0"
                aria-label={t('techBag.found', { name: s.name })} className={input} />
            </label>
          ))}
          <Button onClick={() => void save()}>{t('techBag.saveCount')}</Button>
        </>
      )}
      {result && (
        <div className="flex flex-col gap-1 text-sm">
          <p className={`font-semibold ${result.shortItems > 0 ? 'text-due' : 'text-brand-strong'}`}>
            {result.shortItems > 0 ? `⚠ ${t('techBag.short', { count: result.shortItems })}${isOwner ? ` · ${formatRupees(result.shortValue)}` : ''}` : `✓ ${t('techBag.allThere')}`}
          </p>
          {result.lines.filter((l) => l.difference !== 0).map((l) => (
            <p key={l.productId} className={l.difference < 0 ? 'text-due' : 'text-muted'}>{l.name}: {t('techBag.diff', { expected: l.expected, counted: l.counted })}</p>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-due">{error}</p>}
      {history.length > 0 && (
        <details className="text-xs text-muted">
          <summary className="cursor-pointer">{t('techBag.history')}</summary>
          <ul className="mt-1 flex flex-col gap-0.5">
            {history.map((c) => <li key={c.id}>{formatDateTime(c.countedAt)} · {c.by ?? ''} · {c.shortItems > 0 ? t('techBag.short', { count: c.shortItems }) : t('techBag.allThere')}</li>)}
          </ul>
        </details>
      )}
    </section>
  )
}

/** For a medicine kept by batch: which batch moves, with how many of it are where the goods leave from. Nothing for other items. */
function BatchPick({ shopId, productId, from, value, onChange }: { shopId: string; productId: string; from: string; value: string; onChange: (batchId: string) => void }) {
  const { t } = useTranslation()
  const batches = useQuery({ queryKey: [shopId, 'godowns', 'batches', productId], queryFn: () => api<BatchPlace[]>(`/v1/godowns/batches?productId=${productId}`) }).data ?? []
  if (batches.length === 0) return null
  const here = (b: BatchPlace) => (from ? b.godowns[from] ?? 0 : b.shelf)
  return (
    <select aria-label={t('godownBatch.label')} value={value} onChange={(e) => onChange(e.target.value)} className="col-span-2 h-11 rounded-xl border border-line bg-white px-2 text-sm">
      <option value="">{t('godownBatch.choose')}</option>
      {batches.map((b) => (
        <option key={b.batchId} value={b.batchId} disabled={here(b) <= 0}>
          {t('godownBatch.option', { batch: b.batchNo, month: new Date(`${b.expiry}T00:00`).toLocaleDateString(shownLocale(), { month: 'short', year: 'numeric' }), qty: here(b) })}
        </option>
      ))}
    </select>
  )
}
