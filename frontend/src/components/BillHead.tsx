import type { ShopType } from '../lib/reports'
import { BillTabs } from './BillTabs'
import { PartyHeader } from './PartyHeader'
import { useWide } from '../lib/useWide'

/** Old bills and exchange slips: under the same tabs, without the customer box (it belongs to a bill being made). */
const RETURN_PATHS = ['/find-bill', '/exchange-slips']

/** What stands over every bill screen: the kinds of bill, then the customer or supplier. A shop that sells only jewellery has its own tabs. */
export function BillHead({ shopId, path, isOwner, medical, trades }: { shopId: string; path: string; isOwner: boolean; medical: boolean; trades: ShopType[] }) {
  const wide = useWide()
  return (
    <>
      {trades.some((x) => x !== 'jewellery') && <BillTabs path={path} isOwner={isOwner} medical={medical} challans={trades.some((x) => x !== 'kirana')}
        face={path === '/counter' ? { shopId, face: 'counter' } : undefined} />}
      {/* On a phone the counter asks for the customer after the items, in its bill window. */}
      {!RETURN_PATHS.includes(path) && (wide || path !== '/counter') && <PartyHeader shopId={shopId} path={path} isOwner={isOwner} />}
    </>
  )
}
