import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import type { JewelleryPiece } from '../lib/jewellery'
import { shownError } from '../lib/notify'
import { pieceArt, piecePhoto, savePiecePhoto } from '../lib/pieceArt'

/** The piece's own photo; without one the platform's picture of its category, else a drawing of its kind. */
export function PiecePicture({ shopId, piece, size = 'full', category }: { shopId: string; piece: JewelleryPiece; size?: 'full' | 'thumb'; category?: string }) {
  const photo = piecePhoto(shopId, piece, size) ?? category
  return <img src={photo ?? pieceArt(piece)} alt="" loading="lazy" decoding="async" className={photo ? 'pt-photo' : 'pt-art'} />
}

/** Add, change or remove the photo of a piece that is already saved. */
export function PiecePhotoButtons({ shopId, piece }: { shopId: string; piece: Pick<JewelleryPiece, 'id' | 'photoAt'> }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(work: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await work()
      await queryClient.invalidateQueries({ queryKey: [shopId, 'jewellery', 'pieces'] })
    } catch (e) {
      setError(shownError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void run(() => savePiecePhoto(piece.id, file))
      }} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={`min-h-11 rounded-xl px-4 text-sm ${btn.outline}`}>{busy ? '…' : t(piece.photoAt ? 'pieceShow.changePhoto' : 'pieceShow.addPhoto')}</button>
      {piece.photoAt && <button type="button" disabled={busy} onClick={() => void run(() => api(`/v1/jewellery/pieces/${piece.id}/photo`, 'DELETE'))} className={`min-h-11 px-2 text-sm ${btn.danger}`}>{t('pieceShow.removePhoto')}</button>}
      {error && <p className="w-full text-sm font-semibold text-due">{error}</p>}
    </div>
  )
}
