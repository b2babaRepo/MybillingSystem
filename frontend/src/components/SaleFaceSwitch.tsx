import { useTranslation } from 'react-i18next'
import { saveFace, type SaleFace } from '../lib/saleFace'
import { navigate } from '../router'

/** मेन्यू | काउंटर at the top of the sale screen; the choice is kept on this device. */
/** corner: sits in the top-right corner of the page, on the same row as the page's own buttons. */
export function SaleFaceSwitch({ face, corner = false }: { face: SaleFace; corner?: boolean }) {
  const { t } = useTranslation()
  const opts: { face: SaleFace; path: string; label: string }[] = [
    { face: 'menu', path: '/bill', label: t('saleFace.menu') },
    { face: 'counter', path: '/counter', label: t('saleFace.counter') },
  ]
  return (
    <div role="group" aria-label={t('saleFace.title')} className={`${corner ? 'absolute right-4 top-4 z-[1]' : 'mt-3 ml-auto mr-4'} flex w-fit rounded-full bg-ground p-1 print:hidden`}>
      {opts.map((o) => (
        <button key={o.face} aria-pressed={face === o.face} onClick={() => { saveFace(o.face); if (face !== o.face) navigate(o.path) }}
          className={`min-h-10 rounded-full px-4 text-sm font-bold ${face === o.face ? 'bg-brand text-white' : 'text-ink'}`}>{o.label}</button>
      ))}
    </div>
  )
}
