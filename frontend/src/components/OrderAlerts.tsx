import { useEffect } from 'react'
import { useNewOrders } from '../lib/orderAlerts'
import type { Order } from '../lib/planner'

/** Watches for new online orders and reports the count. Loaded after the first screen, to keep the first load small. */
export function OrderAlerts({ shopId, notify, onCount }: { shopId: string; notify: (order: Order) => string; onCount: (n: number) => void }) {
  const n = useNewOrders(shopId, notify)
  useEffect(() => { onCount(n) }, [n, onCount])
  return null
}
