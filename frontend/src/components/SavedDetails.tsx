import { useTranslation } from 'react-i18next'
import { ItemDetails } from './ItemDetails'

/** On the item's own form: the details its bills print by themselves (model, colour, engine and chassis number). */
export function SavedDetails({ item, types, perMachine, value, onChange }: { item: { name: string; hsnCode?: string | null }; types: readonly string[]; perMachine?: boolean; value: string; onChange: (text: string) => void }) {
  const { t } = useTranslation()
  return (
    <section className="rounded-2xl border border-line bg-white p-3">
      <h3 className="text-sm font-bold">{t('itemDetail.saved')}</h3>
      <p className="text-xs text-muted">{t(perMachine ? 'itemDetail.savedMachine' : 'itemDetail.savedHint')}</p>
      <ItemDetails item={item} types={types} value={value} onChange={onChange} />
    </section>
  )
}
