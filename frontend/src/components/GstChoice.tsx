import { useTranslation } from 'react-i18next'
import { setBillParty } from '../lib/billParty'
import { btn } from '../lib/buttonStyles'
import type { GstWay } from '../lib/jewellery'
import { GST_STATES, stateOfGstin } from '../lib/states'
import { navigate } from '../router'

/** How GST goes on this bill, beside the search. A shop that can't charge GST is told so, and how to change it. */
export function GstChoice({ registered, shopGstin, supply, way, onWay, isOwner, place = true, ways = ['plus', 'in', 'none'], onPlace = (pos) => setBillParty({ pos }), fixed = false }: {
  registered: boolean; shopGstin: string | null | undefined; /** The state the goods go to: the shop's own is local GST, another is IGST. */ supply: string | null; way: GstWay; onWay: (way: GstWay) => void; isOwner: boolean
  /** Pick local GST or IGST. An estimate has neither yet. */ place?: boolean
  /** The choices this bill has. */ ways?: GstWay[]; onPlace?: (state: string) => void; /** The buyer's GSTIN decides the state: shown, not picked. */ fixed?: boolean
}) {
  const { t } = useTranslation()
  if (!registered) {
    return (
      <p className="flex min-h-11 flex-wrap items-center justify-end gap-x-2 text-sm text-muted">{t('gstLine.plain')}
        {isOwner && !shopGstin && <button type="button" onClick={() => navigate('/settings')} className={`min-h-11 font-bold ${btn.link}`}>{t('gstLine.addGstin')}</button>}</p>
    )
  }
  const shopState = stateOfGstin(shopGstin)
  const away = !!shopState && !!supply && supply !== shopState
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <label className="flex min-w-0 items-center gap-2 text-sm font-semibold"><span className="shrink-0 text-muted">{t('billLook.gst')}</span>
          <select value={way} onChange={(e) => onWay(e.target.value as GstWay)}
            className={`h-11 min-w-0 rounded-xl border border-line px-2 font-bold ${way === 'none' ? 'bg-warn-soft text-warn-ink' : 'bg-white text-ink'}`}>
            {ways.map((w) => <option key={w} value={w}>{t(w === 'plus' ? 'billLook.rateGst' : w === 'in' ? 'entryGrid.gstIn' : 'counterGst.toggle')}</option>)}
          </select></label>
        {place && way !== 'none' && shopState && (
          <select aria-label={t('billLook.supplyTo')} title={t('billLook.supplyTo')} value={supply ?? shopState} disabled={fixed} onChange={(e) => onPlace(e.target.value)}
            className={`h-11 min-w-0 max-w-44 flex-1 basis-28 rounded-xl border border-line px-2 text-sm font-bold ${away ? 'bg-warn-soft text-warn-ink' : 'bg-brand-soft text-brand-deep'}`}>
            <option value={shopState}>{t('billLook.local')}</option>
            <optgroup label={t('billLook.supplyTo')}>
              {Object.entries(GST_STATES).filter(([code]) => code !== shopState).sort((a, b) => a[1].localeCompare(b[1])).map(([code, state]) => <option key={code} value={code}>{t('billLook.igst', { state })}</option>)}
            </optgroup>
          </select>
        )}
      </div>
      {way === 'none' && <p className="rounded-xl bg-warn-soft p-2 text-xs text-warn-ink">{t('gstLine.noGstHint')}</p>}
    </div>
  )
}
