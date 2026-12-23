import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { useProducts } from '../lib/products'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'
import { ItemPicker } from './ItemPicker'
import { Button, Drawer, Field } from './ui'

type RuleType = 'price_difference' | 'flat_percent' | 'per_unit' | 'free_goods'

interface Rule {
  id: string; name: string; type: RuleType; from: string | null; to: string | null; percent: number | null; perUnit: number | null
  buyQty: number | null; freeQty: number | null; productIds: string[]; productNames: string[]; stoppedOn: string | null; running: boolean
}

interface LineResult { type: RuleType; difference: number | null; claimedAmount: number | null; marginPercent: number | null; marginAmount: number | null; claim: number; freeQuantity: number | null }

interface TryResult { name: string; companyItem: boolean; dp: number | null; listPrice: number | null; margin: number; rules: { ruleId: string; ruleName: string; result: LineResult }[]; total: number }

const TYPES: RuleType[] = ['price_difference', 'flat_percent', 'per_unit', 'free_goods']

const blank = { id: '', name: '', type: 'price_difference' as RuleType, from: '', to: '', percent: '', perUnit: '', buy: '', free: '', items: [] as { id: string; name: string }[], pick: '' }

const num = (text: string) => (text.trim() ? Number(text.replace(/,/g, '')) : null)

/**
 * How a claim company pays back on sales: price support, % of sales, ₹ per unit, free goods. Each rule has its dates
 * and, if wanted, its own items. "Try a sale" shows what one sale would bring back, before any bill is made.
 */
