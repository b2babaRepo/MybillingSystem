import { controlSm } from '../components/ui'
import { BrandsCard } from '../components/BrandsCard'
import { useShopSettings } from '../lib/reports'
import { groupExample, templatesFor, templateSize, type GroupTemplate, type TemplateNode } from '../lib/groupTemplates'
import { btn } from '../lib/buttonStyles'
import { GroupIcon } from '../lib/groupIcon'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { confirmAsk } from '../lib/ask'
import { api } from '../lib/api'
import { groupHealth, gstOf, itemsBelow as below, treeOrder, useCategories, withInside, type CategoryRow } from '../lib/categories'
import { GST_RATES } from '../lib/gst'
import type { Unit } from '../lib/types'
import { shownError } from '../lib/notify'
import { useProducts } from '../lib/products'
import { afterSheetClosed, useBackToClose } from '../lib/backClose'

const UNITS: Unit[] = ['piece', 'kg', 'g', 'litre', 'ml', 'packet', 'dozen', 'box', 'bag', 'metre']
const input = controlSm

interface Draft { name: string; parentId: string; kind: string; isActive: boolean; gst: string; hsn: string; unit: string; cover: string; slow: string }
const draftOf = (c: CategoryRow): Draft => ({
  name: c.name, parentId: c.parentId ?? '', kind: c.kind ?? '', isActive: c.isActive, gst: c.defaultGstRate == null ? '' : String(c.defaultGstRate), hsn: c.defaultHsn ?? '',
  unit: c.defaultUnit ?? '', cover: c.targetCoverDays == null ? '' : String(c.targetCoverDays), slow: c.slowAfterDays == null ? '' : String(c.slowAfterDays),
})

/**
 * Manage categories: one list the whole app uses. Rename (every item follows), merge two names for one group, hide,
 * put a group under another, set the order of the chips, and set defaults that new items in it take.
 */
