import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { GST_PORTAL_SEARCH, readGstin } from '../lib/gstin'

/**
 * Under a GSTIN box: what the number itself says (state, PAN, kind of business) or why it can't be right, and a button
 * that copies it and opens the GST portal's search, where the shop solves the captcha and sees the registered name.
 * (The portal blocks lookups from servers, so this is the honest free route; VedBill does the same in a desktop window.)
 */
export function GstinCheck({ gstin }: { gstin: string | null | undefined }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const g = (gstin ?? '').replace(/\s/g, '').toUpperCase()
  if (g.length < 15) return null
  const info = readGstin(g)

  async function openPortal() {
    try { await navigator.clipboard.writeText(g); setCopied(true) } catch { setCopied(false) }
    window.open(GST_PORTAL_SEARCH, '_blank', 'noopener')
  }

  return (
    <div className={`mt-1 flex flex-col gap-1 rounded-xl p-2 text-xs ${info.ok ? 'bg-brand-soft text-brand-deep' : 'bg-red-50 text-due'}`} role={info.ok ? 'status' : 'alert'}>
      {info.ok
        ? <p>✓ {t('gstinCheck.ok', { state: info.state ?? info.stateCode, pan: info.pan, holder: t(`gstinCheck.holder.${info.holder}`) })}</p>
        : <p>✗ {t(`gstinCheck.${info.problem}`)}</p>}
      {info.ok && (
        <p className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void openPortal()} className={`min-h-9 font-semibold ${btn.link}`}>{t('gstinCheck.portal')}</button>
          <span className="text-muted">{copied ? t('gstinCheck.copied') : t('gstinCheck.portalHint')}</span>
        </p>
      )}
    </div>
  )
}
