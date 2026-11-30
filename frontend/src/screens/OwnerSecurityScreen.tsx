import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'
import { setSession } from '../lib/session'
import { navigate } from '../router'

interface Device { id: string; signedInAt: string; lastUsedAt: string; pinOnly: boolean; current: boolean }
interface Change { id: string; at: string; userName: string | null; table: string; action: string; changes: Record<string, [unknown, unknown]> }

/**
 * The owner's security page (report C7): where they are signed in, with "log out" per device and everywhere; and who
 * in their own shop changed what (items, customers, staff, bills from suppliers…), old value and new.
 */
export function OwnerSecurityScreen() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const devices = useQuery({ queryKey: ['devices'], queryFn: () => api<Device[]>('/v1/profile/devices') })
  const changes = useQuery({ queryKey: ['own-audit'], queryFn: () => api<Change[]>('/v1/audit') })

  async function out(id: string) {
    try { await api(`/v1/profile/devices/${id}`, 'DELETE'); await queryClient.invalidateQueries({ queryKey: ['devices'] }) } catch (e) { notify.error(e) }
  }

  async function everywhere() {
    if (!(await confirmAsk(t('security.everywhereAsk')))) return
    try {
      await api('/v1/profile/devices/sign-out-all', 'POST', {})
      setSession(null)
      navigate('/')
    } catch (e) { notify.error(e) }
  }

  const value = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v))
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      <h1 className="text-xl font-extrabold">🔐 {t('security.title')}</h1>

      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
        <h2 className="font-bold">{t('security.devices')}</h2>
        <ul className="flex flex-col divide-y divide-[#edf2f1] text-sm">
          {(devices.data ?? []).map((d) => (
            <li key={d.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">{d.current ? <b>{t('security.thisDevice')}</b> : d.pinOnly ? t('security.pinDevice') : t('security.otherDevice')}
                <span className="block text-xs text-muted">{t('security.since', { time: formatDateTime(d.signedInAt) })} · {t('security.lastUsed', { time: formatDateTime(d.lastUsedAt) })}</span></span>
              {!d.current && <button onClick={() => void out(d.id)} className="min-h-9 rounded-lg border border-line px-3 text-xs font-semibold">{t('security.logOut')}</button>}
            </li>
          ))}
        </ul>
        <button onClick={() => void everywhere()} className="min-h-11 self-start rounded-xl bg-due px-4 font-semibold text-white">{t('security.everywhere')}</button>
      </section>

      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
        <h2 className="font-bold">{t('security.changes')}</h2>
        <p className="text-xs text-muted">{t('security.changesHint')}</p>
        {changes.isSuccess && (changes.data ?? []).length === 0 && <p className="text-sm text-muted">{t('security.noChanges')}</p>}
        <ul className="flex flex-col divide-y divide-[#edf2f1] text-sm">
          {(changes.data ?? []).map((c) => (
            <li key={c.id} className="py-2">
              <b>{c.userName ?? '—'}</b> · {t(`security.action.${c.action}`, c.action)} · {t(`security.table.${c.table}`, c.table)}
              <span className="block text-xs text-muted">{formatDateTime(c.at)}</span>
              <span className="block text-xs">{Object.entries(c.changes ?? {}).slice(0, 4).map(([k, [from, to]]) => `${k}: ${value(from)} → ${value(to)}`).join(' · ')}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
