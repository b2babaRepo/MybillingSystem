import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { billFile } from '../lib/billFile'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'
import type { Unit } from '../lib/types'

/** A new item read off a pack or label photo by the server. Nothing is saved from it: it fills the add-item form. */
export interface LabelDraft {
  name: string; unit: Unit; mrp: number | null; barcode: string | null; hsnCode: string | null; gstRate: number | null; category: string | null; masterItemId: number | null
  composition: string | null; existing: { id: string; name: string }[]; sameBarcode: boolean
}

/**
 * "Fill from a label photo": the AI reads the pack (name, size, MRP, barcode) and the common list adds the category,
 * GST and HSN. The owner checks the form and sets the price. Shown only when photo reading is on for the shop.
 */
export function LabelPhoto({ onDraft }: { onDraft: (draft: LabelDraft) => void }) {
  const { t } = useTranslation()
  const ai = useQuery({ queryKey: ['ai-status'], queryFn: () => api<{ consentedAt: string | null; canReadPhotos: boolean }>('/v1/me/ai'), staleTime: 60_000 }).data
  const [reading, setReading] = useState(false)
  const [message, setMessage] = useState('')
  const [draft, setDraft] = useState<LabelDraft | null>(null)
  if (!ai?.canReadPhotos || !ai.consentedAt) return null

  const read = async (file: File) => {
    setReading(true)
    setMessage('')
    try {
      const d = await api<LabelDraft>('/v1/products/label-photo', 'POST', { imageDataUrl: await billFile(file, t('upload.pdfTooBig')) })
      setDraft(d)
      onDraft(d)
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setReading(false)
    }
  }

  return (
    <div className="flex flex-col gap-1 rounded-xl border border-dashed border-brand p-2 text-sm">
      <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-brand-soft font-semibold text-brand">
        {reading ? t('labelPhoto.reading') : t('labelPhoto.button')}
        <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={reading}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f) }} />
      </label>
      {draft && (
        <p className="text-xs text-muted">
          {t('labelPhoto.check')}
          {draft.mrp != null ? ` · MRP ${formatRupees(draft.mrp)}` : ''}
          {draft.composition ? ` · ${draft.composition}` : ''}
        </p>
      )}
      {draft && draft.existing.length > 0 && (
        <p className="rounded-lg bg-warn-soft p-2 text-xs font-semibold">
          {draft.sameBarcode ? t('labelPhoto.sameBarcode', { name: draft.existing[0].name }) : t('labelPhoto.similar', { names: draft.existing.map((x) => x.name).join(', ') })}
        </p>
      )}
      {message && <p role="status" className="text-xs text-due">{message}</p>}
    </div>
  )
}
