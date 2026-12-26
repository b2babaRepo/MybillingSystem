import { useQuery } from '@tanstack/react-query'
import { api } from './api'

const useOn = () => useQuery({ queryKey: ['wa-business-on'], queryFn: () => api<{ connected: boolean; autoBill?: boolean }>('/v1/whatsapp/business/on'), staleTime: 5 * 60_000, retry: false }).data

/** Whether the shop's own WhatsApp Business number is connected (anyone at the counter may ask). */
export const useShopWhatsApp = () => useOn()?.connected ?? false

/** Whether each saved bill already goes to the customer by itself: then nobody needs to send it by hand. */
export const useBillsGoThemselves = () => useOn()?.autoBill ?? false
