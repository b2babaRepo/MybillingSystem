import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useSubscription } from '../lib/billing'
import { allowedFaces, saveFace, savedFace, type SaleFace } from '../lib/saleFace'
import { navigate } from '../router'

/** मेन्यू | काउंटर at the top of the sale screen; the choice is kept on this device. */
/** corner: sits in the top-right corner of the page, on the same row as the page's own buttons.
 *  The shop's plan (platform admin) may open only one screen: then no switch shows, and the other screen sends you here. */
export function SaleFaceSwitch({ shopId, face, corner = false }: { shopId: string; face: SaleFace; corner?: boolean }) {
  const { t } = useTranslation()
  const features = useSubscription(shopId).data?.features
  const faces = allowedFaces(features)
  // Opened from a link to the other screen: go to the one this device last chose.
  useEffect(() => {
    // An estimate is made on the menu screen only: stay there while one is open.
    let estimate = false
    try { estimate = sessionStorage.getItem('gk-new-estimate') === '1' } catch { /* no storage */ }
    if (estimate) return
    const want = savedFace()
    if (want && want !== face) navigate(want === 'menu' ? '/bill' : '/counter')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (features && !faces.includes(face)) navigate(face === 'menu' ? '/counter' : '/bill')
  }, [features, face]) // eslint-disable-line react-hooks/exhaustive-deps
  if (faces.length < 2) return null
  const opts: { face: SaleFace; path: string; label: string }[] = [
    { face: 'menu', path: '/bill', label: t('saleFace.menu') },
    { face: 'counter', path: '/counter', label: t('saleFace.counter') },
  ]
  return (
    <div role="group" aria-label={t('saleFace.title')} className={`${corner ? 'absolute right-4 top-4 z-[1] lg:static lg:mt-3 lg:ml-auto lg:mr-4' : 'mt-3 ml-auto mr-4'} flex w-fit rounded-full bg-ground p-1 print:hidden`}>
      {opts.map((o) => (
        <button key={o.face} aria-pressed={face === o.face} onClick={() => { saveFace(o.face); if (face !== o.face) navigate(o.path) }}
          className={`min-h-10 rounded-full px-4 text-sm font-bold ${face === o.face ? 'bg-brand text-white' : 'text-ink'}`}>{o.label}</button>
      ))}
    </div>
  )
}
