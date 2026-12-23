import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { navigate } from '../router'
import { api } from './api'
import { confirmAsk } from './ask'
import { notify } from './notify'
import type { Product, Unit } from './types'

export interface RemovedItem { id: string; name: string; unit: Unit; stock: number; sellingPrice: number; removedAt: string }

/** Takes an item off the list and the bill screen, asked first. Never deleted: past bills, stock history and reports keep it. True once removed. */
export function useRemoveItem(shopId: string) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  return async (product: Product): Promise<boolean> => {
    const left = product.stock > 0 && !product.isService ? `\n\n${t('itemFix.stockLeft', { stock: `${product.stock} ${t(`units.${product.unit}`, { count: product.stock })}` })}` : ''
    if (!(await confirmAsk(`${t('stock.removeConfirm', { name: product.name })}${left}`))) return false
    try {
      await api(`/v1/products/${product.id}/remove`, 'POST', {})
      void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'removed-items'] })
      notify.success(t('itemFix.removed', { name: product.name }))
      navigate('/items')
      return true
    } catch (e) {
      notify.error(e)
      return false
    }
  }
}
