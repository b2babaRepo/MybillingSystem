import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, request } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { useAiUsage } from '../lib/billing'
import { formatRupees } from '../lib/format'
import { shrinkPhoto } from '../lib/images'
import { shownError } from '../lib/notify'
import type { Unit } from '../lib/types'
import { Sheet } from './ui'
import { VoiceButton } from './VoiceButton'
import { AiThumbs } from './AiThumbs'
import { compareRead, reportOutcome, type OutcomeLine } from '../lib/aiOutcome'

/** One line of the customer's list, matched to the shop's own item (its price is the shop's, never the AI's). */
interface CounterLine { said: string; productId: string | null; name: string; quantity: number; unit: Unit; price: number | null; confidence: 'high' | 'medium' | 'low'; choices: { id: string; name: string }[] }
interface CounterDraft { heard: string | null; lines: CounterLine[] }

/** A checked line, ready for the bill. */
export interface ListLine { productId: string; name: string; quantity: number; unit: Unit; unitPrice: number }

interface Row extends CounterLine { on: boolean }

/**
 * AI at the counter (the AI add-on): the cashier speaks the customer's list, types it, or photographs a handwritten
 * list or a WhatsApp chat. Each line comes back matched to the shop's item at its own price; doubtful lines are marked,
 * and lines with no item can be pointed at one of the suggestions. Nothing reaches the bill until "Add".
 */
