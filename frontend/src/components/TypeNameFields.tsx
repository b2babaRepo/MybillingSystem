import { useTranslation } from 'react-i18next'
import { Field } from './ui'
import { TYPE_NAMES } from '../lib/styles'

/** What this product calls its two variant types ("Pack Weight", "Grade"). Left empty they stay Size and Colour. */
export function TypeNameFields({ value, onChange, clothes }: { clothes?: boolean; value: { size: string; colour: string }; onChange: (v: { size: string; colour: string }) => void }) {
  const { t } = useTranslation()
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('typeNames.first')} value={value.size} onChange={(e) => onChange({ ...value, size: e.target.value })} maxLength={30} placeholder={t('styles.size')} list="variant-type-names" />
        <Field label={t('typeNames.second')} value={value.colour} onChange={(e) => onChange({ ...value, colour: e.target.value })} maxLength={30} placeholder={t('styles.colour')} list="variant-type-names" />
      </div>
      <datalist id="variant-type-names">{TYPE_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
      <p className="mt-1 text-sm text-muted">{t(clothes ? 'tradeWords.namesClothes' : 'typeNames.hint')}</p>
    </div>
  )
}
