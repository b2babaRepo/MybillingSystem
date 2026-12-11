import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'

/** "Whole shop" or one godown, for stock reports. Hidden when the shop has no godown. */
export function PlaceSelect({ shopId, value, onChange }: { shopId: string; value: string; onChange: (id: string) => void }) {
  const { t } = useTranslation()
  const godowns = useQuery({ queryKey: [shopId, 'godowns'], queryFn: () => api<{ id: string; name: string }[]>('/v1/godowns'), staleTime: 300_000, retry: false }).data ?? []
  if (godowns.length === 0) return null
  return (
    <label className="flex items-center gap-1.5">{t('sl.place')}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-xl border border-line bg-white px-2 outline-none focus:border-brand-line">
        <option value="">{t('sl.wholeShop')}</option>
        {godowns.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
    </label>
  )
}