export function ClaimRulesPanel({ shopId, supplierId }: { shopId: string; supplierId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'suppliers', supplierId, 'claim-rules']
  const rules = useQuery({ queryKey: key, queryFn: () => api<Rule[]>(`/v1/suppliers/${supplierId}/claim-rules`) }).data ?? []
  const { products } = useProducts(shopId)
  const [form, setForm] = useState<typeof blank | null>(null)
  const [trial, setTrial] = useState({ text: '', productId: '', rate: '', qty: '1' })
  const [tried, setTried] = useState<TryResult | null>(null)
  // The company's items: the same list (and cache) as the claim prices table.
  const companyItems = useQuery({ queryKey: [shopId, 'suppliers', supplierId, 'claim-prices'], queryFn: () => api<{ productId: string; name: string }[]>(`/v1/suppliers/${supplierId}/claim-prices`) }).data ?? []
  const items = companyItems.map((c) => ({ id: c.productId, name: c.name }))

  const describe = (r: Rule) => {
    const what = r.type === 'flat_percent' ? t('claimRules.d.flat_percent', { percent: r.percent })
      : r.type === 'per_unit' ? t('claimRules.d.per_unit', { amount: formatRupees(r.perUnit ?? 0) })
      : r.type === 'free_goods' ? t('claimRules.d.free_goods', { buy: r.buyQty, free: r.freeQty })
      : t('claimRules.d.price_difference')
    const when = r.from || r.to ? ` · ${r.from ?? '…'} → ${r.to ?? '…'}` : ''
    const on = r.productNames.length > 0 ? ` · ${t('claimRules.onItems', { count: r.productNames.length })}` : ` · ${t('claimRules.allItems')}`
    return what + when + on
  }
  const edit = (r: Rule) => setForm({ ...blank, id: r.id, name: r.name, type: r.type, from: r.from ?? '', to: r.to ?? '', percent: r.percent?.toString() ?? '', perUnit: r.perUnit?.toString() ?? '',
    buy: r.buyQty?.toString() ?? '', free: r.freeQty?.toString() ?? '', items: r.productIds.map((id, i) => ({ id, name: r.productNames[i] ?? '' })) })
  const save = async () => {
    try {
      await api(`/v1/suppliers/${supplierId}/claim-rules`, 'POST', {
        id: form!.id || crypto.randomUUID(), name: form!.name.trim(), type: form!.type, from: form!.from || null, to: form!.to || null,
        percent: num(form!.percent), perUnit: num(form!.perUnit), buyQty: num(form!.buy), freeQty: num(form!.free), productIds: form!.items.map((i) => i.id),
      })
      setForm(null)
      await queryClient.invalidateQueries({ queryKey: key })
    } catch (error) {
      shownError(error)
    }
  }
  const stop = async (r: Rule) => {
    try {
      await api(`/v1/suppliers/${supplierId}/claim-rules/${r.id}/stop`, 'POST', {})
      await queryClient.invalidateQueries({ queryKey: key })
    } catch (error) {
      shownError(error)
    }
  }
  const tryIt = async () => {
    try {
      setTried(await api<TryResult>(`/v1/suppliers/${supplierId}/claim-rules/try`, 'POST', { productId: trial.productId, rate: num(trial.rate), quantity: num(trial.qty) }))
    } catch (error) {
      shownError(error)
    }
  }
  const valuesOk = form && (form.type === 'price_difference' || (form.type === 'flat_percent' && num(form.percent)) || (form.type === 'per_unit' && num(form.perUnit))
    || (form.type === 'free_goods' && num(form.buy) && num(form.free)))

  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{t('claimRules.title')}</h2>
        <button onClick={() => setForm({ ...blank, name: t('claimRules.kinds.price_difference') })} className="min-h-11 rounded-xl bg-brand px-3 text-sm font-semibold text-white">{t('claimRules.add')}</button>
      </div>
      <p className="text-sm text-muted">{t('claimRules.hint')}</p>
      {rules.length === 0 ? <p className="text-sm text-muted">{t('claimRules.none')}</p> : (
        <ul className="flex flex-col gap-2">
          {rules.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold">{r.name} <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${r.running ? 'bg-brand-soft text-brand' : 'bg-line text-muted'}`}>{t(r.running ? 'claimRules.running' : r.stoppedOn ? 'claimRules.stopped' : 'claimRules.notNow')}</span></span>
                <span className="text-sm text-muted">{describe(r)}</span>
              </span>
              <span className="flex gap-1">
                <button onClick={() => edit(r)} className="min-h-9 px-2 font-semibold text-brand">{t('claimPrices.edit')}</button>
                {!r.stoppedOn && <button onClick={() => void stop(r)} className="min-h-9 px-2 font-semibold text-due">{t('claimRules.stop')}</button>}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Try a sale: what one sale brings back, worked out by the same formulas the claim will use. */}
      <div className="flex flex-col gap-2 rounded-xl bg-brand-soft/40 p-3">
        <span className="font-semibold">{t('claimRules.try')}</span>
        <ItemPicker products={items} text={trial.text} placeholder={t('supplier2.itemSearch')}
          onText={(text) => { setTried(null); setTrial({ ...trial, text, productId: items.find((p) => p.name.toLowerCase() === text.trim().toLowerCase())?.id ?? '' }) }}
          onPick={(p) => { setTried(null); setTrial({ ...trial, text: p.name, productId: p.id }) }} />
        <div className="grid grid-cols-2 gap-2">
          <Field label={t('claimRules.rate')} value={trial.rate} onChange={(e) => { setTried(null); setTrial({ ...trial, rate: e.target.value }) }} inputMode="decimal" />
          <Field label={t('claimRules.qty')} value={trial.qty} onChange={(e) => { setTried(null); setTrial({ ...trial, qty: e.target.value }) }} inputMode="decimal" />
        </div>
        <Button disabled={!trial.productId || !num(trial.rate) || !num(trial.qty)} onClick={() => void tryIt()}>{t('claimRules.work')}</Button>
        {tried && (
          <div role="status" className="flex flex-col gap-1 text-sm">
            {tried.rules.length === 0 ? <p>{t('claimRules.nothing')}</p> : tried.rules.map((x) => (
              <p key={x.ruleId}><b>{x.ruleName}:</b> {formatRupees(x.result.claim)}
                {x.result.type === 'price_difference' && <span className="text-muted"> · {t('claimRules.breakup', { dp: formatRupees(tried.dp ?? 0), list: formatRupees(tried.listPrice ?? 0), margin: tried.margin, marginAmount: formatRupees(x.result.marginAmount ?? 0) })}</span>}
                {x.result.type === 'free_goods' && <span className="text-muted"> · {t('claimRules.freeQty', { qty: x.result.freeQuantity })}</span>}
              </p>
            ))}
            <p className="text-base font-bold">{t('claimRules.total', { amount: formatRupees(tried.total) })}</p>
          </div>
        )}
      </div>

      {form && (
        <Drawer title={t(form.id ? 'claimRules.editTitle' : 'claimRules.add')} onClose={() => setForm(null)}>
          <div role="group" aria-label={t('claimRules.kind')} className="grid grid-cols-2 gap-2">
            {TYPES.map((type) => (
              <button key={type} type="button" disabled={!!form.id && form.type !== type} aria-pressed={form.type === type}
                onClick={() => setForm({ ...form, type, name: !form.name.trim() || TYPES.some((x) => form.name === t(`claimRules.kinds.${x}`)) ? t(`claimRules.kinds.${type}`) : form.name })}
                className={`min-h-12 rounded-xl px-2 text-sm font-semibold disabled:opacity-40 ${form.type === type ? 'border-2 border-brand bg-brand-soft text-brand' : 'border border-line bg-white'}`}>{t(`claimRules.kinds.${type}`)}</button>
            ))}
          </div>
          <p className="text-sm text-muted">{t(`claimRules.explain.${form.type}`)}</p>
          <Field label={t('claimRules.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
          {form.type === 'flat_percent' && <Field label={t('claimRules.percent')} value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value })} inputMode="decimal" />}
          {form.type === 'per_unit' && <Field label={t('claimRules.perUnit')} value={form.perUnit} onChange={(e) => setForm({ ...form, perUnit: e.target.value })} inputMode="decimal" />}
          {form.type === 'free_goods' && (
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('claimRules.buy')} value={form.buy} onChange={(e) => setForm({ ...form, buy: e.target.value })} inputMode="decimal" />
              <Field label={t('claimRules.free')} value={form.free} onChange={(e) => setForm({ ...form, free: e.target.value })} inputMode="decimal" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('claimRules.from')} type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} />
            <Field label={t('claimRules.to')} type="date" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
          </div>
          <span className="text-sm font-medium text-muted">{t('claimRules.which')}</span>
          {form.items.length === 0 ? <p className="text-sm">{t('claimRules.allItems')}</p> : (
            <ul className="flex flex-wrap gap-1">
              {form.items.map((i) => (
                <li key={i.id}><button onClick={() => setForm({ ...form, items: form.items.filter((x) => x.id !== i.id) })} className="min-h-9 rounded-full border border-line px-3 text-sm">{i.name} ✕</button></li>
              ))}
            </ul>
          )}
          <ItemPicker products={items.filter((i) => !form.items.some((x) => x.id === i.id))} text={form.pick} placeholder={t('claimRules.addItem')}
            onText={(pick) => setForm({ ...form, pick })} onPick={(p) => setForm({ ...form, pick: '', items: [...form.items, { id: p.id, name: p.name }] })} />
          {products.length > 0 && items.length === 0 && <p className="text-sm text-due">{t('claimRules.noItems')}</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button disabled={!valuesOk || form.name.trim().length < 2} onClick={() => void save()}>{t('save')}</Button>
            <button onClick={() => setForm(null)} className="min-h-12 rounded-2xl border border-line font-semibold">{t('cancel')}</button>
          </div>
        </Drawer>
      )}
    </section>
  )
}
