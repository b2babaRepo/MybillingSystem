import { useCustomers } from '../lib/data'
import { CustomerFinder } from './CustomerFinder'

/**
 * The customer on a booking, a job or a plan: type a name or number to find them, or add someone new without leaving the
 * form. A number the shop has already picks that customer, so nobody ends up with two khatas.
 */
export function PickCustomer({ shopId, value, onChange, placeholder, inputId = 'pick-customer' }: { shopId: string; value: string; onChange: (id: string) => void; placeholder?: string; inputId?: string }) {
  const { customers } = useCustomers(shopId)
  // Straight to the server, not the offline queue: the booking being made needs them there already.
  return <CustomerFinder customers={customers} selected={customers.find((c) => c.id === value) ?? null} onKhata={0} onPick={onChange} shopId={shopId} canAdd direct placeholder={placeholder} inputId={inputId} />
}
