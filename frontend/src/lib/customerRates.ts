import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export type CustomerItemRate = { productId: string; name: string; rate: number; listPrice: number | null }

/** A party's own rates (Marg's party-wise rate list): fetched once per customer for billing and the panel. */
export function useCustomerRates(shopId: string, customerId: string | null | undefined) {
  return useQuery({
    queryKey: [shopId, 'customers', customerId, 'rates'],
    queryFn: () => api<CustomerItemRate[]>(`/v1/customers/${customerId}/rates`),
    enabled: !!customerId,
    staleTime: 60_000,
  }).data ?? []
}
