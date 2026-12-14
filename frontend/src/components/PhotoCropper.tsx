import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useBackToClose } from '../lib/backClose'

const FRAME = 280

/**
 * Choose the square part of a photo to keep (a category tile's picture): drag to move, the slider to zoom.
 * Hands back the square in the photo's own pixels.
 */
export function PhotoCropper({ file, onDone, onCancel }: { file: File; onDone: (crop: { x: number; y: number; side: number }) => void; onCancel: () => void }) {
  const { t } = useTranslation()
  useBackToClose(true, onCancel)
  const [url, setUrl] = useState('')
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  useEffect(() => {
    const made = URL.createObjectURL(file)
    // A local link to the picked photo, released when the screen closes.
    // oxlint-disable-next-line react/set-state-in-effect
    setUrl(made)
    return () => URL.revokeObjectURL(made)
  }, [file])

  // At zoom 1 the photo's short side fills the frame.
  const base = size ? FRAME / Math.min(size.w, size.h) : 1
  const scale = base * zoom
  const w = (size?.w ?? 0) * scale
  const h = (size?.h ?? 0) * scale
  const clamp = (p: { x: number; y: number }) => ({ x: Math.min(0, Math.max(FRAME - w, p.x)), y: Math.min(0, Math.max(FRAME - h, p.y)) })
  const at = clamp(pos)

  function zoomTo(next: number) {
    // Keep the frame's centre on the same spot of the photo.
    const ratio = next / zoom
    const c = FRAME / 2
    setPos({ x: c - (c - at.x) * ratio, y: c - (c - at.y) * ratio })
    setZoom(next)
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={t('crop.title')} className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-black/80 p-4 text-white">
      <p className="m-0 text-center text-[15px] font-semibold">{t('crop.hint')}</p>
      <div className="relative overflow-hidden rounded-2xl bg-black ring-2 ring-white" style={{ width: FRAME, height: FRAME, touchAction: 'none' }}
        onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: at.x, py: at.y } }}
        onPointerMove={(e) => { const d = drag.current; if (d) setPos({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }) }}
        onPointerUp={() => { drag.current = null; setPos(at) }}>
        {url && <img src={url} alt="" draggable={false} onLoad={(e) => {
          const img = e.currentTarget
          const s = { w: img.naturalWidth, h: img.naturalHeight }
          const b = FRAME / Math.min(s.w, s.h)
          setSize(s)
          setPos({ x: (FRAME - s.w * b) / 2, y: (FRAME - s.h * b) / 2 })
        }} className="absolute max-w-none select-none" style={{ left: at.x, top: at.y, width: w || undefined, height: h || undefined }} />}
      </div>
      <label className="flex w-[280px] items-center gap-2 text-sm">
        <span aria-hidden>−</span>
        <input type="range" min={1} max={4} step={0.05} value={zoom} onChange={(e) => zoomTo(Number(e.target.value))} aria-label={t('crop.zoom')} className="flex-1" />
        <span aria-hidden>+</span>
      </label>
      <div className="flex gap-3">
        <button onClick={onCancel} className="h-11 rounded-xl border border-white/60 px-5 font-semibold">{t('crop.cancel')}</button>
        <button disabled={!size} onClick={() => onDone({ x: -at.x / scale, y: -at.y / scale, side: FRAME / scale })} className="h-11 rounded-xl bg-white px-6 font-bold text-ink disabled:opacity-50">{t('crop.use')}</button>
      </div>
    </div>
  )
}
