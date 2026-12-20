import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FarmerListUpload } from '../components/FarmerListUpload'
import { Button } from '../components/ui'
import { addText } from '../i18n'
import { subsidyFarmersText } from '../i18n/subsidyFarmers'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'

addText(subsidyFarmersText)

interface Place { key: string; district: string; block: string; selected: number; total: number; lastListAt: string }
interface FarmShop { id: string; name: string; district: string | null; areas: string[] | null; farmers: number }
interface Overview { places: Place[]; shops: FarmShop[] }
interface District { key: string; name: string; blocks: Place[] }

/** The government's farmer list, uploaded once here; every farm equipment shop gets the farmers in its own area. */
export function PlatformFarmersPanel() {
  const { t } = useTranslation()
  const [uploading, setUploading] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const data = useQuery({ queryKey: ['platform', 'subsidy-list'], queryFn: () => api<Overview>('/v1/platform/subsidy-list') }).data
  const districts = [...(data?.places ?? []).reduce((m, p) => {
    const key = p.key.split('|')[0]
    const at = m.get(key) ?? { key, name: p.district, blocks: [] }
    at.blocks.push(p)
    return m.set(key, at)
  }, new Map<string, District>()).values()]
  const nameOf = (area: string) => {
    const d = districts.find((x) => x.key === area.split('|')[0])
    const b = d?.blocks.find((x) => x.key === area)
    return b ? `${b.block} (${b.district})` : d && !area.includes('|') ? d.name : area.replace('|', ', ')
  }
  const sum = (list: Place[], of: 'selected' | 'total') => list.reduce((n, p) => n + p[of], 0)

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="text-2xl font-extrabold">{t('sf.title')}</h1>
          <p className="text-sm text-muted">{t('sf.adminHint')}</p>
        </div>
        <Button onClick={() => setUploading(true)}>{t('sf.add')}</Button>
      </div>
      {data && <>
        <div className="rounded-2xl bg-white p-4">
          <h2 className="font-bold">{t('sf.areaTitle')}</h2>
          {data.shops.length === 0 && <p className="text-sm text-muted">{t('sf.noFarmShops')}</p>}
          <ul className="divide-y divide-line">
            {data.shops.map((s) => (
              <li key={s.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 basis-60 text-sm">
                    <b className="block text-base">{s.name}</b>
                    <span className={s.areas?.length || (!s.areas && s.district) ? 'text-muted' : 'font-semibold text-due'}>
                      {s.areas?.length ? s.areas.map(nameOf).join(', ') : !s.areas && s.district ? t('sf.fromDistrict', { district: s.district }) : t('sf.noArea')}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{t('sf.shopGets', { count: s.farmers })}</span>
                  <Button tone="plain" aria-expanded={editing === s.id} onClick={() => setEditing(editing === s.id ? null : s.id)}>{t('sf.change')}</Button>
                </div>
                {editing === s.id && <AreaPicker shop={s} districts={districts} onDone={() => setEditing(null)} />}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl bg-white p-4">
          <h2 className="font-bold">{t('sf.places')}</h2>
          {districts.length === 0 && <p className="text-sm text-muted">{t('sf.noList')}</p>}
          {districts.map((d) => (
            <details key={d.key} className="border-b border-line last:border-0">
              <summary className="min-h-11 cursor-pointer content-center text-sm"><b>{d.name}</b> · {t('sf.machineCount', { selected: sum(d.blocks, 'selected'), total: sum(d.blocks, 'total') })}</summary>
              <ul className="pb-2 pl-5 text-sm">
                {d.blocks.map((b) => (
                  <li key={b.key} className="flex flex-wrap justify-between gap-x-4 py-1">
                    <span>{b.block}</span><span className="text-muted">{t('sf.machineCount', { selected: b.selected, total: b.total })} · {t('sf.lastList', { date: formatDateTime(b.lastListAt) })}</span>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </>}
      {uploading && <FarmerListUpload shopId="" platform onClose={() => setUploading(false)} />}
    </section>
  )
}

/** Whole districts or single blocks, from what is uploaded. */
function AreaPicker({ shop, districts, onDone }: { shop: FarmShop; districts: District[]; onDone: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [areas, setAreas] = useState<string[]>(shop.areas ?? [])
  const [busy, setBusy] = useState(false)
  const tick = (key: string, on: boolean) => setAreas(on ? [...areas.filter((a) => !a.startsWith(`${key}|`)), key] : areas.filter((a) => a !== key))

  async function save(next: string[] | null) {
    setBusy(true)
    try {
      const done = await api<{ created: number }>(`/v1/platform/shops/${shop.id}/farmer-areas`, 'PUT', { areas: next })
      notify.success(t('sf.areaSaved', { created: done.created, shop: shop.name }))
      await queryClient.invalidateQueries({ queryKey: ['platform'] })
      onDone()
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-ground p-3 text-sm">
      {districts.length === 0 && <p className="text-muted">{t('sf.noList')}</p>}
      {districts.map((d) => (
        <fieldset key={d.key} className="rounded-xl bg-white px-3 py-1">
          <legend className="sr-only">{d.name}</legend>
          <label className="flex min-h-10 items-center gap-2 font-semibold"><input type="checkbox" className="h-5 w-5" checked={areas.includes(d.key)} onChange={(e) => tick(d.key, e.target.checked)} />{d.name} · {t('sf.wholeDistrict')}</label>
          {!areas.includes(d.key) && <div className="grid gap-x-4 pl-7 sm:grid-cols-2 lg:grid-cols-3">
            {d.blocks.map((b) => <label key={b.key} className="flex min-h-10 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={areas.includes(b.key)} onChange={(e) => tick(b.key, e.target.checked)} />{b.block} ({b.total})</label>)}
          </div>}
        </fieldset>
      ))}
      <p className="text-muted">{t('sf.areaStay')}</p>
      <div className="flex flex-wrap gap-2">
        <Button busy={busy} disabled={areas.length === 0} onClick={() => void save(areas)}>{t('sf.saveArea')}</Button>
        {shop.areas && <Button tone="plain" disabled={busy} onClick={() => void save(null)}>{t('sf.useDistrict')}</Button>}
      </div>
    </div>
  )
}
