import type { ShopType } from '../lib/reports'
import { BillTabs } from './BillTabs'
import { PartyHeader } from './PartyHeader'

/** Old bills and exchange slips: under the same tabs, without the customer box (it belongs to a bill being made). */
const RETURN_PATHS = ['/find-bill', '/exchange-slips']

/** What stands over every bill screen: the kinds of bill, then the customer or supplier. A shop that sells only jewellery has its own tabs. */
export function BillHead({ shopId, path, isOwner, medical, trades }: { shopId: string; path: string; isOwner: boolean; medical: boolean; trades: ShopType[] }) {
  return (
    <>
      {trades.some((x) => x !== 'jewellery') && <BillTabs path={path} isOwner={isOwner} medical={medical} challans={trades.some((x) => x !== 'kirana')} />}
      {!RETURN_PATHS.includes(path) && <PartyHeader shopId={shopId} path={path} isOwner={isOwner} />}
    </>
  )
}
