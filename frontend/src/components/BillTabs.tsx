import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from '../router'

/** One bill form: sale, purchase, sale return and purchase return as tabs (Alt+Shift+1 to 4). */
export function BillTabs({ path, isOwner, medical, challans = false }: { path: string; isOwner: boolean; medical: boolean; challans?: boolean }) {
  const { t } = useTranslation()
  const tabs = [
    { path: '/counter', label: t('billKinds.sale') },
    // BUSY's one row: estimate, order and challan sit beside the bill (case S1).
    { path: '/estimates', label: t('billKinds.estimate') },
    { path: '/sale-orders', label: t('billKinds.order') },
    ...(isOwner && challans ? [{ path: '/challans', label: t('billKinds.challan') }] : []),
    ...(isOwner ? [{ path: '/purchase', label: t('billKinds.purchase') }] : []),
    { path: '/returns/customer', label: t('billKinds.saleReturn') },
    ...(isOwner && medical ? [{ path: '/medical/returns', label: t('billKinds.purchaseReturn') }] : []),
  ]
  return <TabRow tabs={tabs} on={path === '/suppliers' ? '/purchase' : path} onPick={navigate} />
}

/** The row itself: the jewellery counter shows its own panels under the same tabs and keys. */
export function TabRow({ tabs, on: current, onPick }: { tabs: { path: string; label: string }[]; on: string; onPick: (path: string) => void }) {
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

  return (
    <div role="tablist" aria-label={t('billKinds.title')} className="mx-4 mt-3 flex flex-wrap gap-2 max-lg:mx-2 max-lg:mt-2 max-lg:flex-nowrap max-lg:overflow-x-auto max-lg:[scrollbar-width:none] print:hidden">
      {tabs.map((x, i) => {
        const on = x.path === current
        return (
          <button key={x.path} role="tab" aria-selected={on} onClick={() => onPick(x.path)}
            className={`rounded-lg border px-3 py-1.5 text-sm max-lg:min-h-11 max-lg:shrink-0 ${on ? 'border-emerald-600 bg-emerald-50 font-medium text-emerald-800' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
            {x.label} <span className="text-xs text-gray-400 max-lg:hidden">Alt+Shift+{i + 1}</span>
          </button>
        )
      })}
    </div>
  )
}
