import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export type CustomerItemRate = { productId: string; name: string; rate: number; listPrice: number | null }

export type BrandDiscount = { brand: string; percent: number }

/** A party's discount per brand (Marg's company-wise party discount): replaces their general discount on that brand. */
export function useBrandDiscounts(shopId: string, customerId: string | null | undefined) {
  return useQuery({
    queryKey: [shopId, 'customers', customerId, 'brand-discounts'],
    queryFn: () => api<BrandDiscount[]>(`/v1/customers/${customerId}/brand-discounts`),
    enabled: !!customerId,
    staleTime: 60_000,
  }).data ?? []
}

/** The percent off a brand gets for this party, or null when they have none for it. */
export function brandOffFor(discounts: BrandDiscount[], brand: string | null | undefined): number | null {
  const key = brand?.trim().toLowerCase()
  return key ? discounts.find((d) => d.brand.trim().toLowerCase() === key)?.percent ?? null : null
}

/** A party's own rates (Marg's party-wise rate list): fetched once per customer for billing and the panel. */
export function useCustomerRates(shopId: string, customerId: string | null | undefined) {
  return useQuery({
    queryKey: [shopId, 'customers', customerId, 'rates'],
    queryFn: () => api<CustomerItemRate[]>(`/v1/customers/${customerId}/rates`),
    enabled: !!customerId,
    staleTime: 60_000,
  }).data ?? []
}
