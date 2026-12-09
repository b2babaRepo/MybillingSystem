import { useTranslation } from 'react-i18next'
import { useHsnRateWarning } from '../lib/hsnRates'

/** Under the GST and HSN boxes: says when the chosen rate isn't the one this HSN usually takes. It only warns. */
export function HsnRateWarning({ hsn, gst }: { hsn: string; gst: string }) {
  const { t } = useTranslation()
  const rate = useHsnRateWarning(hsn, gst === '' ? null : Number(gst))
  return rate == null ? null : <p role="alert" className="text-sm text-amber-700">{t('stock.hsnRateMismatch', { rate })}</p>
}
