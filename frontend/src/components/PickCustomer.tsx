import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { useCustomers } from '../lib/data'
import { notify } from '../lib/notify'
import { CustomerFinder } from './CustomerFinder'

const digits = (p?: string | null) => (p ?? '').replace(/\D/g, '').slice(-10)

/**
 * The customer on a booking, a job or a plan: type a name or number to find them, or add someone new without leaving the
 * form. A number the shop has already picks that customer, so nobody ends up with two khatas.
 */
export function PickCustomer({ shopId, value, onChange, placeholder, inputId = 'pick-customer' }: { shopId: string; value: string; onChange: (id: string) => void; placeholder?: string; inputId?: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { customers } = useCustomers(shopId)
  async function create(name: string, phone: string) {
    const known = phone && customers.find((c) => digits(c.phone) === digits(phone))
    if (known) { notify.info(t('pickCustomer.known', { name: known.name })); return known.id }
    // Straight to the server, not the offline queue: the booking being made needs them there already.
    const id = crypto.randomUUID()
    try {
      await api('/v1/customers', 'POST', { id, name, phone: phone || null })
    } catch (e) {
      notify.error(e)
      return value
    }
    await queryClient.invalidateQueries({ queryKey: [shopId, 'customers'] })
    return id
  }
  return <CustomerFinder customers={customers} selected={customers.find((c) => c.id === value) ?? null} onKhata={0} onPick={onChange} onCreate={create} placeholder={placeholder} inputId={inputId} />
}
