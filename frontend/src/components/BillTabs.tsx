import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useProfileSlot } from '../lib/phoneHead'
import { savedFace, type SaleFace } from '../lib/saleFace'
import { useWide } from '../lib/useWide'
import { navigate } from '../router'
import { SaleFaceSwitch } from './SaleFaceSwitch'

/** A counter that types its bills in the bill screen's grid goes back there from the other tabs. */
const saleTab = (path: string) => {
  try { return path !== '/counter' && savedFace() === 'menu' && localStorage.getItem('gk-bill-entry') === 'grid' ? '/bill' : '/counter' } catch { return '/counter' }
}

/** One bill form: sale, purchase, sale return and purchase return as tabs (Alt+Shift+1 to 9), then old bills and exchange slips. */
export function BillTabs({ path, isOwner, medical, challans = false, sale = saleTab(path), onPick = navigate, extra, face, views }: { /** The sale screens: on a phone these tabs and Menu | Counter are in the profile. */ face?: { shopId: string; face: SaleFace }; /** How the items are shown, there too. */ views?: { label: string; on: boolean; pick: () => void }[]; /** At the row's end: the screen's own More. */ extra?: ReactNode; path: string; isOwner: boolean; medical: boolean; challans?: boolean; /** The sale screen these tabs stand on. */ sale?: string; onPick?: (path: string) => void }) {
  const { t } = useTranslation()
  const wide = useWide()
  const profile = useProfileSlot()
  const tabs = [
    { path: sale, label: t('billKinds.sale') },
    // BUSY's one row: estimate, order and challan sit beside the bill (case S1).
    { path: '/estimates', label: t('billKinds.estimate') },
    { path: '/sale-orders', label: t('billKinds.order') },
    ...(isOwner && challans ? [{ path: '/challans', label: t('billKinds.challan') }] : []),
    ...(isOwner ? [{ path: '/purchase', label: t('billKinds.purchase') }] : []),
    { path: '/returns/customer', label: t('billKinds.saleReturn') },
    ...(isOwner && medical ? [{ path: '/medical/returns', label: t('billKinds.purchaseReturn') }] : []),
    // Last, so the keys of the tabs before them stay as shopkeepers know them.
    { path: '/find-bill', label: t('findBill.short') },
    { path: '/exchange-slips', label: t('slip.title') },
  ]
  // A phone: the sale screens keep this in the profile; the others have one list, not a row to swipe through.
  if (!wide) {
    const group = (label: string, body: ReactNode) => <div role="group" aria-label={label}><p className="pb-1.5 text-sm font-semibold text-muted">{label}</p>{body}</div>
    return (<>
      {face && profile && createPortal(<>
        {group(t('saleFace.title'), <SaleFaceSwitch row shopId={face.shopId} face={face.face} run={profile.run} />)}
        {views && group(t('pieceShow.layout'), <div className="grid grid-cols-2 gap-2">{views.map((v) => (
          <button key={v.label} type="button" aria-pressed={v.on} onClick={() => profile.run(v.pick)} className={`min-h-11 rounded-xl border px-2 font-semibold ${v.on ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line'}`}>{v.label}</button>
        ))}</div>)}
        {group(t('billKinds.title'), <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3">{tabs.filter((x) => x.path !== path).map((x) => (
          <button key={x.path} type="button" onClick={() => profile.run(() => onPick(x.path))} className="min-h-12 rounded-xl border border-line px-1.5 text-sm leading-tight font-semibold">{x.label}</button>
        ))}</div>)}
      </>, profile.el)}
      {/* An estimate is made on the sale screen itself: say so there, and the way back to a bill. */}
      {(!face || path === '/estimates') && (
        <div className="mx-2 mt-2 rounded-2xl bg-white p-1 shadow-sm print:hidden">
          <select aria-label={t('billKinds.title')} value={path === '/suppliers' ? '/purchase' : path} onChange={(e) => onPick(e.target.value)}
            className="h-12 w-full rounded-xl border border-brand/30 bg-brand-soft px-3 text-base font-bold text-brand-strong">
            {tabs.map((x) => <option key={x.path} value={x.path}>{x.label}</option>)}
          </select>
        </div>
      )}
    </>)
  }
  // One white strip, as over the jewellery counter.
  return (
    <div className="mx-4 mt-3 flex items-center gap-1 rounded-2xl bg-white p-1 shadow-sm max-lg:mx-2 max-lg:mt-2 lg:p-1.5 print:hidden">
      <div className="min-w-0 max-lg:flex-1"><TabRow joined tabs={tabs} on={path === '/suppliers' ? '/purchase' : path} onPick={onPick} /></div>
      {extra && <><span aria-hidden className="mx-1.5 h-7 w-px shrink-0 bg-line max-lg:hidden" />{extra}</>}
    </div>
  )
}

/** The row itself: the jewellery counter shows its own panels under the same tabs and keys. */
export function TabRow({ tabs, on: current, onPick, joined = false }: { /** Stands inside another bar: no boxes of its own, the open tab is filled. */ joined?: boolean; tabs: { path: string; label: string }[]; on: string; onPick: (path: string) => void }) {
  const { t } = useTranslation()
  const paths = tabs.map((x) => x.path).join('|')

  useEffect(() => {
    const list = paths.split('|')
    const onKey = (e: KeyboardEvent) => {
      // Alt+Shift+1..4: the counter keeps Alt+1..5 for its open bills.
      if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return
      const i = /^Digit[1-9]$/.test(e.code) ? Number(e.code.slice(5)) - 1 : -1
      if (Number.isInteger(i) && i >= 0 && i < list.length) { e.preventDefault(); onPick(list[i]) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paths, onPick])

  // A phone's row scrolls sideways: keep the open tab in sight.
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = row.current, tab = box?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (box && tab) box.scrollLeft = tab.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2
  }, [current, paths])

  return (
    <div ref={row} role="tablist" aria-label={t('billKinds.title')} className={`relative flex flex-wrap max-lg:flex-nowrap max-lg:overflow-x-auto max-lg:[scrollbar-width:none] print:hidden ${joined ? 'gap-0.5' : 'mx-4 mt-3 gap-2 max-lg:mx-2 max-lg:mt-2'}`}>
      {tabs.map((x, i) => {
        const on = x.path === current
        return (
          <button key={x.path} role="tab" aria-selected={on} onClick={() => onPick(x.path)} title={`Alt+Shift+${i + 1}`} aria-keyshortcuts={`Alt+Shift+${i + 1}`}
            className={joined ? `min-h-11 rounded-xl px-3 text-[15px] whitespace-nowrap max-lg:shrink-0 ${on ? 'bg-brand font-bold text-white' : 'font-semibold text-ink hover:bg-[#f1f5f4]'}` : `rounded-lg border px-3 py-1.5 text-sm max-lg:min-h-11 max-lg:shrink-0 ${on ? 'border-emerald-600 bg-emerald-50 font-medium text-emerald-800' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
            {x.label}
          </button>
        )
      })}
    </div>
  )
}
