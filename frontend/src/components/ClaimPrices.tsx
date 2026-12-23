import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { parseClaimPrices } from '../lib/claimPriceImport'
import { useProducts } from '../lib/products'
import { formatRupees } from '../lib/format'
import { shownDone, shownError } from '../lib/notify'
import { ItemPicker } from './ItemPicker'
import { Button, Drawer, Field } from './ui'

interface ClaimPrice { productId: string; name: string; unit: string; code: string | null; dp: number | null; listPrice: number | null; marginPercent: number | null; margin: number | null; portalUom: string | null; portalFactor: number | null }

interface ImportLine { line: number; code: string | null; name: string | null; productId: string | null; productName: string | null; status: string; otherCompany: string | null }

interface ImportResult { lines: ImportLine[]; new: number; changed: number; same: number; skipped: number; saved: boolean }

const blank = { productId: '', text: '', code: '', dp: '', list: '', margin: '' }

/** Empty → null; "1,889.28" → 1889.28. */
const num = (text: string) => (text.trim() ? Number(text.replace(/,/g, '')) : null)

/**
 * A claim company's prices per item: its item code, DP, list price (ECP) and margin. Claims later count only these
 * items for this company. A price list from the company can be brought in at once: every line is checked first.
 */
export function ClaimPricesPanel({ shopId, supplierId, defaultMargin }: { shopId: string; supplierId: string; defaultMargin: number | null }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'suppliers', supplierId, 'claim-prices']
  const prices = useQuery({ queryKey: key, queryFn: () => api<ClaimPrice[]>(`/v1/suppliers/${supplierId}/claim-prices`) }).data ?? []
  const { products } = useProducts(shopId)
  const [form, setForm] = useState<typeof blank | null>(null)
  const [importing, setImporting] = useState(false)
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<ImportResult | null>(null)
  const [search, setSearch] = useState('')
  const [unitEdit, setUnitEdit] = useState<{ productId: string; uom: string; factor: string } | null>(null)
  const parsed = parseClaimPrices(text)
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })
  const saveUnit = async (productId: string) => {
    if (!unitEdit) return
    try {
      const factor = unitEdit.factor.trim() ? Number(unitEdit.factor) : null
      await api(`/v1/suppliers/${supplierId}/claim-prices/${productId}/portal-unit`, 'PUT', { portalUom: unitEdit.uom, portalFactor: factor })
      setUnitEdit(null)
      await refresh()
    } catch (error) {
      shownError(error)
    }
  }

  const edit = (p: ClaimPrice) => setForm({ productId: p.productId, text: p.name, code: p.code ?? '', dp: p.dp?.toString() ?? '', list: p.listPrice?.toString() ?? '', margin: p.marginPercent?.toString() ?? '' })
  const save = async (clear = false) => {
    try {
      await api(`/v1/suppliers/${supplierId}/claim-prices/${form!.productId}`, 'PUT',
        clear ? { code: null, dp: null, listPrice: null, marginPercent: null } : { code: form!.code.trim() || null, dp: num(form!.dp), listPrice: num(form!.list), marginPercent: num(form!.margin) })
      setForm(null)
      await refresh()
    } catch (error) {
      shownError(error)
    }
  }
  const check = async (saveIt: boolean) => {
    try {
      const result = await api<ImportResult>(`/v1/suppliers/${supplierId}/claim-prices/import`, 'POST', { rows: parsed.rows, save: saveIt })
      if (saveIt) {
        shownDone(t('claimPrices.imported', { added: result.new, changed: result.changed }))
        setImporting(false)
        setText('')
        setPreview(null)
        await refresh()
      } else {
        setPreview(result)
      }
    } catch (error) {
      shownError(error)
    }
  }
  const readFile = async (file: File) => {
    setText(await file.text())
    setPreview(null)
  }
  const shown = prices.filter((p) => `${p.name} ${p.code ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()))
  const formOk = form && form.productId && (num(form.dp) !== null || num(form.list) !== null)

  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{t('claimPrices.title')}</h2>
        <div className="flex gap-2">
          <button onClick={() => setForm({ ...blank })} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('claimPrices.add')}</button>
          <button onClick={() => setImporting(true)} className="min-h-11 rounded-xl bg-brand px-3 text-sm font-semibold text-white">{t('claimPrices.import')}</button>
        </div>
      </div>
      <p className="text-sm text-muted">{t('claimPrices.hint')} {defaultMargin !== null ? t('claimPrices.marginIs', { margin: defaultMargin }) : t('claimPrices.marginNotSet')}</p>
      {prices.length > 8 && <Field label={t('claimPrices.search')} value={search} onChange={(e) => setSearch(e.target.value)} />}
      {prices.length === 0 ? (
        <p className="text-sm text-muted">{t('claimPrices.none')}</p>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-line text-left text-muted"><th className="py-2">{t('claimPrices.item')}</th><th>{t('claimPrices.code')}</th><th className="text-right">{t('claimPrices.dp')}</th><th className="text-right">{t('claimPrices.list')}</th><th className="text-right">{t('claimPrices.margin')}</th><th>{t('claimPrices.portalUnit')}</th><th /></tr></thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.productId} className="border-b border-line/60">
                  <td className="py-2 font-semibold">{p.name}</td>
                  <td>{p.code ?? '–'}</td>
                  <td className="text-right">{p.dp !== null ? formatRupees(p.dp) : '–'}</td>
                  <td className="text-right">{p.listPrice !== null ? formatRupees(p.listPrice) : '–'}</td>
                  <td className="text-right">{p.margin !== null ? `${p.margin}%` : '–'}{p.marginPercent === null && p.margin !== null && <span className="text-xs text-muted"> *</span>}</td>
                  <td className="pl-2">
                    {unitEdit?.productId === p.productId ? (
                      <span className="flex items-center gap-1">
                        <input value={unitEdit.uom} maxLength={20} onChange={(e) => setUnitEdit({ ...unitEdit, uom: e.target.value })} aria-label={t('claimPrices.portalUom')} placeholder="CASE" className="h-9 w-16 rounded-lg border border-line px-1" />
                        =
                        <input value={unitEdit.factor} inputMode="decimal" onChange={(e) => setUnitEdit({ ...unitEdit, factor: e.target.value })} aria-label={t('claimPrices.portalFactor', { unit: p.unit })} className="h-9 w-12 rounded-lg border border-line px-1 text-right" />
                        <span className="text-xs text-muted">{p.unit}</span>
                        <button onClick={() => void saveUnit(p.productId)} className="min-h-9 px-1 font-semibold text-brand">{t('save')}</button>
                      </span>
                    ) : (
                      <button onClick={() => setUnitEdit({ productId: p.productId, uom: p.portalUom ?? '', factor: p.portalFactor?.toString() ?? '' })} className="min-h-9 text-left underline-offset-2 hover:underline"
                        title={t('claimPrices.portalUnitHint')}>
                        {p.portalUom ? t('claimPrices.portalUnitIs', { uom: p.portalUom, factor: p.portalFactor, unit: p.unit }) : <span className="text-muted">{t('claimPrices.sameUnit')}</span>}
                      </button>
                    )}
                  </td>
                  <td className="text-right"><button onClick={() => edit(p)} className="min-h-9 px-2 font-semibold text-brand">{t('claimPrices.edit')}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {prices.some((p) => p.marginPercent === null) && <p className="mt-1 text-xs text-muted">* {t('claimPrices.defaultNote')}</p>}
        </div>
      )}

      {form && (
        <Drawer title={t('claimPrices.formTitle')} onClose={() => setForm(null)}>
          <span className="text-sm font-medium text-muted">{t('claimPrices.item')}</span>
          <ItemPicker products={products.filter((p) => !p.isService)} text={form.text} placeholder={t('supplier2.itemSearch')}
            onText={(text) => setForm({ ...form, text, productId: products.find((p) => p.name.toLowerCase() === text.trim().toLowerCase())?.id ?? '' })}
            onPick={(p) => setForm({ ...form, text: p.name, productId: p.id })} />
          <Field label={t('claimPrices.code')} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={40} placeholder="HHTLEA1" />
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('claimPrices.dp')} value={form.dp} onChange={(e) => setForm({ ...form, dp: e.target.value })} inputMode="decimal" />
            <Field label={t('claimPrices.list')} value={form.list} onChange={(e) => setForm({ ...form, list: e.target.value })} inputMode="decimal" />
          </div>
          <Field label={t('claimPrices.marginOwn', { margin: defaultMargin ?? 0 })} value={form.margin} onChange={(e) => setForm({ ...form, margin: e.target.value })} inputMode="decimal" />
          <p className="text-sm text-muted">{t('claimPrices.gstNote')}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button disabled={!formOk} onClick={() => void save()}>{t('save')}</Button>
            <button onClick={() => setForm(null)} className="min-h-12 rounded-2xl border border-line font-semibold">{t('cancel')}</button>
          </div>
          {prices.some((p) => p.productId === form.productId) && (
            <button onClick={() => void save(true)} className="min-h-11 font-semibold text-due">{t('claimPrices.remove')}</button>
          )}
        </Drawer>
      )}

      {importing && (
        <Drawer title={t('claimPrices.import')} onClose={() => { setImporting(false); setPreview(null) }}>
          <p className="text-sm text-muted">{t('claimPrices.importHint')}</p>
          <input type="file" accept=".csv,text/csv,text/plain" aria-label={t('claimPrices.import')} className="text-sm"
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void readFile(file) }} />
          <textarea aria-label={t('claimPrices.paste')} placeholder={t('claimPrices.paste')} value={text} onChange={(e) => { setText(e.target.value); setPreview(null) }}
            rows={6} className="rounded-xl border border-line p-3 font-mono text-xs" />
          {text.trim() && <p className="text-sm">{t('claimPrices.read', { count: parsed.rows.length })}{parsed.errors.length > 0 ? ` · ${t('supplier2.importSkipped', { lines: parsed.errors.join(', ') })}` : ''}</p>}
          {!preview ? (
            <Button disabled={parsed.rows.length === 0} onClick={() => void check(false)}>{t('claimPrices.check')}</Button>
          ) : (
            <>
              <p className="text-sm font-semibold">{t('claimPrices.summary', { added: preview.new, changed: preview.changed, same: preview.same, skipped: preview.skipped })}</p>
              <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto text-sm">
                {preview.lines.map((l) => (
                  <li key={l.line} className={`rounded-lg px-2 py-1 ${['new', 'changed', 'same'].includes(l.status) ? 'bg-brand-soft/50' : 'bg-[#fde8ec]'}`}>
                    <b>{l.line}.</b> {l.code ? `${l.code} · ` : ''}{l.productName ?? l.name} — {t(`claimPrices.status.${l.status}`, { company: l.otherCompany ?? '' })}
                  </li>
                ))}
              </ul>
              <Button disabled={preview.new + preview.changed === 0} onClick={() => void check(true)}>{t('claimPrices.save', { count: preview.new + preview.changed })}</Button>
            </>
          )}
        </Drawer>
      )}
    </section>
  )
}
