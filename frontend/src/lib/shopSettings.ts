import { useQuery } from '@tanstack/react-query'
import { cachedGet } from './cachedGet'
import type { ShopSettings } from './reports'

/**
 * The shop's settings. In a file of its own: the item list needs it on the first screen, and the rest of reports isn't.
 * Kept on the device: with no internet the shop is still a chemist or a jeweller, so its categories and its bill stay its own.
 */
export function useShopSettings(shopId: string) {
  return useQuery({ queryKey: [shopId, 'settings'], queryFn: () => cachedGet<ShopSettings>(shopId, 'settings', '/v1/shop'), staleTime: 5 * 60_000 })
}
