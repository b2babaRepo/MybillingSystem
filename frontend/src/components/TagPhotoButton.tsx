import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { shrinkPhoto } from '../lib/images'
import { shownError } from '../lib/notify'

/** What the tag says, as the server read it: every field may be missing. */
export interface TagGuess { name: string | null; brand: string | null; size: string | null; colour: string | null; mrp: number | null; barcode: string | null; netQuantity: string | null; details: string | null; freeLeft?: number | null }

/**
 * "Photo of the tag": the camera opens, AI reads the tag's printed text (name, brand, size, colour, MRP, barcode), and
 * the form is filled for the shop to check. Shown only when photo reading is on; the first use is the shop agreeing to it.
 */
export function TagPhotoButton({ onRead }: { onRead: (guess: TagGuess) => void }) {
  const { t } = useTranslation()
  const ai = useQuery({ queryKey: ['ai-status'], queryFn: () => api<{ consentedAt: string | null; canReadPhotos: boolean }>('/v1/me/ai'), staleTime: 60_000, retry: false }).data
  // Switched on for the shop by the platform; the free photos left this month (null: no limit).
  const status = useQuery({ queryKey: ['tag-photos'], queryFn: () => api<{ allowed: boolean; freeLeft: number | null }>('/v1/products/read-tag'), staleTime: 60_000, retry: false }).data
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  if (!ai?.canReadPhotos || !status?.allowed) return null

  async function read(picked: File) {
    setBusy(true)
    setMessage('')
    try {
      if (!ai?.consentedAt) await api('/v1/me/ai/consent', 'POST', { agree: true })
      const guess = await api<TagGuess>('/v1/products/read-tag', 'POST', { imageDataUrl: await shrinkPhoto(picked, 1600, 1_200_000, false) })
      onRead(guess)
      const { freeLeft, ...read } = guess
      setMessage([Object.values(read).some((v) => v != null) ? t('tagPhoto.filled') : t('tagPhoto.nothing'), freeLeft != null ? t('tagPhoto.freeLeft', { count: freeLeft }) : ''].filter(Boolean).join(' '))
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <input ref={file} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f) }} />
      <button type="button" disabled={busy} onClick={() => file.current?.click()} className={`min-h-12 w-full rounded-xl px-3 ${btn.outline}`}>
        {busy ? t('tagPhoto.reading') : `📷 ${t('tagPhoto.button')}`}
      </button>
      {!ai.consentedAt && !message && <p className="text-xs text-muted">{t('tagPhoto.consent')}</p>}
      {!message && status.freeLeft != null && <p className="text-xs text-muted">{t('tagPhoto.freeLeft', { count: status.freeLeft })}</p>}
      {message && <p role="status" className="text-sm font-semibold text-brand-deep">{message}</p>}
    </div>
  )
}
