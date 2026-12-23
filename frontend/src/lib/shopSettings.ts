import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { ShopSettings } from './reports'

/** The shop's settings. In a file of its own: the item list needs it on the first screen, and the rest of reports isn't. */
export function useShopSettings(shopId: string) {
  return useQuery({ queryKey: [shopId, 'settings'], queryFn: () => api<ShopSettings>('/v1/shop'), staleTime: 5 * 60_000 })
}
