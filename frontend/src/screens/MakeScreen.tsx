import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { useProducts } from '../lib/products'
import { formatDateTime, formatRupees } from '../lib/format'

interface Line { productId: string; quantity: string }
interface Conversion { id: string; occurredAt: string; note: string | null; by: string; cost: number; used: { productId: string; name: string; quantity: number }[]; made: { productId: string; name: string; quantity: number; unitCost: number | null }[] }

/** Make / repack: use up some items to make others (sweets from sugar and besan, packets from a 50 kg bag); the cost carries over. */
export function MakeScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { products } = useProducts(shopId)
  const goods = products.filter((p) => !p.isService)
  const [used, setUsed] = useState<Line[]>([{ productId: '', quantity: '' }])
  const [made, setMade] = useState<Line[]>([{ productId: '', quantity: '' }])
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const list = useQuery({ queryKey: ['conversions'], queryFn: () => api<Conversion[]>('/v1/stock/conversions') })
  const clean = (ls: Line[]) => ls.filter((l) => l.productId && Number(l.quantity) > 0).map((l) => ({ productId: l.productId, quantity: Number(l.quantity) }))
  const cost = clean(used).reduce((n, l) => n + l.quantity * (goods.find((p) => p.id === l.productId)?.costPrice ?? 0), 0)
  const madeQty = clean(made).reduce((n, l) => n + l.quantity, 0)
  const save = useMutation({
    mutationFn: () => api<Conversion>('/v1/stock/conversions', 'POST', { id: crypto.randomUUID(), used: clean(used), made: clean(made), note: note.trim() || null }),
    onSuccess: () => {
      setUsed([{ productId: '', quantity: '' }]); setMade([{ productId: '', quantity: '' }]); setNote(''); setError('')
      void qc.invalidateQueries({ queryKey: ['conversions'] }); void qc.invalidateQueries({ queryKey: [shopId, 'products'] })
    },
    onError: (e: Error) => setError(e.message || t('error')),
  })

  const side = (title: string, lines: Line[], set: (l: Line[]) => void) => (
    <div className="flex flex-1 flex-col gap-2">
      <h2 className="font-bold">{title}</h2>
      {lines.map((l, i) => (
        <div key={i} className="flex gap-2">
          <select value={l.productId} onChange={(e) => set(lines.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)))} aria-label={t('make.item')} className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-2">
            <option value="">{t('make.pick')}</option>
            {goods.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.stock})</option>)}
          </select>
          <input inputMode="decimal" value={l.quantity} placeholder={t('make.qty')} aria-label={t('make.qty')} onChange={(e) => set(lines.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))} className="h-11 w-24 rounded-xl border border-line px-2" />
        </div>
      ))}
      <button onClick={() => set([...lines, { productId: '', quantity: '' }])} className="w-fit text-sm font-semibold text-brand">+ {t('make.addLine')}</button>
    </div>
  )

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
        <h1 className="text-lg font-bold">🏭 {t('make.title')}</h1>
        <p className="text-sm text-muted">{t('make.hint')}</p>
        <div className="flex flex-col gap-4 md:flex-row">
          {side(t('make.used'), used, setUsed)}
          <span aria-hidden className="self-center text-2xl text-muted">→</span>
          {side(t('make.made'), made, setMade)}
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={t('make.note')} className="h-11 rounded-xl border border-line px-3" />
        {cost > 0 && madeQty > 0 && <p className="text-sm">{t('make.costLine', { cost: formatRupees(cost), each: formatRupees(cost / madeQty) })}</p>}
        {error && <p className="text-sm text-due">{error}</p>}
        <button onClick={() => save.mutate()} disabled={save.isPending || clean(used).length === 0 || clean(made).length === 0} className="h-12 w-fit rounded-xl bg-brand px-6 font-semibold text-white disabled:opacity-50">{t('make.save')}</button>
      </section>
      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
        <h2 className="font-bold">{t('make.recent')}</h2>
        {list.data?.length === 0 && <p className="text-sm text-muted">{t('make.none')}</p>}
        <ul className="divide-y divide-[#edf2f1]">
          {(list.data ?? []).map((c) => (
            <li key={c.id} className="flex flex-col gap-0.5 py-2 text-sm">
              <span className="text-xs text-muted">{formatDateTime(c.occurredAt)} · {t('sl.byName', { name: c.by })}{c.cost > 0 ? ` · ${formatRupees(c.cost)}` : ''}{c.note ? ` · ${c.note}` : ''}</span>
              <span><span className="text-udhaar">{c.used.map((u) => `${u.name} ${u.quantity}`).join(', ')}</span> → <span className="font-semibold text-jama">{c.made.map((m) => `${m.name} ${m.quantity}`).join(', ')}</span></span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
