import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { whatsAppLink } from '../lib/format'
import { shownError } from '../lib/notify'
import type { LabelDraft } from './LabelPhoto'

interface ItemRequestRow { id: string; phone: string; note: string | null; hasPhoto: boolean; createdAt: string }

/** What to start the add-item form with for a customer's request. */
export interface RequestStart { requestId: string; name: string; draft: LabelDraft | null }

/**
 * Items customers asked for from the online store, in their own box (never mixed with supplier bills). The owner
 * looks at the photo, may have the AI read it, and adds the item or turns the request down. Owner only.
 */
export function ItemRequestsCard({ onAdd }: { onAdd: (start: RequestStart) => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const rows = useQuery({ queryKey: ['item-requests'], queryFn: () => api<ItemRequestRow[]>('/v1/item-requests') }).data ?? []
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  if (rows.length === 0) return null

  const act = async (id: string, action: () => Promise<void>) => {
    setBusy(id)
    setMessage('')
    try { await action() } catch (e) { setMessage(shownError(e)) } finally { setBusy(null) }
  }
  const show = (r: ItemRequestRow) => act(r.id, async () => {
    const p = await api<{ imageDataUrl: string }>(`/v1/item-requests/${r.id}/photo`)
    setPhotos({ ...photos, [r.id]: p.imageDataUrl })
  })
  const read = (r: ItemRequestRow) => act(r.id, async () => {
    const draft = await api<LabelDraft>(`/v1/item-requests/${r.id}/read`, 'POST', {})
    onAdd({ requestId: r.id, name: draft.name, draft })
  })
  const turnDown = (r: ItemRequestRow) => act(r.id, async () => {
    await api(`/v1/item-requests/${r.id}/close`, 'POST', {})
    await queryClient.invalidateQueries({ queryKey: ['item-requests'] })
  })

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-brand bg-brand-soft p-3 text-sm">
      <p className="font-bold">{t('itemRequests.title', { count: rows.length })}</p>
      {rows.map((r) => (
        <div key={r.id} className="flex flex-col gap-2 rounded-xl bg-white p-2">
          <p>{r.note ?? t('itemRequests.photoOnly')} <span className="text-xs text-muted">· <a href={whatsAppLink(r.phone, t('itemRequests.reply', { item: r.note ?? '' }))} target="_blank" rel="noreferrer" className="underline">{r.phone}</a></span></p>
          {photos[r.id] && <img src={photos[r.id]} alt={r.note ?? t('itemRequests.photoOnly')} className="max-h-48 rounded-lg object-contain" />}
          <div className="flex flex-wrap gap-2">
            {r.hasPhoto && !photos[r.id] && <button type="button" disabled={busy === r.id} onClick={() => void show(r)} className="min-h-11 rounded-lg border border-line px-3 font-semibold">{t('itemRequests.seePhoto')}</button>}
            {r.hasPhoto && <button type="button" disabled={busy === r.id} onClick={() => void read(r)} className="min-h-11 rounded-lg border border-brand px-3 font-semibold text-brand">{t('itemRequests.read')}</button>}
            <button type="button" onClick={() => onAdd({ requestId: r.id, name: r.note ?? '', draft: null })} className="min-h-11 rounded-lg bg-brand px-3 font-semibold text-white">{t('itemRequests.add')}</button>
            <button type="button" disabled={busy === r.id} onClick={() => void turnDown(r)} className="min-h-11 rounded-lg px-3 font-semibold text-muted">{t('itemRequests.turnDown')}</button>
          </div>
        </div>
      ))}
      {message && <p role="status" className="text-due">{message}</p>}
    </div>
  )
}
