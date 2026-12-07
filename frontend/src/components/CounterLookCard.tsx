import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LOOKS, saveLook, savedLook } from '../lib/billLook'

/** Shop settings: the bill counter's look (Midnight or Daylight), for this device. */
export function CounterLookCard() {
  const { t } = useTranslation()
  const [look, setLook] = useState(savedLook)
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h2 className="font-bold">{t('billLook.label')}</h2>
      <div role="group" aria-label={t('billLook.label')} className="flex w-fit rounded-xl border border-line p-1">
        {LOOKS.map((l) => (
          <button key={l} type="button" aria-pressed={look === l} onClick={() => { setLook(l); saveLook(l) }}
            className={`h-10 rounded-lg px-4 text-sm font-semibold ${look === l ? 'bg-brand text-white' : 'text-muted'}`}>{t(`billLook.${l}`)}</button>
        ))}
      </div>
    </section>
  )
}
