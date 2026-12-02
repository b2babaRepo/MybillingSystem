import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { billFile } from '../lib/billFile'
import { shownError } from '../lib/notify'

/**
 * A customer asks the shop for an item it doesn't list: a note and, if they like, a photo of the pack. It lands in
 * the shop's "Customers asked for" box; nothing is added to the shop's items until the owner does it.
 */
export function AskForItem({ slug, text }: { slug: string; text: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState(text)
  const [photo, setPhoto] = useState<string | null>(null)
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [message, setMessage] = useState('')
  if (state === 'sent') return <p role="status" className="text-sm font-semibold text-brand">{t('askItem.sent')}</p>
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-xl border border-brand px-4 font-semibold text-brand">{t('askItem.open')}</button>

  const send = async () => {
    setState('sending')
    setMessage('')
    try {
      await api(`/v1/store/${slug}/item-requests`, 'POST', { phone: phone.trim(), note: note.trim() || null, imageDataUrl: photo })
      setState('sent')
    } catch (e) {
      setMessage(shownError(e))
      setState('idle')
    }
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-2 text-left text-sm">
      <input aria-label={t('askItem.note')} placeholder={t('askItem.note')} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className="h-11 rounded-xl border border-line px-3" />
      <input aria-label={t('askItem.phone')} placeholder={t('askItem.phone')} value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value)} className="h-11 rounded-xl border border-line px-3" />
      <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-dashed border-line">
        {photo ? t('askItem.photoAdded') : t('askItem.photo')}
        <input type="file" accept="image/*" capture="environment" className="sr-only"
          onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { try { setPhoto(await billFile(f, t('upload.pdfTooBig'))) } catch (err) { setMessage(shownError(err)) } } }} />
      </label>
      <button type="button" disabled={state === 'sending' || phone.trim().length < 10 || (!note.trim() && !photo)} onClick={() => void send()}
        className="min-h-11 rounded-xl bg-brand font-bold text-white disabled:opacity-50">{t('askItem.send')}</button>
      {message && <p role="status" className="text-due">{message}</p>}
    </div>
  )
}
