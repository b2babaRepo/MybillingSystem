import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import type { GstWay } from '../lib/jewellery'
import { GST_STATES } from '../lib/states'
import { navigate } from '../router'
import { useBillDetails } from './CustomerFinder'

const stateOfGstin = (g?: string | null) => (g && g.length === 15 && GST_STATES[g.slice(0, 2)] ? g.slice(0, 2) : null)

/** How GST goes on this jewellery bill, above its pieces. A shop that can't charge GST is told so, and how to change it. */
export function GstChoice({ shopId, registered, shopGstin, customerId, way, onWay, isOwner, place = true }: {
  shopId: string; registered: boolean; shopGstin: string | null | undefined; customerId: string | null; way: GstWay; onWay: (way: GstWay) => void; isOwner: boolean
  /** Say whether it is local GST or IGST for this customer. */ place?: boolean
}) {
  const { t } = useTranslation()
  const details = useBillDetails(shopId, customerId ?? '')
  if (!registered) {
    return (
      <p className="flex min-h-11 flex-wrap items-center justify-end gap-x-2 text-sm text-muted">{t('gstLine.plain')}
        {isOwner && !shopGstin && <button type="button" onClick={() => navigate('/settings')} className={`min-h-11 font-bold ${btn.link}`}>{t('gstLine.addGstin')}</button>}</p>
    )
  }
  const shopState = stateOfGstin(shopGstin)
  const supply = stateOfGstin(details?.gstin) ?? (details?.state && GST_STATES[details.state] ? details.state : null) ?? shopState
  const away = !!shopState && !!supply && supply !== shopState
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <label className="flex min-w-0 items-center gap-2 text-sm font-semibold"><span className="shrink-0 text-muted">{t('billLook.gst')}</span>
          <select value={way} onChange={(e) => onWay(e.target.value as GstWay)}
            className={`h-11 min-w-0 rounded-xl border border-line px-2 font-bold ${way === 'none' ? 'bg-warn-soft text-warn-ink' : 'bg-white text-ink'}`}>
            <option value="plus">{t('billLook.rateGst')}</option>
            <option value="in">{t('entryGrid.gstIn')}</option>
            <option value="none">{t('counterGst.toggle')}</option>
          </select></label>
        {place && way !== 'none' && shopState && (
          <span className={`rounded-xl px-3 py-2 text-sm font-bold ${away ? 'bg-warn-soft text-warn-ink' : 'bg-brand-soft text-brand-deep'}`}>{away ? t('billLook.igst', { state: GST_STATES[supply!] ?? supply }) : t('billLook.local')}</span>
        )}
      </div>
      {way === 'none' && <p className="rounded-xl bg-warn-soft p-2 text-xs text-warn-ink">{t('gstLine.noGstHint')}</p>}
    </div>
  )
}
