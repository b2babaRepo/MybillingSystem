import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getLook, looks, setLook, type Look } from '../lib/look'

// Swatches: header colour, page colour, accent. Shown so the owner sees each look before picking it.
const swatch: Record<Look, [string, string, string]> = {
  now: ['#0f766e', '#f1f5f4', '#ffffff'],
  pro: ['#047857', '#f0f7f3', '#f97316'],
  unslop: ['#8a1f24', '#f7f1e5', '#d4a017'],
  midnight: ['#0c1513', '#16221f', '#5eead4'],
}

export function ThemePicker() {
  const { t } = useTranslation()
  const [look, pick] = useState<Look>(getLook)
  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <div>
        <h2 className="text-lg font-bold">{t('settings.lookTitle')}</h2>
        <p className="text-sm text-muted">{t('settings.lookHint')}</p>
      </div>
      <div role="radiogroup" aria-label={t('settings.lookTitle')} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {looks.map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={look === l}
            onClick={() => { setLook(l); pick(l) }}
            className={`flex flex-col items-stretch gap-2 rounded-xl border-2 p-2 text-sm font-semibold transition ${look === l ? 'border-brand bg-brand-soft' : 'border-line hover:border-brand-line'}`}
          >
            <span aria-hidden className="flex h-12 overflow-hidden rounded-lg border border-line">
              <span className="w-1/2" style={{ background: swatch[l][0] }} />
              <span className="flex-1" style={{ background: swatch[l][1] }} />
              <span className="w-3" style={{ background: swatch[l][2] }} />
            </span>
            {t(`settings.look_${l}`)}
          </button>
        ))}
      </div>
    </section>
  )
}
