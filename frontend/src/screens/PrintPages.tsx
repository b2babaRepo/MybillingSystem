import { lazy } from 'react'

const EstimatePrint = lazy(() => import('./EstimatesScreen').then((module) => ({ default: module.EstimatePrint })))
const KharchaPrint = lazy(() => import('./KharchaMonth').then((module) => ({ default: module.KharchaPrint })))
const PrintScreen = lazy(() => import('./PrintScreen').then((module) => ({ default: module.PrintScreen })))

/** Papers to print, without the app's menus around them. Any other address leads back to the shop. */
export function PrintPages({ shopId, shopName, path }: { shopId: string; shopName: string; path: string }) {
  const estimate = path.match(/^\/print\/estimate\/([0-9a-f-]+)$/)
  if (estimate) return <EstimatePrint shopId={shopId} shopName={shopName} id={estimate[1]} />
  const kharcha = path.match(/^\/print\/kharcha\/(\d{4}-\d{2})$/)
  if (kharcha) return <KharchaPrint shopId={shopId} shopName={shopName} month={kharcha[1]} />
  const paper = path.match(/^\/print\/(statement|bill|supplier|slip)\/([0-9a-f-]+)(?:\/(\d{4}-\d{2}))?$/)
  if (paper) return <PrintScreen shopId={shopId} shopName={shopName} kind={paper[1] as 'statement' | 'bill' | 'supplier' | 'slip'} id={paper[2]} month={paper[3]} />
  return <a href="#/" className="block p-6 text-center font-semibold text-brand underline">🏪 {shopName}</a>
}
