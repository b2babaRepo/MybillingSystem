import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useSubscription } from '../lib/billing'
import { allowedFaces, counterPath, saveFace, savedFace, saveJwlView, type SaleFace } from '../lib/saleFace'
import { currentExchange } from '../lib/exchange'
import { useWide } from '../lib/useWide'
import { navigate } from '../router'

const LOOSE = 'gk-loose-bill'
const looseBill = () => { try { return sessionStorage.getItem(LOOSE) === '1' } catch { return false } }
/** A jewellery shop's bill for what has no tag: a box, a polish, a watch. */
export function openLooseBill() { try { sessionStorage.setItem(LOOSE, '1') } catch { /* no storage */ } navigate('/bill') }
/** Back at the jewellery counter: the next "Bill" opens the counter again. */
export function endLooseBill() { try { sessionStorage.removeItem(LOOSE) } catch { /* no storage */ } }

/** मेन्यू | काउंटर at the top of the sale screen; the choice is kept on this device. */
/** corner: in the app's top bar on a computer, as the jewellery counter has it; in the page's top right corner on a phone.
 *  The shop's plan (platform admin) may open only one screen: then no switch shows, and the other screen sends you here. */
export function SaleFaceSwitch({ shopId, face, corner = false, row = false, gold = false, onFace, run = (go) => go() }: { shopId: string; face: SaleFace; corner?: boolean; /** On a phone it stands in the profile: `corner` then draws it on a computer only, and `row` alone is the one in the profile. */ row?: boolean; /** A jewellery-only shop: its counter is the jewellery counter. */ gold?: boolean; /** Both faces are on this very screen: it changes itself. */ onFace?: (face: SaleFace) => void; /** How to leave for the other screen: from the profile, once its sheet is closed. */ run?: (go: () => void) => void }) {
  const { t } = useTranslation()
  const features = useSubscription(shopId).data?.features
  const faces = allowedFaces(features)
  const counter = counterPath(gold)
  // The jewellery counter is also opened for rates, girvi and repairs: nobody is sent away from it.
  const stays = !!onFace || (row && !corner) || (gold && face === 'counter')
  // Only the menu screen takes an exchange slip's credit: nobody is sent away from it while one is in use.
  const onSlip = () => face === 'menu' && !!currentExchange()
  // Opened from a link to the other screen: go to the one this device last chose.
  useEffect(() => {
    // An estimate is made on the menu screen only: stay there while one is open.
    let estimate = false
    try { estimate = sessionStorage.getItem('gk-new-estimate') === '1' } catch { /* no storage */ }
    if (estimate || stays || onSlip()) return
    // A jewellery shop's Menu is its pictures: this screen is only for what has no tag, opened from More there.
    if (gold) { if (!looseBill() && features && faces.length === 2) navigate('/jewellery'); return }
    const want = savedFace()
    if (want && want !== face) navigate(want === 'menu' ? '/bill' : counter)
  }, [gold ? features : null]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (features && !stays && !onSlip() && !faces.includes(face)) navigate(face === 'menu' ? counter : '/bill')
  }, [features, face]) // eslint-disable-line react-hooks/exhaustive-deps
  const wide = useWide()
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => setSlot(document.getElementById('head-slot')), [])
  if (faces.length < 2 || (row && corner !== wide)) return null
  const pick = (to: SaleFace) => {
    saveFace(to)
    if (onFace) onFace(to)
    else if (gold) { saveJwlView(to === 'menu' ? 'whole' : 'grid'); navigate('/jewellery') }
    else if (to !== face) run(() => navigate(to === 'menu' ? '/bill' : counter))
  }
  const opts: { face: SaleFace; label: string }[] = [
    { face: 'menu', label: t('saleFace.menu') },
    { face: 'counter', label: t('saleFace.counter') },
  ]
  // The bill for things without a tag is neither face.
  const here = gold && !onFace ? null : face
  const inHead = corner && wide
  const group = (
    <div role="group" aria-label={t('saleFace.title')} className={`${row && !corner ? 'relative w-full' : corner && !wide ? 'absolute right-4 top-4 z-[1]' : corner || stays ? 'relative' : 'relative mt-3 ml-auto mr-4'} grid ${row && !corner ? '' : 'w-fit'} grid-cols-2 rounded-full bg-ground p-1 print:hidden`}>
      {here && <span aria-hidden className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-brand transition-transform duration-200 ease-out motion-reduce:transition-none ${here === 'counter' ? 'translate-x-full' : ''}`} />}
      {opts.map((o) => (
        <button key={o.face} aria-pressed={here === o.face} onClick={() => pick(o.face)}
          className={`relative min-h-11 rounded-full text-sm px-4 font-bold transition-colors duration-200 ${here === o.face ? 'text-white' : 'text-ink'}`}>{o.label}</button>
      ))}
    </div>
  )
  return inHead ? slot && createPortal(group, slot) : group
}
