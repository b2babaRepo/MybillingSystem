import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { syncProducts } from './catalogueSync'
import { useOutbox } from './data'
import { mergeProducts } from './local'
import { countsShelf, withoutShelf } from './shelf'
import { useShopSettings } from './shopSettings'

const BY_NAME = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

export function useProducts(shopId: string) {
  const query = useQuery({
    queryKey: [shopId, 'products'],
    // Kept on the device; each refresh brings only what changed (see catalogueSync).
    queryFn: () => syncProducts(shopId),
  })
  const { ops } = useOutbox(shopId)
  // By name with numbers in order, so the tins read 1 L, 4 L, 10 L, 20 L.
  const shelf = countsShelf(useShopSettings(shopId).data?.type)
  const products = useMemo(() => {
    const all = mergeProducts(query.data ?? [], ops).sort((a, b) => BY_NAME.compare(a.name, b.name))
    return shelf ? all : withoutShelf(all)
  }, [query.data, ops, shelf])
  return { ...query, products }
}
