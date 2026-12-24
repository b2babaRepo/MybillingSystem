import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { btn } from '../lib/buttonStyles'
import { choice } from '../lib/choice'
import { ownSheet, type LabelSheet, type OwnSize } from '../lib/labels'
import { shownError } from '../lib/notify'
import { navigate } from '../router'
import { OwnLabelSize } from './OwnLabelSize'

// The steps every tag page shares: an item's price tags and a jeweller's piece tags are made the same way.

/** One numbered step of the page. */
export function Step({ n, title, hint, children, className = '' }: { n: number; title: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 rounded-card bg-white p-4 shadow-sm ${className}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand font-bold text-white">{n}</span>
        <div className="min-w-0"><h2 className="text-lg leading-tight font-bold">{title}</h2>{hint && <p className="text-sm text-muted">{hint}</p>}</div>
      </div>
      {children}
    </section>
  )
}

/** What a paper looks like: a roll, a sheet with its stickers, or a ruler for another size. */
function PaperPicture({ sheet }: { sheet: LabelSheet | null }) {
  if (!sheet) return <svg aria-hidden="true" width="64" height="50" fill="none" stroke="currentColor" strokeWidth="2"><rect x="10" y="6" width="44" height="26" rx="3" /><path d="M10 42h44M10 38v8M54 38v8" /></svg>
  if (sheet.roll) return <svg aria-hidden="true" width="70" height="66" fill="none" stroke="currentColor" strokeWidth="2"><path d="M43 24v38H20V43" /><circle cx="24" cy="24" r="19" /><circle cx="24" cy="24" r="7" /><path d="M24 52h15" /></svg>
  const w = 42 / sheet.cols, h = 62 / sheet.rows
  return (
    <svg aria-hidden="true" width="50" height="70" fill="none" stroke="currentColor"><rect x="1" y="1" width="48" height="68" rx="2" strokeWidth="2" />
      {Array.from({ length: sheet.cols * sheet.rows }, (_, i) => <rect key={i} x={4 + (i % sheet.cols) * w} y={4 + Math.floor(i / sheet.cols) * h} width={w - 1.5} height={h - 1.5} strokeWidth="0.8" />)}
    </svg>
  )
}

/** Which sticker paper is in the printer: the common ones, the shop's own sizes, or a new size measured with a ruler. */
export function PaperStep({ n, shopId, common, sheet, onSheet, skip, onSkip, onError }: {
  n: number; shopId: string; common: LabelSheet[]; sheet: LabelSheet; onSheet: (sheet: LabelSheet) => void; skip: string; onSkip: (skip: string) => void; onError: (text: string) => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const own = useQuery({ queryKey: [shopId, 'label-sizes'], queryFn: () => api<OwnSize[]>('/v1/label-sizes'), retry: false }).data ?? []
  const [editing, setEditing] = useState<OwnSize | 'new' | null>(null)
  const mine = own.find((s) => s.id === sheet.id)
  const papers = [...common, ...own.map(ownSheet), ...(sheet.name && !mine ? [sheet] : [])]
  const paperTitle = (s: LabelSheet) => s.name ?? t(s.roll ? 'labels.make.rollName' : 'labels.make.a4Name')
  const paperSize = (s: LabelSheet) => (s.roll ? t('labels.make.rollSize', { w: s.w, h: s.h }) : t('labels.make.onSheet', { count: s.cols * s.rows, w: Math.round(s.w), h: Math.round(s.h) }))

  async function deleteSize(size: OwnSize) {
    if (!(await confirmAsk(t('labels.deleteAsk', { name: size.name })))) return
    try {
      await api(`/v1/label-sizes/${size.id}`, 'DELETE')
      onSheet(common[0])
    } catch (e) {
      onError(shownError(e))
    }
    await queryClient.invalidateQueries({ queryKey: [shopId, 'label-sizes'] })
  }

  return (
    <Step n={n} title={t('labels.make.step3')} hint={t('labels.make.step3Hint')}>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2" role="radiogroup" aria-label={t('labels.sheet')}>
        {papers.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={sheet.id === s.id} onClick={() => { onSheet(s); onSkip('0'); setEditing(null) }} className={choice(sheet.id === s.id)}>
            <span className="grid h-[74px] place-items-center text-brand"><PaperPicture sheet={s} /></span>
            <span className="max-w-full break-words">{paperTitle(s)}</span>
            <span className="text-xs font-normal text-muted">{paperSize(s)}</span>
          </button>
        ))}
        <button type="button" aria-expanded={editing === 'new'} onClick={() => setEditing('new')} className={`${choice(false)} border-dashed`}>
          <span className="grid h-[74px] place-items-center text-brand"><PaperPicture sheet={null} /></span>
          + {t('labels.make.ownNew')}
          <span className="text-xs font-normal text-muted">{t('labels.make.ownNote')}</span>
        </button>
      </div>
      {editing === null ? mine && (
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => setEditing(mine)} className={`min-h-11 ${btn.link}`}>{t('labels.editSize')}</button>
          <button type="button" onClick={() => void deleteSize(mine)} className={`min-h-11 ${btn.danger}`}>{t('labels.deleteSize')}</button>
        </div>
      ) : (
        <OwnLabelSize size={editing === 'new' ? null : editing} onCancel={() => setEditing(null)} onSaved={async (saved) => {
          onSheet(ownSheet(saved))
          setEditing(null)
          await queryClient.invalidateQueries({ queryKey: [shopId, 'label-sizes'] })
        }} />
      )}
      {sheet.cols * sheet.rows > 1 && (
        <label className="flex items-center justify-between gap-2 text-sm font-semibold">{t(sheet.roll ? 'labels.skipRow' : 'labels.skip')}
          <input value={skip} onChange={(e) => onSkip(e.target.value.replace(/\D/g, '').slice(0, 3))} onFocus={(e) => e.target.select()} inputMode="numeric" className="h-11 w-20 rounded-xl border border-line text-center" /></label>
      )}
    </Step>
  )
}

/** A jeweller's two kinds of tag: pieces with their own J- number, and price labels for everything else in the shop. */
export function TagKinds({ on }: { on: 'pieces' | 'items' }) {
  const { t } = useTranslation()
  return (
    <div className="mb-3 flex w-fit max-w-full gap-1 rounded-xl bg-white p-1 shadow-sm print:hidden">
      {([['pieces', '/jewellery/tags', 'tagPrint.kindPieces'], ['items', '/tags', 'tagPrint.kindItems']] as const).map(([key, to, label]) => (
        <button key={key} type="button" aria-pressed={on === key} onClick={() => on !== key && navigate(to)} className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${on === key ? 'bg-brand text-white' : 'text-muted'}`}>{t(label)}</button>
      ))}
    </div>
  )
}