export function CategoriesScreen({ shopId }: { shopId: string }) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const categories = useCategories(shopId)
  const rows = categories.data ?? []
  const [open, setOpen] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [mergeInto, setMergeInto] = useState('')
  const [newName, setNewName] = useState('')
  const [message, setMessage] = useState('')
  const [note, setNote] = useState('')
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const [addIn, setAddIn] = useState<string | null>(null)
  const [addNames, setAddNames] = useState('')
  const [adding, setAdding] = useState<string | null>(null)
  // The shop's own trade's set is offered; other trades' sets stay behind a link, so a kirana isn't handed clothes groups.
  const shopType = useShopSettings(shopId).data?.type
  const sets = templatesFor(shopType)
  const [otherTrades, setOtherTrades] = useState(false)
  const { products } = useProducts(shopId)
  const [adder, setAdder] = useState(false) // the "+ group" sheet
  // Groups typed in by hand on this visit: empty because they are new, so the health card doesn't offer to hide them.
  const [madeNow, setMadeNow] = useState<Set<string>>(new Set())
  const made = async (name: string, parentId: string | null) => {
    const row = await api<CategoryRow>('/v1/categories', 'POST', { name, parentId })
    setMadeNow((m) => new Set(m).add(row.id))
  }
  const [newParent, setNewParent] = useState('') // where the "+ group" sheet adds: '' is the top level
  const [noGst, setNoGst] = useState(false) // list narrowed to groups that sell items but set no GST
  const [fixedNow, setFixedNow] = useState<Set<string>>(new Set()) // set from that list: kept in it so "put on items" stays at hand
  const [applied, setApplied] = useState<{ id: string; count: number } | null>(null)
  // Swipe a row left to show its edit / hide buttons; one row open at a time.
  const [swiped, setSwiped] = useState<string | null>(null)
  // A swipe hides or shows at once, so the change can be taken back for a few seconds.
  const [undo, setUndo] = useState<{ row: CategoryRow; at: number } | null>(null)
  // Phone Back and Esc close the open panel (edit first, then "+ group") instead of leaving the page.
  useBackToClose(adder, () => setAdder(false))
  useBackToClose(open !== null, () => setOpen(null))
  useEffect(() => {
    if (!adder && open === null) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (open !== null) setOpen(null); else setAdder(false) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [adder, open])
  useEffect(() => { if (!undo) return; const id = setTimeout(() => setUndo(null), 6000); return () => clearTimeout(id) }, [undo])
  const [drag, setDrag] = useState<{ id: string; x0: number; y0: number; dx: number; lock?: 'x' | 'y' } | null>(null)

  async function run(action: () => Promise<unknown>) {
    setMessage('')
    setNote('')
    try {
      await action()
      await queryClient.invalidateQueries({ queryKey: [shopId, 'categories'] })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      return true
    } catch (e) {
      setMessage(shownError(e))
      return false
    }
  }

  const body = (d: Draft) => ({
    name: d.name.trim(), parentId: d.parentId || null, kind: d.kind.trim() || null, isActive: d.isActive, defaultGstRate: d.gst === '' ? null : Number(d.gst), defaultHsn: d.hsn.trim() || null,
    defaultUnit: d.unit || null, targetCoverDays: d.cover === '' ? null : Number(d.cover), slowAfterDays: d.slow === '' ? null : Number(d.slow),
  })

  const tree = treeOrder(rows)
  // Hidden groups (and what sits inside one) stay out of the list unless the shop asks to see them.
  const [showOff, setShowOff] = useState(false)
  // Find a group by any part of its path ("full sl" finds Men's wear › Shirt › Formal › Full sleeve), ignoring folds.
  const [find, setFind] = useState('')
  const wanted = find.trim().toLowerCase()
  const matches = (path: string[], row: CategoryRow) => !wanted || [...path, row.name].join(' › ').toLowerCase().includes(wanted)
  const offBy = (row: CategoryRow) => { for (let at: CategoryRow | undefined = row, n = 0; at && n < 8; at = at.parentId ? rows.find((r) => r.id === at!.parentId) : undefined, n++) if (!at.isActive) return false; return true }
  const siblingsOf = (c: CategoryRow) => tree.map((x) => x.row).filter((r) => r.parentId === c.parentId)
  async function move(c: CategoryRow, by: -1 | 1) {
    const sibs = siblingsOf(c)
    const i = sibs.indexOf(c)
    const j = i + by
    if (j < 0 || j >= sibs.length) return
    const other = sibs[j]
    const ids = tree.map((x) => x.row.id).map((id) => (id === c.id ? other.id : id === other.id ? c.id : id))
    queryClient.setQueryData<CategoryRow[]>([shopId, 'categories'], ids.map((id) => rows.find((r) => r.id === id)!))
    await run(() => api('/v1/categories/order', 'POST', { ids }))
  }

  async function merge(c: CategoryRow) {
    const into = rows.find((r) => r.id === mergeInto)
    if (!into || !(await confirmAsk(t('cat.mergeConfirm', { from: c.name, into: into.name, count: c.items })))) return
    if (await run(() => api(`/v1/categories/${c.id}/merge`, 'POST', { intoId: into.id }))) setOpen(null)
  }

  async function addInside(parent: CategoryRow) {
    const names = [...new Set(addNames.split(/[,\n]/).map((n) => n.trim()).filter(Boolean))]
    if (names.length === 0) return
    let ok = true
    for (const name of names) ok = (await run(() => made(name, parent.id))) && ok
    if (ok) { setAddNames(''); setAddIn(null); setNote(t('cat.added', { count: names.length })) }
  }

  /** Adds a trade's ready-made groups; a group already there (same name, same parent) is used, not doubled. */
  async function applyTemplate(tpl: GroupTemplate) {
    if (!(await confirmAsk(t('cat.templateConfirm', { name: tpl.title, count: templateSize(tpl.tree) })))) return
    setAdding(tpl.key)
    setMessage('')
    let made = 0
    try {
      const add = async (nodes: TemplateNode[], parentId: string | null) => {
        for (const n of nodes) {
          const row = await api<CategoryRow>('/v1/categories', 'POST', { name: n.name, parentId, kind: n.kind ?? null })
          made++
          if (n.children?.length) await add(n.children, row.id)
        }
      }
      await add(tpl.tree, null)
      setNote(t('cat.added', { count: made }))
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setAdding(null)
      await queryClient.invalidateQueries({ queryKey: [shopId, 'categories'] })
    }
  }

  const hiddenBy = (path: CategoryRow[]) => path.some((p) => closed.has(p.id))
  const ancestors = (c: CategoryRow): CategoryRow[] => {
    const out: CategoryRow[] = []
    for (let at = rows.find((r) => r.id === c.parentId); at && out.length < 8; at = rows.find((r) => r.id === at!.parentId)) out.unshift(at)
    return out
  }
  const itemsBelow = (c: CategoryRow) => below(rows, c.id)
  // Health: what still needs the shopkeeper. Each line has its own one-tap fix.
  const health = groupHealth(rows, products)
  const { ungrouped: ungroupedCount, missingGst, total: totalItems, grouped } = health
  const empty = health.empty.filter((c) => !madeNow.has(c.id) && ![...withInside(rows, c.id)].some((id) => madeNow.has(id)))
  const depth = (c: CategoryRow) => ancestors(c).length
  const sheetRow = open ? rows.find((r) => r.id === open) : undefined
  const visible = tree.filter(({ row, path }) =>
    (noGst ? missingGst.some((m) => m.id === row.id) || fixedNow.has(row.id) : wanted ? matches(path, row) : !hiddenBy(ancestors(row))) && (showOff || offBy(row)))

  async function hideEmpty() {
    if (!(await confirmAsk(t('cat.hideEmptyAsk', { count: empty.length })))) return
    // Deepest first, so a parent is never hidden before what is inside it.
    for (const c of [...empty].sort((a, b) => depth(b) - depth(a))) if (!(await run(() => api(`/v1/categories/${c.id}`, 'PUT', body({ ...draftOf(c), isActive: false }))))) break
  }

  async function applyDefaults(c: CategoryRow) {
    try {
      const { changed } = await api<{ changed: number }>(`/v1/categories/${c.id}/apply-defaults`, 'POST', { apply: false })
      if (changed === 0) { setApplied({ id: c.id, count: 0 }); return }
      if (!(await confirmAsk(t('cat.applyAsk', { count: changed, name: c.name })))) return
      if (await run(() => api(`/v1/categories/${c.id}/apply-defaults`, 'POST', { apply: true }))) setApplied({ id: c.id, count: changed })
    } catch (e) { setMessage(shownError(e)) }
  }

  // Five ways to see the same groups (from the redesign mockups); each device keeps its own choice. Design 5 is the default.
  type Layout = 'phone' | 'outline' | 'columns' | 'tiles' | 'split'
  const [layout, setLayoutState] = useState<Layout>(() => { try { const v = localStorage.getItem('catLayout'); return v === 'outline' || v === 'columns' || v === 'tiles' || v === 'split' ? v : 'phone' } catch { return 'phone' } })
  const setLayout = (l: Layout) => { setLayoutState(l); try { localStorage.setItem('catLayout', l) } catch { /* storage off */ } }
  const [colPath, setColPath] = useState<string[]>([]) // columns: the group picked in each column
  const [tileAt, setTileAt] = useState<string | null>(null) // tiles: the group being looked inside
  const [pick, setPick] = useState<string | null>(null) // two-panel: the group shown on the right
  const ordered = tree.map((x) => x.row)
  const kids = (pid: string | null) => ordered.filter((r) => (r.parentId ?? null) === pid && (showOff || offBy(r)))
  const edit = (c: CategoryRow) => { setOpen(c.id); setDraft(draftOf(c)); setMergeInto(''); setAddIn(null); setApplied(null) }
  const addInto = (pid: string | null) => { setNewParent(pid ?? ''); setNewName(''); setAdder(true) }
  const toggleHidden = (c: CategoryRow) => void run(() => api(`/v1/categories/${c.id}`, 'PUT', body({ ...draftOf(c), isActive: !c.isActive }))).then((ok) => ok && setUndo({ row: c, at: Date.now() }))
  const seeItems = (c: CategoryRow) => { try { sessionStorage.setItem('items.open', `group:${c.id}`) } catch { /* storage off */ } location.hash = '#/items' }
  const countLine = (c: CategoryRow) => {
    const inside = itemsBelow(c) - c.items
    const groups = kids(c.id).length
    return [t('cat.items', { count: c.items }), inside > 0 && t('cat.itemsInside', { count: inside }), groups > 0 && t('cat.groupsInside', { count: groups }), !c.isActive && t('cat.hidden')].filter(Boolean).join(' · ')
  }
  const gstLine = (c: CategoryRow) => c.defaultGstRate != null ? `GST ${c.defaultGstRate}%` : (() => { const up = gstOf(rows, c); return up != null ? t('cat.gstFromAbove', { rate: up }) : '' })()
  const kindBadge = (c: CategoryRow) => c.kind && <span className="ml-2 rounded-md bg-[#ede9fe] px-1.5 py-0.5 text-[11px] font-semibold text-[#5b21b6]">{c.kind}</span>
  const tint = ['bg-[#fde7d3]', 'bg-[#e3f1df]', 'bg-[#e6ecfb]', 'bg-[#f6e5e0]', 'bg-[#fbe2e2]', 'bg-[#e2f3f6]', 'bg-[#fdf1d8]']
  const smallBtn = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-white px-3 text-sm font-semibold text-brand'

  const sheet = 'fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col gap-3 overflow-y-auto rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(0,0,0,0.15)] lg:inset-x-[25%]'
  const shade = 'fixed inset-0 z-40 bg-black/35'
  const grab = <span aria-hidden className="mx-auto mb-1 h-1.5 w-11 rounded-full bg-line" />

  // 1 · Outline tree: one line per group, its buttons always in view (no hover on a phone).
  const outlineView = (
    <ul className="flex flex-col rounded-card border border-line bg-white p-2">
      {visible.map(({ row: c, path, children }) => (
        <li key={c.id} style={{ marginLeft: `${Math.min(path.length, 5) * 1.25}rem` }} className={`flex flex-wrap items-center gap-2 rounded-xl px-2 py-1.5 ${path.length ? 'border-l-2 border-dashed border-line' : ''} ${c.isActive ? '' : 'opacity-60'}`}>
          {children > 0
            ? <button aria-label={t(closed.has(c.id) ? 'cat.expand' : 'cat.collapse', { name: c.name })} aria-expanded={!closed.has(c.id)} onClick={() => setClosed((s) => { const n = new Set(s); if (n.has(c.id)) n.delete(c.id); else n.add(c.id); return n })} className="h-11 w-8 text-muted"><span className={`inline-block transition-transform ${closed.has(c.id) ? '-rotate-90' : ''}`}>▾</span></button>
            : <span className="w-8" />}
          <span className="min-w-[10rem] flex-1"><b className="block truncate">{c.name}{kindBadge(c)}</b><span className="text-xs text-muted">{countLine(c)}{gstLine(c) && ` · ${gstLine(c)}`}</span></span>
          <span className="ml-10 flex gap-1 sm:ml-0">
            {path.length < 5 && <button onClick={() => addInto(c.id)} className={smallBtn}>{t('cat.addUnder')}</button>}
            <button onClick={() => edit(c)} className={smallBtn}>{t('cat.edit')}</button>
            <button onClick={() => toggleHidden(c)} aria-label={c.isActive ? t('cat.hideShort') : t('cat.unhide')} className={smallBtn}>{c.isActive ? '🙈' : '👁'}</button>
          </span>
        </li>
      ))}
    </ul>
  )

  // 2 · Columns: each level its own column, like folders on a computer.
  const columnsView = (() => {
    const cols: { parent: string | null; list: CategoryRow[]; picked?: string }[] = [{ parent: null, list: kids(null), picked: colPath[0] }]
    colPath.forEach((id, i) => { const list = kids(id); if (i < 5 && (list.length > 0 || i === colPath.length - 1)) cols.push({ parent: id, list, picked: colPath[i + 1] }) })
    const sel = rows.find((r) => r.id === colPath[colPath.length - 1])
    return (
      <div className="flex flex-col gap-2">
        <div className="flex overflow-x-auto rounded-card border border-line bg-white">
          {cols.map((col, i) => (
            <div key={i} className="flex min-w-[12.5rem] flex-1 flex-col border-r border-line last:border-r-0">
              <p className="border-b border-line px-3 py-2 text-xs font-semibold text-muted">{i === 0 ? t('cat.allGroups') : rows.find((r) => r.id === col.parent)?.name}</p>
              {col.list.map((c) => (
                <button key={c.id} onClick={() => setColPath([...colPath.slice(0, i), c.id])} aria-pressed={col.picked === c.id}
                  className={`flex min-h-11 items-center justify-between gap-2 border-b border-[#f1f4f3] px-3 text-left text-sm ${col.picked === c.id ? 'bg-brand font-bold text-white' : ''} ${c.isActive ? '' : 'opacity-60'}`}>
                  <span className="truncate">{c.name}</span><span className={col.picked === c.id ? 'text-white/80' : 'text-muted'}>{itemsBelow(c)}{kids(c.id).length > 0 && ' ›'}</span>
                </button>
              ))}
              {i < 5 && <button onClick={() => addInto(col.parent)} className="min-h-11 px-3 text-left text-sm font-bold text-brand">+ {t('cat.addHere')}</button>}
            </div>
          ))}
        </div>
        {sel && (
          <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-white p-3">
            <div className="min-w-0 flex-1"><b>{sel.name}</b>{kindBadge(sel)}<p className="truncate text-xs text-muted">{[...ancestors(sel).map((a) => a.name), sel.name].join(' › ')} · {countLine(sel)}{gstLine(sel) && ` · ${gstLine(sel)}`}</p></div>
            <button onClick={() => edit(sel)} className={smallBtn}>{t('cat.edit')}</button>
            {itemsBelow(sel) > 0 && <button onClick={() => seeItems(sel)} className={smallBtn}>{t('cat.seeItems', { count: itemsBelow(sel) })}</button>}
          </div>
        )}
      </div>
    )
  })()

  // 3 · Tiles with a path on top, like the bill menu: tap a tile to go inside.
  const tilesView = (() => {
    const at = tileAt ? rows.find((r) => r.id === tileAt) : undefined
    const trail = at ? [...ancestors(at), at] : []
    const list = kids(at?.id ?? null)
    return (
      <div className="flex flex-col gap-3">
        <nav aria-label={t('cat.allGroups')} className="flex flex-wrap items-center gap-1 text-sm">
          <button onClick={() => setTileAt(null)} className="min-h-11 rounded-lg px-2 font-semibold text-brand">🏠 {t('cat.allGroups')}</button>
          {trail.map((g, i) => <span key={g.id} className="flex items-center gap-1">›{i === trail.length - 1 ? <b className="px-2">{g.name}</b> : <button onClick={() => setTileAt(g.id)} className="min-h-11 rounded-lg px-2 font-semibold text-brand">{g.name}</button>}</span>)}
          {at && <span className="ml-auto flex gap-1"><button onClick={() => edit(at)} className={smallBtn}>{t('cat.edit')}</button></span>}
        </nav>
        {at && <p className="text-sm text-muted">{t('cat.directItems', { count: at.items })}{gstLine(at) && ` · ${gstLine(at)}`}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((c, i) => (
            <div key={c.id} className={`relative flex flex-col rounded-card border border-line bg-white ${c.isActive ? '' : 'opacity-60'}`}>
              <button onClick={() => (kids(c.id).length > 0 ? setTileAt(c.id) : edit(c))} className="flex flex-col gap-1 p-3 text-left">
                <span aria-hidden className={`flex h-16 items-center justify-center rounded-xl text-2xl font-bold text-[#3b4a47] ${tint[i % tint.length]}`}><GroupIcon name={c.name} /></span>
                <b className="truncate">{c.name}</b>
                <span className="text-xs text-muted">{t('cat.items', { count: itemsBelow(c) })}{kids(c.id).length > 0 && ` · ${t('cat.groupsInside', { count: kids(c.id).length })}`}</span>
              </button>
              <button onClick={() => edit(c)} aria-label={t('cat.edit') + ' ' + c.name} className="absolute right-1 top-1 h-11 w-11 rounded-xl text-muted">⋯</button>
            </div>
          ))}
          {ancestors(at ?? ({ parentId: null } as CategoryRow)).length + (at ? 1 : 0) < 6 && (
            <button onClick={() => addInto(at?.id ?? null)} className="flex min-h-36 items-center justify-center rounded-card border-2 border-dashed border-line p-3 text-center font-bold text-brand">+ {at ? t('cat.newInside', { name: at.name }) : t('cat.addGroup')}</button>
          )}
        </div>
      </div>
    )
  })()

  // 4 · Two panels: the tree on the left, the picked group's numbers and items on the right.
  const splitView = (() => {
    const g = rows.find((r) => r.id === pick) ?? visible[0]?.row
    const inside = g ? withInside(rows, g.id) : new Set<string>()
    const its = g ? products.filter((p) => p.categoryId && inside.has(p.categoryId)) : []
    const value = its.reduce((n, p) => n + (p.costPrice != null && p.stock > 0 ? p.costPrice * p.stock : 0), 0)
    const low = its.filter((p) => p.reorderLevel != null && p.stock <= p.reorderLevel)
    const money = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
    const kpi = 'flex flex-col rounded-card border border-line bg-white p-3'
    return (
      <div className="grid gap-3 lg:grid-cols-[18rem_1fr]">
        <aside className="flex max-h-72 flex-col overflow-y-auto rounded-card border border-line bg-white p-2 lg:max-h-[70vh]">
          {visible.map(({ row: c, path }) => (
            <button key={c.id} onClick={() => setPick(c.id)} aria-pressed={g?.id === c.id} style={{ paddingLeft: `${0.75 + Math.min(path.length, 5)}rem` }}
              className={`flex min-h-11 items-center justify-between gap-2 rounded-lg pr-3 text-left text-sm ${g?.id === c.id ? 'bg-brand-soft font-bold text-brand' : ''} ${c.isActive ? '' : 'opacity-60'}`}>
              <span className="truncate">{path.length > 0 && '└ '}{c.name}</span><span className="text-xs text-muted">{itemsBelow(c)}</span>
            </button>
          ))}
        </aside>
        {g ? (
          <section className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">{ancestors(g).length > 0 && <p className="truncate text-xs text-muted">{ancestors(g).map((a) => a.name).join(' › ')} ›</p>}<h2 className="text-xl font-bold">{g.name}{kindBadge(g)}</h2></div>
              <button onClick={() => edit(g)} className={smallBtn}>✏️ {t('cat.edit')}</button>
              {its.length > 0 && <button onClick={() => seeItems(g)} className={smallBtn}>{t('cat.seeItems', { count: its.length })}</button>}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className={kpi}><span className="text-xs text-muted">{t('cat.kpiItems')}</span><b className="text-xl">{its.length}</b><span className="text-xs text-muted">{t('cat.kpiOwnInside', { own: g.items, inside: its.length - g.items })}</span></div>
              <div className={kpi}><span className="text-xs text-muted">{t('cat.kpiStock')}</span>{its.some((p) => p.costPrice != null) ? <><b className="text-xl">{money(value)}</b><span className="text-xs text-muted">{t('cat.atCost')}</span></> : <><b className="text-xl">—</b><span className="text-xs text-muted">{t('cat.noCost')}</span></>}</div>
              <div className={kpi}><span className="text-xs text-muted">{t('cat.kpiLow')}</span><b className={`text-xl ${low.length ? 'text-due' : ''}`}>{low.length}</b><span className="truncate text-xs text-muted">{low.slice(0, 2).map((p) => p.name).join(', ')}</span></div>
              <div className={kpi}><span className="text-xs text-muted">GST</span><b className="text-xl">{gstLine(g) || '—'}</b><span className="text-xs text-muted">{g.defaultHsn ? `HSN ${g.defaultHsn}` : ''}</span></div>
            </div>
            {(g.defaultGstRate != null || !!g.defaultHsn) && its.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-white p-3 text-sm">
                <span className="flex-1">{t('cat.defaults')}</span>
                {applied?.id === g.id ? <span role="status" className="font-semibold text-brand">✓ {applied.count === 0 ? t('cat.applyNone') : t('cat.applyDone', { count: applied.count })}</span>
                  : <button onClick={() => void applyDefaults(g)} className={smallBtn}>{t('cat.applyShort')}</button>}
              </div>
            )}
            {its.length > 0 && (
              <div className="overflow-x-auto rounded-card border border-line bg-white">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-muted">{[t('cat.thItem'), t('cat.thGroup'), t('cat.thStock'), t('cat.thPrice')].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
                  <tbody>
                    {its.slice(0, 12).map((p) => (
                      <tr key={p.id} className="border-t border-line">
                        <td className="px-3 py-2">{p.name}</td>
                        <td className="px-3 py-2 text-muted">{rows.find((r) => r.id === p.categoryId)?.name}</td>
                        <td className={`px-3 py-2 tabular-nums ${p.reorderLevel != null && p.stock <= p.reorderLevel ? 'font-bold text-due' : ''}`}>{p.stock}</td>
                        <td className="px-3 py-2 tabular-nums">₹{p.sellingPrice}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {its.length > 12 && <button onClick={() => seeItems(g)} className="min-h-11 w-full border-t border-line text-sm font-semibold text-brand">{t('cat.moreItems', { count: its.length - 12 })}</button>}
              </div>
            )}
          </section>
        ) : <p className="text-muted">{t('cat.pickLeft')}</p>}
      </div>
    )
  })()

  const layouts: { key: Layout; label: string }[] = [
    // Numbered as in the mockup page: 1 tree, 2 columns, 3 tiles, 4 two panels, 5 phone-first.
    { key: 'outline', label: t('cat.layoutOutline') }, { key: 'columns', label: t('cat.layoutColumns') }, { key: 'tiles', label: t('cat.layoutTiles') },
    { key: 'split', label: t('cat.layoutSplit') }, { key: 'phone', label: t('cat.layoutPhone') },
  ]

  return (
    <div className="flex flex-col gap-3 p-4 pb-28">
      <header className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">{t('cat.title')}</h1>
          <p className="text-sm text-muted">{t('cat.summary', { groups: rows.filter((r) => r.isActive).length, items: totalItems })}</p>
        </div>
      </header>
      {rows.length > 0 && (
        <div role="group" aria-label={t('cat.layout')} className="-mx-4 flex gap-2 overflow-x-auto px-4">
          {layouts.map((l, i) => (
            <button key={l.key} onClick={() => setLayout(l.key)} aria-pressed={layout === l.key}
              className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold ${layout === l.key ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink'}`}>{i + 1} · {l.label}</button>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <section aria-label={t('cat.health')} className="grid grid-cols-2 gap-2.5">
          {/* Bento: one tall tile for how much is grouped, two small ones for the jobs left. */}
          {(() => {
            const pct = totalItems ? Math.round((grouped / totalItems) * 100) : 100
            const tile = 'flex flex-col gap-1 rounded-[22px] bg-white p-3.5 shadow-[0_4px_10px_rgba(16,32,29,0.06)]'
            const go = 'mt-auto inline-flex min-h-11 items-center self-start rounded-full px-3 text-xs font-bold'
            return <>
              <div className={`${tile} row-span-2 justify-between`}>
                <span className="text-xs text-muted">{t('cat.bentoGrouped')}</span>
                <div role="progressbar" aria-valuemin={0} aria-valuemax={totalItems} aria-valuenow={grouped} aria-label={t('cat.groupedShare', { done: grouped, all: totalItems })}
                  className="my-1 flex h-20 w-20 items-center justify-center rounded-full" style={{ background: `conic-gradient(var(--color-brand) ${pct}%, var(--color-ground) 0)` }}>
                  <span className="flex h-15 w-15 items-center justify-center rounded-full bg-white text-sm font-extrabold">{pct}%</span>
                </div>
                <span className="text-xs text-muted">{t('cat.groupedShare', { done: grouped, all: totalItems })}</span>
                {ungroupedCount > 0
                  ? <button className={`${go} bg-warn-soft text-warn`} onClick={() => { try { sessionStorage.setItem('items.open', 'nogroup') } catch { /* storage off */ } location.hash = '#/items' }}>{t('cat.ungrouped', { count: ungroupedCount })} ›</button>
                  : <span className="text-xs font-semibold text-jama">✓ {t('cat.allGrouped')}</span>}
              </div>
              <div className={tile}>
                <span className="text-xs text-muted">{t('cat.bentoNoGst')}</span>
                <b className={`text-3xl leading-none ${missingGst.length ? '' : 'text-jama'}`}>{missingGst.length}</b>
                {missingGst.length > 0
                  ? <button className={`${go} bg-warn-soft text-warn`} aria-pressed={noGst} onClick={() => { setNoGst(!noGst); setFind(''); setFixedNow(new Set()) }}>{noGst ? t('cat.showAll') : t('cat.showThem')} ›</button>
                  : <span className="text-xs text-jama">✓ {t('cat.gstSet')}</span>}
              </div>
              <div className={tile}>
                <span className="text-xs text-muted">{t('cat.bentoEmpty')}</span>
                <b className={`text-3xl leading-none ${empty.length ? '' : 'text-jama'}`}>{empty.length}</b>
                {empty.length > 0
                  ? <button className={`${go} bg-ground text-ink`} onClick={() => void hideEmpty()}>{t('cat.hideThem')} ›</button>
                  : <span className="text-xs text-jama">✓ {t('cat.noEmpty')}</span>}
              </div>
            </>
          })()}
        </section>
      )}

      {message && <p className="text-sm text-due">{message}</p>}
      {note && <p role="status" className="text-sm font-semibold text-brand">✓ {note}</p>}
      {categories.data && rows.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line p-6 text-center">
          <p className="text-muted">{t('cat.none')}</p>
          <button onClick={() => setAdder(true)} className={`h-11 rounded-xl px-4 ${btn.solid}`}>+ {t('cat.addGroup')}</button>
        </div>
      )}

      {rows.length > 8 && !noGst && (
        <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={t('cat.find')} aria-label={t('cat.find')} className="h-12 rounded-xl border border-line bg-white px-3" />
      )}
      {noGst && <p className="text-sm text-muted">{t('cat.noGstHint')}</p>}
      {wanted && visible.length === 0 && <p className="text-sm text-muted">{t('cat.findNone', { text: find.trim() })}</p>}

      {layout !== 'phone' && !wanted && !noGst ? (layout === 'outline' ? outlineView : layout === 'columns' ? columnsView : layout === 'tiles' ? tilesView : splitView) : <>
      <ul className="flex flex-col gap-2">
        {visible.map(({ row: c, path, children }) => {
          const below = itemsBelow(c) - c.items
          const flat = wanted || noGst
          return (
            <li key={c.id} style={{ marginLeft: flat ? 0 : `${Math.min(path.length, 5) * 1}rem` }} className={`relative overflow-hidden rounded-[22px] bg-[#64716e] shadow-[0_4px_10px_rgba(16,32,29,0.06)] ${c.isActive ? '' : 'opacity-60'}`}>
              <div className="absolute inset-y-0 right-0 flex" aria-hidden={swiped !== c.id}>
                <button tabIndex={swiped === c.id ? 0 : -1} onClick={() => { setSwiped(null); setOpen(c.id); setDraft(draftOf(c)); setMergeInto(''); setAddIn(null); setApplied(null) }} className="flex w-16 flex-col items-center justify-center gap-0.5 bg-brand text-xs font-bold text-white">✏️<span>{t('cat.edit')}</span></button>
                <button tabIndex={swiped === c.id ? 0 : -1} onClick={() => { setSwiped(null); void run(() => api(`/v1/categories/${c.id}`, 'PUT', body({ ...draftOf(c), isActive: !c.isActive }))).then((ok) => ok && setUndo({ row: c, at: Date.now() })) }} className="flex w-16 flex-col items-center justify-center gap-0.5 text-xs font-bold text-white">{c.isActive ? '🙈' : '👁'}<span>{c.isActive ? t('cat.hideShort') : t('cat.unhide')}</span></button>
              </div>
              <div
                onPointerDown={(e) => { if (e.pointerType !== 'mouse') setDrag({ id: c.id, x0: e.clientX, y0: e.clientY, dx: swiped === c.id ? -128 : 0 }) }}
                onPointerMove={(e) => {
                  if (!drag || drag.id !== c.id) return
                  const mx = e.clientX - drag.x0, my = e.clientY - drag.y0
                  const lock = drag.lock ?? (Math.abs(mx) > 8 ? 'x' : Math.abs(my) > 8 ? 'y' : undefined)
                  if (lock === 'y') { setDrag(null); return }
                  if (lock === 'x') setDrag({ ...drag, lock, dx: Math.max(-128, Math.min(0, (swiped === c.id ? -128 : 0) + mx)) })
                }}
                onPointerUp={() => { if (drag?.id === c.id && drag.lock === 'x') setSwiped(drag.dx < -50 ? c.id : null); setDrag(null) }}
                onPointerCancel={() => setDrag(null)}
                onClickCapture={(e) => { if (swiped === c.id || (drag?.lock === 'x')) { e.stopPropagation(); e.preventDefault(); setSwiped(null) } }}
                style={{ transform: `translateX(${drag?.id === c.id && drag.lock === 'x' ? drag.dx : swiped === c.id ? -128 : 0}px)`, touchAction: 'pan-y' }}
                className={`relative flex items-center bg-white ${drag?.id === c.id ? '' : 'transition-transform duration-200'}`}>
              <button onClick={() => { setOpen(c.id); setDraft(draftOf(c)); setMergeInto(''); setAddIn(null); setApplied(null) }} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 p-3 text-left">
                <span aria-hidden className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-[#3b4a47] ${path.length === 0 ? tint[rows.indexOf(c) % tint.length] : 'bg-ground text-muted'}`}><GroupIcon name={c.name} /></span>
                <span className="flex min-w-0 flex-col">
                  {flat && path.length > 0 && <span className="truncate text-xs text-muted">{path.join(' › ')} ›</span>}
                  <b className="truncate">{c.name}{c.kind && <span className="ml-2 rounded-md bg-[#ede9fe] px-1.5 py-0.5 text-[11px] font-semibold text-[#5b21b6]">{c.kind}</span>}</b>
                  <span className="text-xs text-muted">
                    {t('cat.items', { count: c.items })}{below > 0 && ` · ${t('cat.itemsInside', { count: below })}`}{!c.isActive && ` · ${t('cat.hidden')}`}
                    {c.defaultGstRate != null ? ` · GST ${c.defaultGstRate}%` : (() => { const up = gstOf(rows, c); return up != null && ` · ${t('cat.gstFromAbove', { rate: up })}` })()}
                  </span>
                </span>
              </button>
              {noGst && (
                <span className="flex shrink-0 flex-col items-end gap-1 py-2 pr-1">
                  <select aria-label={t('cat.gstFor', { name: c.name })} value={c.defaultGstRate == null ? '' : String(c.defaultGstRate)}
                    onChange={(e) => { const gst = e.target.value; void run(() => api(`/v1/categories/${c.id}`, 'PUT', body({ ...draftOf(c), gst }))).then((ok) => ok && setFixedNow((f) => new Set(f).add(c.id))) }}
                    className="h-11 rounded-xl border border-line bg-white px-2 text-sm font-semibold">
                    <option value="">GST —</option>
                    {GST_RATES.map((r) => <option key={r} value={r}>GST {r}%</option>)}
                  </select>
                  {c.defaultGstRate != null && (applied?.id === c.id
                    ? <span role="status" className="text-xs font-semibold text-brand">✓ {applied.count === 0 ? t('cat.applyNone') : t('cat.applyDone', { count: applied.count })}</span>
                    : <button onClick={() => void applyDefaults(c)} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-brand underline">{t('cat.applyShort')}</button>)}
                </span>
              )}
              {children > 0 && !flat
                ? <button aria-label={t(closed.has(c.id) ? 'cat.expand' : 'cat.collapse', { name: c.name })} aria-expanded={!closed.has(c.id)} onClick={() => setClosed((s) => { const n = new Set(s); if (n.has(c.id)) n.delete(c.id); else n.add(c.id); return n })}
                    className="flex h-16 w-12 shrink-0 items-center justify-center text-muted"><span className={`transition-transform ${closed.has(c.id) ? '-rotate-90' : ''}`}>▾</span></button>
                : <span aria-hidden className="w-12 text-center text-muted">›</span>}
              </div>
            </li>
          )
        })}
      </ul>
      {visible.length > 0 && <p className="text-xs text-muted lg:hidden">{t('cat.swipeHint')}</p>}
      </>}

      {(() => {
        const off = rows.filter((r) => !r.isActive).length
        return off > 0 && (
          <label className="flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-muted">
            <input type="checkbox" checked={showOff} onChange={(e) => setShowOff(e.target.checked)} className="h-5 w-5" />{t('cat.showHidden', { count: off })}
          </label>
        )
      })()}

      <BrandsCard shopId={shopId} />

      {undo && (
        <div role="status" className="fixed inset-x-4 bottom-40 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-[#10201d] px-4 py-2 text-sm text-white shadow-lg lg:bottom-28">
          <span className="min-w-0 flex-1 truncate">{t(undo.row.isActive ? 'cat.hiddenNow' : 'cat.shownNow', { name: undo.row.name })}</span>
          <button onClick={() => { const r = undo.row; setUndo(null); void run(() => api(`/v1/categories/${r.id}`, 'PUT', body(draftOf(r)))) }}
            className="min-h-11 shrink-0 rounded-lg px-3 font-bold text-[#5eead4]">{t('cat.undo')}</button>
        </div>
      )}

      <button onClick={() => addInto(null)} className={`fixed bottom-24 right-5 z-30 h-14 rounded-2xl px-5 text-base font-extrabold shadow-[0_6px_18px_rgba(15,118,110,0.4)] lg:bottom-8 ${btn.solid}`}>+ {t('cat.addGroup')}</button>

      {adder && <>
        <div className={shade} onClick={() => setAdder(false)} />
        <div role="dialog" aria-modal="true" aria-label={t('cat.addGroup')} className={sheet}>
          {grab}
          <b className="text-lg">{t('cat.addGroup')}</b>
          <form onSubmit={(e) => {
            e.preventDefault()
            // Inside a group, several names split by commas ("Full sleeve, Half sleeve"), as "add inside" does. At the top
            // level the name is kept whole: top groups are often named with commas ("आटा, चावल, दाल").
            const names = newParent ? [...new Set(newName.split(/[,\n]/).map((n) => n.trim()).filter(Boolean))] : [newName.trim()].filter(Boolean)
            if (names.length === 0) return
            void (async () => {
              let ok = true
              for (const name of names) ok = (await run(() => made(name, newParent || null))) && ok
              if (ok) { setNewName(''); setAdder(false); setNote(t('cat.added', { count: names.length })) }
            })()
          }} className="flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-xs text-muted">{t('cat.whereNew')}
              <select value={newParent} onChange={(e) => setNewParent(e.target.value)} className={input}>
                <option value="">{t('cat.topLevel')}</option>
                {tree.filter((x) => x.row.isActive && x.path.length < 5).map((x) => <option key={x.row.id} value={x.row.id}>{[...x.path, x.row.name].join(' › ')}</option>)}
              </select>
            </label>
            <div className="flex gap-2">
              <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={200} placeholder={newParent ? t('cat.addUnderPlaceholder') : t('cat.newPlaceholder', { name: groupExample(shopType, i18n.language) })} aria-label={t('cat.new')} className={`${input} flex-1`} />
              <button className={`h-11 px-4 rounded-xl ${btn.solid}`}>{t('cat.add')}</button>
            </div>
          </form>
          {!newParent && <>
          <p className="text-xs font-semibold text-muted">{t('cat.templates')}</p>
          <div className="flex flex-wrap gap-2">
            {[...sets.mine, ...(otherTrades || sets.mine.length === 0 ? sets.others : [])].map((tpl) => (
              <button key={tpl.key} disabled={adding !== null} onClick={() => void applyTemplate(tpl).then(() => setAdder(false))} className={`h-11 rounded-xl px-3 text-sm ${btn.outline} disabled:opacity-50`}>
                {tpl.icon} {tpl.title}{adding === tpl.key && ' …'}
              </button>
            ))}
            {sets.mine.length > 0 && !otherTrades && <button onClick={() => setOtherTrades(true)} className="h-11 px-2 text-sm font-semibold text-brand underline">{t('cat.otherTrades')}</button>}
          </div>
          </>}
          <p className="text-xs text-muted">{t('cat.treeHint')}</p>
          <button onClick={() => setAdder(false)} className={`h-11 rounded-xl ${btn.outline}`}>{t('cat.close')}</button>
        </div>
      </>}

      {sheetRow && draft && (() => {
        const c = sheetRow
        const path = ancestors(c)
        const sibs = siblingsOf(c)
        const i = sibs.indexOf(c)
        const close = () => setOpen(null)
        return <>
          <div className={shade} onClick={close} />
          <div role="dialog" aria-modal="true" aria-label={c.name} className={`${sheet} text-sm`}>
            {grab}
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                {path.length > 0 && <p className="truncate text-xs text-muted">{path.map((p) => p.name).join(' › ')} ›</p>}
                <b className="text-lg">{c.name}</b>
                <p className="text-xs text-muted">{t('cat.items', { count: c.items })}{itemsBelow(c) - c.items > 0 && ` · ${t('cat.itemsInside', { count: itemsBelow(c) - c.items })}`}</p>
              </div>
              <button aria-label={t('cat.up', { name: c.name })} disabled={i === 0} onClick={() => void move(c, -1)} className="h-11 w-11 rounded-xl border border-line text-muted disabled:opacity-30">▲</button>
              <button aria-label={t('cat.down', { name: c.name })} disabled={i === sibs.length - 1} onClick={() => void move(c, 1)} className="h-11 w-11 rounded-xl border border-line text-muted disabled:opacity-30">▼</button>
            </div>

            <div className="flex flex-wrap gap-2">
              {path.length < 5 && <button onClick={() => { setAddIn(addIn === c.id ? null : c.id); setAddNames('') }} aria-expanded={addIn === c.id} className={`h-11 rounded-full px-4 font-semibold ${addIn === c.id ? btn.solid : 'bg-brand-soft text-brand'}`}>{t('cat.addUnder')}</button>}
              <button onClick={() => { setDraft({ ...draft, isActive: !draft.isActive }) }} aria-pressed={!draft.isActive} className={`h-11 rounded-full px-4 font-semibold ${draft.isActive ? 'bg-ground text-muted' : 'bg-warn-soft text-warn'}`}>{draft.isActive ? t('cat.hide') : t('cat.hidden')}</button>
            </div>
            {addIn === c.id && (
              <form onSubmit={(e) => { e.preventDefault(); void addInside(c) }} className="flex gap-2">
                <input autoFocus value={addNames} onChange={(e) => setAddNames(e.target.value)} placeholder={t('cat.addUnderPlaceholder')} aria-label={t('cat.addUnderTitle', { name: c.name })} className={`${input} flex-1`} />
                <button className={`h-11 px-4 rounded-xl ${btn.solid}`}>{t('cat.add')}</button>
              </form>
            )}

            {itemsBelow(c) > 0 && c.isActive && (
              <button onClick={() => { try { sessionStorage.setItem('items.open', `group:${c.id}`) } catch { /* storage off */ } setOpen(null); afterSheetClosed(() => { location.hash = '#/items' }) }}
                className="flex min-h-11 items-center justify-between rounded-xl border border-line px-3 font-semibold text-brand">{t('cat.seeItems', { count: itemsBelow(c) })}<span aria-hidden>›</span></button>
            )}
            <label className="flex flex-col gap-1 text-xs text-muted">{t('cat.name')}<input value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={input} /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs text-muted">GST
                <select value={draft.gst} onChange={(e) => setDraft({ ...draft, gst: e.target.value })} className={input}>
                  <option value="">{(() => { const up = rows.find((r) => r.id === draft.parentId); const rate = up ? gstOf(rows, up) : null; return rate == null ? '—' : t('cat.gstInherit', { rate }) })()}</option>
                  {GST_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted">{t('cat.unit')}
                <select value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} className={input}>
                  <option value="">—</option>
                  {UNITS.map((u) => <option key={u} value={u}>{t(`units.${u}`)}</option>)}
                </select>
              </label>
            </div>
            <details className="rounded-xl border border-line px-3">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-muted">{t('cat.more')}</summary>
              <div className="flex flex-col gap-2 pb-3">
                <label className="flex flex-col gap-1 text-xs text-muted">{t('cat.under')}
                  <select value={draft.parentId} onChange={(e) => setDraft({ ...draft, parentId: e.target.value })} className={input}>
                    <option value="">{t('cat.topLevel')}</option>
                    {(() => { const inside = withInside(rows, c.id); return tree.filter((x) => !inside.has(x.row.id) && x.path.length < 5).map((x) => <option key={x.row.id} value={x.row.id}>{[...x.path, x.row.name].join(' › ')}</option>) })()}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-muted">{t('cat.kind')}<input value={draft.kind} maxLength={20} placeholder={t('cat.kindPlaceholder')} onChange={(e) => setDraft({ ...draft, kind: e.target.value })} className={input} /></label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-xs text-muted">HSN<input value={draft.hsn} inputMode="numeric" maxLength={8} onChange={(e) => setDraft({ ...draft, hsn: e.target.value })} className={input} /></label>
                  <label className="flex flex-col gap-1 text-xs text-muted">{t('cat.cover')}<input value={draft.cover} inputMode="numeric" onChange={(e) => setDraft({ ...draft, cover: e.target.value })} placeholder="30" className={input} /></label>
                  <label className="col-span-2 flex flex-col gap-1 text-xs text-muted">{t('cat.slowAfter')}<input value={draft.slow} inputMode="numeric" onChange={(e) => setDraft({ ...draft, slow: e.target.value })} placeholder="30" className={input} /></label>
                </div>
                {(c.defaultGstRate != null || !!c.defaultHsn) && itemsBelow(c) > 0 && <>
                  <button onClick={() => void applyDefaults(c)} className={`h-11 rounded-xl ${btn.outline}`}>{t('cat.applyToItems')}</button>
                  {applied?.id === c.id && <p role="status" className="text-xs font-semibold text-brand">✓ {applied.count === 0 ? t('cat.applyNone') : t('cat.applyDone', { count: applied.count })}</p>}
                </>}
                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <span className="text-xs text-muted">{t('cat.mergeLabel')}</span>
                  <select aria-label={t('cat.mergeLabel')} value={mergeInto} onChange={(e) => setMergeInto(e.target.value)} className={`${input} flex-1`}>
                    <option value="">{t('cat.pick')}</option>
                    {tree.filter((x) => x.row.id !== c.id).map((x) => <option key={x.row.id} value={x.row.id}>{[...x.path, x.row.name].join(' › ')}</option>)}
                  </select>
                  <button disabled={!mergeInto} onClick={() => void merge(c)} className={`h-11 px-3 hover:bg-due-soft ${btn.dangerOutline}`}>{t('cat.merge')}</button>
                </div>
              </div>
            </details>
            {message && <p className="text-sm text-due">{message}</p>}
            <div className="sticky bottom-0 -mx-4 flex gap-2 bg-white px-4 pt-2">
              <button onClick={close} className={`h-12 flex-1 rounded-xl ${btn.outline}`}>{t('cat.close')}</button>
              <button onClick={() => void run(() => api(`/v1/categories/${c.id}`, 'PUT', body(draft))).then((ok) => ok && close())} className={`h-12 flex-[2] rounded-xl ${btn.solid}`}>{t('cat.save')}</button>
            </div>
          </div>
        </>
      })()}
    </div>
  )
}