export function CounterListSheet({ shopId, products, onAdd, onClose }: {
  shopId: string
  products: { id: string; name: string; unit: Unit; sellingPrice: number }[]
  onAdd: (lines: ListLine[]) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const usage = useAiUsage(shopId).data
  const ai = useQuery({ queryKey: ['ai-status'], queryFn: () => api<{ consentedAt: string | null; canReadPhotos: boolean; canHearVoice: boolean }>('/v1/me/ai'), staleTime: 60_000 }).data
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [heard, setHeard] = useState<string | null>(null)
  // As the AI matched them, to count what the cashier kept, changed or dropped when adding to the bill.
  const [readLines, setReadLines] = useState<OutcomeLine[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const show = (draft: CounterDraft) => {
    setHeard(draft.heard)
    setRows(draft.lines.map((l) => ({ ...l, on: l.productId !== null })))
    setReadLines(draft.lines.map((l, i) => ({ key: `${i}`, fields: { item: l.productId ?? '', quantity: l.quantity } })))
    if (draft.lines.length === 0) setMessage(t('counterAi.nothing'))
    void queryClient.invalidateQueries({ queryKey: [shopId, 'ai-usage'] })
  }

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setMessage(null)
    try {
      await action()
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  const agree = () => run(async () => {
    await request('/v1/me/ai/consent', 'POST', { agree: true })
    await queryClient.invalidateQueries({ queryKey: ['ai-status'] })
  })

  const readText = () => run(async () => show(await api<CounterDraft>('/v1/sales/ai-list', 'POST', { text: text.trim() })))
  const readPhoto = (file: File) => run(async () => {
    const imageDataUrl = await shrinkPhoto(file, 1500, 1_200_000, false)
    show(await api<CounterDraft>('/v1/sales/ai-list', 'POST', { imageDataUrl }))
  })

  const pick = (index: number, id: string) => {
    const p = products.find((x) => x.id === id)
    if (!p || !rows) return
    setRows(rows.map((r, i) => (i === index ? { ...r, productId: p.id, name: p.name, unit: p.unit, price: p.sellingPrice, on: true, confidence: 'medium' } : r)))
  }
  const set = (index: number, change: Partial<Row>) => rows && setRows(rows.map((r, i) => (i === index ? { ...r, ...change } : r)))
  const ready = (rows ?? []).filter((r) => r.on && r.productId && r.quantity > 0)

  return (
    <Sheet title={t('counterAi.title')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">{t('counterAi.hint')}</p>
        {usage && usage.allowance > 0 && <p className="text-xs font-semibold text-violet-800">✨ {t('counterAi.left', { count: usage.left })}</p>}

        {ai && !ai.consentedAt ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-warn-soft p-3 text-sm">
            <p className="font-bold">{t('expense.consentTitle')}</p>
            <p>{t('expense.consentVoice')} {t('expense.consentPhoto')}</p>
            <p className="text-muted">{t('expense.consentKeep')}</p>
            <button disabled={busy} onClick={() => void agree()} className={`h-12 rounded-xl ${btn.solid}`}>{t('expense.consentYes')}</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              {ai?.canHearVoice !== false && (
                <VoiceButton path="/v1/sales/ai-list/voice" label={t('ai.speak')} onError={setMessage} onBody={(body) => show(body as CounterDraft)} />
              )}
              <label className={`flex min-h-14 cursor-pointer items-center justify-center rounded-2xl font-bold ${btn.solid} ${busy ? 'opacity-50' : ''}`}>
                📷 {t('counterAi.photo')}
                <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy}
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void readPhoto(f) }} />
              </label>
            </div>
            <div className="flex gap-2">
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder={t('counterAi.type')} aria-label={t('counterAi.type')}
                className="h-12 min-w-0 flex-1 rounded-xl border border-line px-3" />
              <button disabled={busy || text.trim().length < 2} onClick={() => void readText()} className="h-12 rounded-xl border border-brand px-3 font-semibold text-brand disabled:opacity-50">
                {busy ? t('counterAi.reading') : t('counterAi.read')}
              </button>
            </div>
          </>
        )}

        {heard && <p className="rounded-lg bg-ground p-2 text-xs">{t('counterAi.heard', { text: heard })}</p>}

        {rows && rows.length > 0 && (
          <ul className="flex flex-col gap-2">
            {rows.map((r, i) => (
              <li key={i} className={`flex flex-col gap-1 rounded-xl border p-2 ${r.productId ? (r.confidence === 'high' ? 'border-line' : 'border-amber-400 bg-amber-50') : 'border-dashed border-red-300'}`}>
                <div className="flex items-center gap-2">
                  <input type="checkbox" className="h-5 w-5" checked={r.on} disabled={!r.productId} aria-label={r.name} onChange={(e) => set(i, { on: e.target.checked })} />
                  <span className="min-w-0 flex-1 font-semibold">{r.productId ? r.name : <span className="text-muted line-through">{r.name}</span>}</span>
                  <input value={r.quantity} inputMode="decimal" aria-label={t('quantity')} onChange={(e) => set(i, { quantity: Number(e.target.value.replace(/[^0-9.]/g, '')) || 0 })}
                    className="h-10 w-16 rounded-lg border border-line px-2 text-right" />
                  <span className="w-10 text-xs text-muted">{t(`units.${r.unit}`)}</span>
                  <span className="w-16 text-right text-sm">{r.price != null ? formatRupees(r.price * r.quantity) : '–'}</span>
                </div>
                <p className="text-xs text-muted">“{r.said}”{r.productId && r.confidence !== 'high' ? ` · ${t('counterAi.check')}` : ''}{!r.productId ? ` · ${t('counterAi.notFound')}` : ''}</p>
                {r.choices.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {r.choices.map((c) => (
                      <button key={c.id} onClick={() => pick(i, c.id)} className="min-h-9 rounded-lg border border-brand bg-white px-2 text-xs font-semibold text-brand">{c.name}</button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {rows && rows.length > 0 && <AiThumbs key={heard ?? rows.length} feature="counter" />}
        {message && <p role="status" className="rounded-lg bg-brand-soft p-2 text-sm">{message}</p>}

        {rows && ready.length > 0 && (
          <button onClick={() => {
            // A line the AI couldn't match but the cashier pointed at an item isn't held against it.
            reportOutcome('counter', compareRead(readLines, rows.flatMap((r, i) => (r.on && r.productId && r.quantity > 0
              ? [{ key: `${i}`, fields: { item: readLines[i]?.fields.item === '' ? '' : r.productId, quantity: r.quantity } }] : []))))
            onAdd(ready.map((r) => ({ productId: r.productId!, name: r.name, quantity: r.quantity, unit: r.unit, unitPrice: r.price ?? 0 }))); onClose() }}
            className={`h-12 rounded-xl ${btn.solid}`}>
            {t('counterAi.addAll', { count: ready.length })}
          </button>
        )}
      </div>
    </Sheet>
  )
}
