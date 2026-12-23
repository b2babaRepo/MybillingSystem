import { billNumberText, financialYear } from '../lib/billNumber'
import { GstinCheck } from '../components/GstinCheck'
import { LoyaltySlabs } from '../components/LoyaltySlabs'
import { isTrade } from '../lib/reports'
import { ThemePicker } from '../components/ThemePicker'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from '../router'
import { Button, Field } from '../components/ui'
import { api } from '../lib/api'
import { countsShelf } from '../lib/shelf'
import { buildReminder, DEFAULT_REMINDER, SHOP_TYPES, useShopSettings, type ShopSettings, type ShopType, sendsToSites, SERVICE_TYPES } from '../lib/reports'

/** The shop's name and place, its UPI ID, and the reminder wording, with a live preview. */
import { PrintLookPanel } from './PrintLookPanel'
import { PasscodesPanel } from './PasscodesPanel'
import { WhatsAppBusinessPanel } from './WhatsAppBusinessPanel'

import { StoreOrderSettings } from '../components/StoreOrderSettings'
import { ShopLocation } from '../components/ShopLocation'
import { SupportAccessCard } from '../components/SupportAccessCard'
import { notify, shownError, shownDone } from '../lib/notify'

export function SettingsScreen({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const settings = useShopSettings(shopId)
  if (!settings.data) return <p className="p-4 text-muted">…</p>
  return (
    <>
      <SettingsForm shopId={shopId} isOwner={isOwner} initial={settings.data} />
      <div className="flex flex-col gap-3 px-4 pb-6"><ThemePicker /><ShopLocation isOwner={isOwner} /><StoreOrderSettings shopId={shopId} isOwner={isOwner} />{isOwner && <SupportAccessCard shopId={shopId} />}</div>
    </>
  )
}

/**
 * The trades this shop has (only these show), set by the platform team. The owner asks for a change: the team sees
 * the request on the shop and assigns it.
 */
function ShopTrades({ shopId, isOwner, type, extra, requested }: { shopId: string; isOwner: boolean; type: ShopType; extra: ShopType[]; requested: ShopType[] | null }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const [main, setMain] = useState<ShopType>(type)
  const [others, setOthers] = useState<ShopType[]>(extra)
  const [busy, setBusy] = useState(false)
  const names = (list: ShopType[]) => list.map((x) => t(`shopType.${x}`)).join(', ')
  const refresh = () => queryClient.invalidateQueries({ queryKey: [shopId, 'settings'] })

  async function send() {
    setBusy(true)
    try {
      await api('/v1/shop/trades-request', 'POST', { types: [main, ...others.filter((x) => x !== main)] })
      notify.success(t('shopType.askSent'))
      setAsking(false)
      await refresh()
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  async function cancel() {
    setBusy(true)
    try { await api('/v1/shop/trades-request', 'DELETE'); await refresh() } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col gap-2 lg:col-span-2">
      <span className="text-sm font-medium text-muted">{t('shopType.label')}</span>
      <div className="flex flex-wrap gap-2">
        {[type, ...extra.filter((x) => x !== type)].map((x, i) => (
          <span key={x} className={`rounded-full px-3 py-1 text-sm font-semibold ${i === 0 ? 'bg-brand text-white' : 'bg-[#e3f2ee] text-brand-strong'}`}>{t(`shopType.${x}`)}</span>
        ))}
      </div>
      <p className="text-xs text-muted">{t('shopType.locked')}</p>
      {requested && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-warn-soft p-3 text-sm text-warn-ink">
          <span className="flex-1">{t('shopType.asked', { list: names(requested) })}</span>
          {isOwner && <Button tone="plain" disabled={busy} onClick={() => void cancel()}>{t('shopType.askCancel')}</Button>}
        </div>
      )}
      {isOwner && !asking && <Button tone="plain" className="self-start" onClick={() => { setMain(type); setOthers(extra); setAsking(true) }}>{t('shopType.ask')}</Button>}
      {isOwner && asking && (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-muted">{t('shopType.pickMain')}</span>
            <select value={main} onChange={(e) => setMain(e.target.value as ShopType)} className="h-12 rounded-xl border border-line bg-white px-3 text-lg">
              {SHOP_TYPES.map((x) => <option key={x} value={x}>{t(`shopType.${x}`)}</option>)}
            </select>
          </label>
          <span className="text-sm font-medium text-muted">{t('shopType.extra')}</span>
          <div className="grid grid-cols-2 gap-1 lg:grid-cols-4">
            {SHOP_TYPES.filter((x) => x !== main && x !== 'other').map((x) => (
              <label key={x} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={others.includes(x)} onChange={(e) => setOthers(e.target.checked ? [...others, x] : others.filter((y) => y !== x))} className="h-5 w-5" />
                {t(`shopType.${x}`)}
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <Button disabled={busy} onClick={() => void send()}>{t('shopType.askSend')}</Button>
            <Button tone="plain" onClick={() => setAsking(false)}>{t('cancel')}</Button>
          </div>
        </div>
      )}
    </div>
  )
}

function SettingsForm({ shopId, isOwner, initial }: { shopId: string; isOwner: boolean; initial: ShopSettings }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  // Set by the platform team only (the owner asks for a change): shown, never edited here.
  const extra = initial.extraTypes ?? []
  const [form, setForm] = useState({
    name: initial.name,
    area: initial.area ?? '',
    address: initial.address ?? '',
    upiId: initial.upiId ?? '',
    reminderTemplate: initial.reminderTemplate ?? '',
    type: initial.type ?? 'kirana',
    gstin: initial.gstin ?? '',
    gstComposition: initial.gstComposition ? 'yes' : '',
    deliversGoods: initial.deliversGoods ?? sendsToSites(initial.type ?? 'kirana') ? 'yes' : '',
    roundBills: initial.roundBills ? 'yes' : '',
    blockBelowStock: initial.blockBelowStock === false ? '' : 'yes',
    staffMaxDiscountPercent: String(initial.staffMaxDiscountPercent ?? 10),
    staffMaxWriteOff: String(initial.staffMaxWriteOff ?? 1000),
    exchangeSlipDays: String(initial.exchangeSlipDays ?? 90),
    exchangeSlipHelperMax: String(initial.exchangeSlipHelperMax ?? 5000),
    cashReceiptLimit: String(initial.cashReceiptLimit ?? 200000),
    panFrom: String(initial.panFrom ?? 200000),
    cashPayoutLimit: String(initial.cashPayoutLimit ?? 10000),
    girviState: initial.girviState ?? '',
    girviLicence: initial.girviLicence ?? '',
    girviMaxYearlyRate: initial.girviMaxYearlyRate != null ? String(initial.girviMaxYearlyRate) : '',
    girviNoticeDays: String(initial.girviNoticeDays ?? 15),
    contractorDiscountPercent: String(initial.contractorDiscountPercent ?? 0),
    dealerDiscountPercent: String(initial.dealerDiscountPercent ?? 0),
    billPrefix: initial.billPrefix ?? '',
    shortBillNo: !!initial.shortBillNo || !initial.billPrefix,
    billFields: [0, 1, 2, 3].map((i) => initial.billFields?.[i] ?? ''),
    scaleLabel: initial.scaleLabel ?? '',
    loyaltyEarnPer: initial.loyaltyEarnPer ? String(initial.loyaltyEarnPer) : '',
    loyaltyPointValue: String(initial.loyaltyPointValue ?? 1),
  })
  const [message, setMessage] = useState('')
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })
  const preview = buildReminder(form.reminderTemplate, { name: 'Suresh', amount: 1320, shop: form.name, upi: form.upiId.trim() || null })

  // The next bill's number: shown as it stands, sent only when the owner typed another.
  const [nextNumber, setNextNumber] = useState<string | null>(null)
  const upcoming = useQuery({ queryKey: [shopId, 'bills', 'next-number', ''], queryFn: () => api<{ billNo: string; number?: number }>('/v1/bills/next-number') }).data?.number
  const showNumber = Number(nextNumber) || upcoming || 1
  const year = financialYear(new Date())

  async function save() {
    setMessage('')
    try {
      const saved = await api<ShopSettings>('/v1/shop', 'PUT', { ...form, nextBillNumber: Number(nextNumber) && Number(nextNumber) !== upcoming ? Number(nextNumber) : null, gstComposition: !!form.gstComposition, deliversGoods: !!form.deliversGoods, roundBills: !!form.roundBills, blockBelowStock: !!form.blockBelowStock, staffMaxDiscountPercent: Number(form.staffMaxDiscountPercent) || 0, staffMaxWriteOff: Number(form.staffMaxWriteOff) || 0, exchangeSlipDays: Number(form.exchangeSlipDays) || 90, exchangeSlipHelperMax: Number(form.exchangeSlipHelperMax) || 0, cashReceiptLimit: Number(form.cashReceiptLimit) || 200000, panFrom: Number(form.panFrom) || 200000, cashPayoutLimit: Number(form.cashPayoutLimit) || 0, girviState: form.girviState, girviLicence: form.girviLicence, girviMaxYearlyRate: Number(form.girviMaxYearlyRate) || 0, girviNoticeDays: Number(form.girviNoticeDays) || 0, contractorDiscountPercent: Number(form.contractorDiscountPercent) || 0, dealerDiscountPercent: Number(form.dealerDiscountPercent) || 0, scaleLabel: form.scaleLabel.trim(), loyaltyEarnPer: Number(form.loyaltyEarnPer) || 0, loyaltyPointValue: Number(form.loyaltyPointValue) || 1, billPrefix: form.billPrefix.trim(), billFields: form.billFields.map((f) => f.trim()).filter(Boolean), extraTypes: extra.filter((x) => x !== form.type) })
      queryClient.setQueryData([shopId, 'settings'], saved)
      setNextNumber(null)
      void queryClient.invalidateQueries({ queryKey: [shopId, 'bills', 'next-number'] })
      setMessage(shownDone(t('settings.saved')))
    } catch (err) {
      setMessage(shownError(err))
    }
  }

  const [tab, setTab] = useState<'shop' | 'bills' | 'staff' | 'reminder' | 'print' | 'security' | 'whatsapp'>('shop')
  const icon = (d: string, size = 18) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
  const tabs = [
    { key: 'shop', label: t('set3.shop') },
    { key: 'bills', label: t('set3.bills') },
    { key: 'staff', label: t('set3.staff') },
    { key: 'reminder', label: t('set3.reminder') },
    ...(isOwner ? [{ key: 'print', label: t('set3.print') }, { key: 'security', label: t('set3.security') }, { key: 'whatsapp', label: 'WhatsApp' }] : []),
  ] as { key: typeof tab; label: string }[]
  const formTab = tab === 'shop' || tab === 'bills' || tab === 'staff' || tab === 'reminder'
  const shortcuts = isOwner ? [
    { to: '/settings/staff', label: t('staff.title'), d: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a7 7 0 0114 0v1M17 3a4 4 0 010 8M22 21v-1a7 7 0 00-4-6', tone: 'bg-[#e8effd] text-[#1d4ed8] hover:bg-[#dbe5fc]' },
    { to: '/backup', label: t('backup.title'), d: 'M7 18a5 5 0 01-.5-10 6 6 0 0111.5 1.5A4 4 0 0117 18zM12 10v6M9.5 13.5L12 16l2.5-2.5', tone: 'bg-[#e3f2ee] text-brand-strong hover:bg-[#d2ebe4]' },
    { to: '/plan', label: t('set3.plan'), d: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z', tone: 'bg-[#fdf1e3] text-[#a1460a] hover:bg-[#fbe6cc]' },
    { to: '/store', label: t('menu.store'), d: 'M4 9l1-5h14l1 5M4 9h16v11H4zM9 20v-6h6v6', tone: 'bg-[#f1eafd] text-[#6d28d9] hover:bg-[#e7dcfb]' },
    // Where the owner is signed in, and who in the shop changed what.
    { to: '/settings/security', label: t('security.title'), d: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', tone: 'bg-[#e3f2ee] text-brand-strong hover:bg-[#d2ebe4]' },
    // Help asked of the Apna Kaarobar team, payments being checked, and how each stands.
    { to: '/settings/requests', label: t('myRequests.title'), d: 'M4 4h16v12H5.2L4 17.2zM8 9h8M8 12h5', tone: 'bg-[#e8effd] text-[#1d4ed8] hover:bg-[#dbe5fc]' },
    // Every time the Apna Kaarobar team opened or changed this shop, and why.
    { to: '/settings/admin-access', label: t('adminAccess.link'), d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z', tone: 'bg-[#fdecec] text-[#b42318] hover:bg-[#fbdcdc]' },
  ] : []

  return (
    <div className="flex flex-col gap-3 p-4">
      {!isOwner && <p className="rounded-xl bg-warn-soft p-3 text-warn-ink">{t('settings.ownerOnly')}</p>}

      {/* The shop at a glance, then the jobs that live on their own pages. */}
      <section className="flex flex-col gap-4 rounded-card bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">{icon('M4 9l1-5h14l1 5M4 9h16v11H4zM9 20v-6h6v6', 26)}</span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-2xl font-extrabold">{form.name || '…'}</span>
            <span className="flex flex-wrap gap-1.5 text-xs font-semibold">
              <span className="rounded-full bg-[#e3f2ee] px-2.5 py-0.5 text-brand-strong">{t(`shopType.${form.type}`)}</span>
              {form.gstin.trim() && <span className="rounded-full bg-[#e8effd] px-2.5 py-0.5 text-[#1d4ed8]">GSTIN {form.gstin.trim()}</span>}
              {form.upiId.trim() && <span className="rounded-full bg-[#f1eafd] px-2.5 py-0.5 text-[#6d28d9]">UPI {form.upiId.trim()}</span>}
            </span>
          </span>
        </div>
        {shortcuts.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {shortcuts.map((x) => (
              <button key={x.to} onClick={() => navigate(x.to)} className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl px-3 text-left text-sm font-bold transition active:scale-[0.98] ${x.tone}`}>
                <span aria-hidden className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-white">{icon(x.d)}</span>
                <span className="leading-tight">{x.label}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <div role="tablist" aria-label={t('settings.link')} className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 [scrollbar-width:none]">
        {tabs.map((x) => (
          <button key={x.key} role="tab" aria-selected={tab === x.key} onClick={() => setTab(x.key)}
            className={`min-h-12 shrink-0 border-b-[3px] px-3 text-sm whitespace-nowrap ${tab === x.key ? 'border-brand font-bold text-brand' : 'border-transparent font-semibold text-muted hover:text-ink'}`}>{x.label}</button>
        ))}
      </div>

      {formTab && (
        <fieldset disabled={!isOwner} className="flex flex-col gap-4 rounded-card bg-white p-4 shadow-sm lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6 lg:p-6 lg:[&>fieldset]:col-span-2">
          {tab === 'shop' && <>
        <Field label={t('settings.shopName')} value={form.name} onChange={set('name')} />
        <ShopTrades shopId={shopId} isOwner={isOwner} type={form.type as ShopType} extra={extra} requested={initial.requestedTypes ?? null} />
        <Field label={t('settings.gstin')} value={form.gstin} onChange={set('gstin')} maxLength={15} autoCapitalize="characters" placeholder="08ABCDE1234F1Z0" />
        <GstinCheck gstin={form.gstin} />
        {form.gstin.trim() && (
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={!!form.gstComposition} onChange={(e) => setForm({ ...form, gstComposition: e.target.checked ? 'yes' : '' })} className="h-5 w-5" />
            <span>{t('settings.composition')}</span></label>
        )}
        {!SERVICE_TYPES.includes(form.type as ShopType) && (
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={!!form.deliversGoods} onChange={(e) => setForm({ ...form, deliversGoods: e.target.checked ? 'yes' : '' })} className="h-5 w-5" />
            <span>{t('settings.delivers')}</span></label>
        )}
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={!!form.roundBills} onChange={(e) => setForm({ ...form, roundBills: e.target.checked ? 'yes' : '' })} className="h-5 w-5" />
          <span>{t('settings.roundBills')}</span></label>
        {countsShelf(form.type as ShopType) && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={!!form.blockBelowStock} onChange={(e) => setForm({ ...form, blockBelowStock: e.target.checked ? 'yes' : '' })} className="h-5 w-5" />
          <span>{t('stockBlock.setting')}</span></label>}
        <Field label={t('settings.area')} value={form.area} onChange={set('area')} />
        <Field label={t('settings.address')} value={form.address} onChange={set('address')} />
        <div>
          <Field label={t('settings.upi')} value={form.upiId} onChange={set('upiId')} autoCapitalize="none" inputMode="email" />
          <p className="mt-1 text-sm text-muted">{t('settings.upiHint')}</p>
        </div>
          </>}
          {tab === 'bills' && <>
        <div className="flex flex-col gap-2 rounded-2xl border border-line p-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-muted">{t('billSetup.prefix')}</span>
              <input value={form.billPrefix} onChange={(e) => setForm({ ...form, billPrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3), shortBillNo: true })} maxLength={3} placeholder={initial.shortName ?? 'GE'}
                className="h-12 w-24 rounded-xl border border-line bg-white px-3 text-lg font-bold uppercase outline-none focus:border-brand-line" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-muted">{t('billSetup.next')}</span>
              <input value={nextNumber ?? String(upcoming ?? '')} onChange={(e) => setNextNumber(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" disabled={upcoming === undefined}
                className="h-12 w-28 rounded-xl border border-line bg-white px-3 text-lg font-bold tabular-nums outline-none focus:border-brand-line" />
            </label>
            {initial.shortName && (!form.billPrefix || !form.shortBillNo) && (
              <button type="button" onClick={() => setForm({ ...form, billPrefix: form.billPrefix || initial.shortName!, shortBillNo: true })} className="h-12 rounded-xl border border-brand-line px-4 text-sm font-semibold text-brand-ink">
                {t('billSetup.use', { no: billNumberText(form.billPrefix || initial.shortName, true, year, showNumber) })}
              </button>
            )}
          </div>
          <p className="text-sm" aria-live="polite">{t('billSetup.looksLike', { no: billNumberText(form.billPrefix, form.shortBillNo, year, showNumber) })}</p>
          {nextNumber && upcoming !== undefined && Number(nextNumber) < upcoming && <p className="text-sm font-semibold text-red-800">{t('billSetup.tooLow', { number: upcoming })}</p>}
          <p className="text-xs text-muted">{t('billSetup.prefixHint')}</p>
          <span className="text-sm font-semibold text-muted">{t('billSetup.fields')}</span>
          <div className="grid grid-cols-2 gap-2">
            {form.billFields.map((f, i) => (
              <input key={i} value={f} maxLength={30} aria-label={`${t('billSetup.fields')} ${i + 1}`} placeholder={t(`billSetup.example${i}`)}
                onChange={(e) => setForm({ ...form, billFields: form.billFields.map((x, j) => (j === i ? e.target.value : x)) })}
                className="h-11 rounded-xl border border-line bg-white px-3 outline-none focus:border-brand-line" />
            ))}
          </div>
          <p className="text-xs text-muted">{t('billSetup.fieldsHint')}</p>
        </div>
        <div className="flex flex-col gap-2 rounded-2xl border border-line p-3">
          <span className="text-sm font-semibold text-muted">{t('billSetup.scale')}</span>
          <div className="flex flex-wrap gap-2">
            {([['', 'scaleOff'], ['21PPPPPWWWWWC', 'scaleWeight'], ['21PPPPPRRRRRC', 'scalePrice']] as const).map(([layout, key]) => (
              <button key={key} type="button" onClick={() => setForm({ ...form, scaleLabel: layout })} aria-pressed={form.scaleLabel === layout}
                className={`min-h-11 rounded-xl border-2 px-3 text-sm font-semibold ${form.scaleLabel === layout ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line'}`}>{t(`billSetup.${key}`)}</button>
            ))}
          </div>
          {form.scaleLabel && <label className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">{t('billSetup.scaleOwn')}</span>
            <input value={form.scaleLabel} onChange={(e) => setForm({ ...form, scaleLabel: e.target.value.replace(/[^0-9xPWRC]/g, '').slice(0, 13) })} maxLength={13}
              className="h-11 w-48 rounded-xl border border-line bg-white px-3 font-mono outline-none focus:border-brand-line" />
          </label>}
          <p className="text-xs text-muted">{t('billSetup.scaleHint')}</p>
        </div>
        <div className="flex flex-col gap-2 rounded-2xl border border-line p-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-sm"><span className="font-semibold text-muted">{t('points.earnPer')}</span>
              <input value={form.loyaltyEarnPer} onChange={(e) => setForm({ ...form, loyaltyEarnPer: e.target.value.replace(/[^\d.]/g, '') })} inputMode="decimal" placeholder="100" className="h-11 rounded-xl border border-line bg-white px-3" /></label>
            <label className="flex flex-col gap-1 text-sm"><span className="font-semibold text-muted">{t('points.pointValue')}</span>
              <input value={form.loyaltyPointValue} onChange={(e) => setForm({ ...form, loyaltyPointValue: e.target.value.replace(/[^\d.]/g, '') })} inputMode="decimal" className="h-11 rounded-xl border border-line bg-white px-3" /></label>
          </div>
          <p className="text-xs text-muted">{t('points.hint')}</p>
          {initial.loyaltyEarnPer ? <LoyaltySlabs /> : null}
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">{t('slip.daysLabel')}</span>
          <input value={form.exchangeSlipDays} onChange={(e) => setForm({ ...form, exchangeSlipDays: e.target.value })} inputMode="numeric" className="h-12 w-28 rounded-xl border border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /> {t('slip.days')}
          <span className="mt-1 block text-xs text-muted">{t('slip.daysHint')}</span>
        </label>
          </>}
          {tab === 'staff' && <>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">{t('discount.limitLabel')}</span>
          <input value={form.staffMaxDiscountPercent} onChange={(e) => setForm({ ...form, staffMaxDiscountPercent: e.target.value })} inputMode="decimal" className="h-12 w-28 rounded-xl border border-line px-3 text-lg bg-white outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /> %
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">{t('sl.writeOff')}</span>
          ₹ <input value={form.staffMaxWriteOff} onChange={(e) => setForm({ ...form, staffMaxWriteOff: e.target.value })} inputMode="decimal" className="h-12 w-32 rounded-xl border border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" />
          <span className="mt-1 block text-xs text-muted">{t('sl.writeOffHint')}</span>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">{t('slip.helperMax')}</span>
          ₹ <input value={form.exchangeSlipHelperMax} onChange={(e) => setForm({ ...form, exchangeSlipHelperMax: e.target.value })} inputMode="decimal" className="h-12 w-32 rounded-xl border border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" />
          <span className="mt-1 block text-xs text-muted">{t('slip.helperMaxHint')}</span>
        </label>
        {(form.type === 'jewellery' || extra.includes('jewellery' as ShopType)) && (
          <fieldset className="flex flex-col gap-3 rounded-xl border border-line p-3">
            <legend className="px-1 text-sm font-bold">{t('jwl6.cashRules')}</legend>
            <p className="text-xs text-muted">{t('jwl6.cashRulesHint')}</p>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('jwl6.cashReceiptLimit')}</span>
              ₹ <input value={form.cashReceiptLimit} onChange={(e) => setForm({ ...form, cashReceiptLimit: e.target.value })} inputMode="decimal" className="h-12 w-36 rounded-xl border border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('jwl6.panFrom')}</span>
              ₹ <input value={form.panFrom} onChange={(e) => setForm({ ...form, panFrom: e.target.value })} inputMode="decimal" className="h-12 w-36 rounded-xl border border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('jwl6.cashPayoutLimit')}</span>
              ₹ <input value={form.cashPayoutLimit} onChange={(e) => setForm({ ...form, cashPayoutLimit: e.target.value })} inputMode="decimal" className="h-12 w-36 rounded-xl border border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /></label>
          </fieldset>
        )}
        {(form.type === 'jewellery' || extra.includes('jewellery' as ShopType)) && (
          <fieldset className="flex flex-col gap-3 rounded-xl border border-line p-3">
            <legend className="px-1 text-sm font-bold">{t('jwl7.title')}</legend>
            <p className="text-xs text-muted">{t('jwl7.hint')}</p>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('jwl7.state')}</span>
              <select value={form.girviState} onChange={(e) => setForm({ ...form, girviState: e.target.value })} className="h-12 rounded-xl border border-line bg-white px-3">
                <option value="">{t('jwl7.noState')}</option>
                <option value="gujarat">Gujarat · Gujarat Money-Lenders Act, 2011</option>
              </select></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('jwl7.licence')}</span>
              <input value={form.girviLicence} onChange={(e) => setForm({ ...form, girviLicence: e.target.value })} maxLength={60} className="h-12 w-full max-w-sm rounded-xl border border-line bg-white px-3" /></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('jwl7.cap')}</span>
              <input value={form.girviMaxYearlyRate} onChange={(e) => setForm({ ...form, girviMaxYearlyRate: e.target.value })} inputMode="decimal" placeholder={t('jwl7.capNone')} className="h-12 w-36 rounded-xl border border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /> %
              <span className="mt-1 block text-xs text-muted">{t('jwl7.capHint')}</span></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('jwl7.notice')}</span>
              <input value={form.girviNoticeDays} onChange={(e) => setForm({ ...form, girviNoticeDays: e.target.value })} inputMode="numeric" className="h-12 w-36 rounded-xl border border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /> {t('slip.days')}</label>
          </fieldset>
        )}
        {isTrade([form.type as ShopType, ...extra]) && (
          <fieldset className="flex flex-col gap-3 rounded-xl border border-line p-3">
            <legend className="px-1 text-sm font-bold">{t('hwp4.groupsTitle')}</legend>
            <p className="text-xs text-muted">{t('hwp4.groupsHint')}</p>
            {(['contractor', 'dealer'] as const).map((g) => (
              <label key={g} className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t(`hwp4.${g}Off`)}</span>
                <input value={form[`${g}DiscountPercent`]} onChange={(e) => setForm({ ...form, [`${g}DiscountPercent`]: e.target.value.replace(/[^\d.]/g, '') })} inputMode="decimal"
                  className="h-12 w-36 rounded-xl border border-line bg-white px-3 text-lg outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" /> %</label>
            ))}
          </fieldset>
        )}
          </>}
          {tab === 'reminder' && <>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">{t('settings.template')}</span>
          <textarea value={form.reminderTemplate} onChange={set('reminderTemplate')} rows={4} maxLength={500} placeholder={DEFAULT_REMINDER}
            className="w-full rounded-[14px] border-[1.5px] border-line p-3 text-base bg-white outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" />
          <span className="mt-1 block text-sm text-muted">{t('settings.templateHint')}</span>
        </label>
        <div>
          <span className="mb-1 block text-sm font-semibold text-muted">{t('settings.preview')}</span>
          <p className="rounded-2xl rounded-br-sm bg-[#dcf8c6] p-3 text-[15px] whitespace-pre-line">{preview}</p>
        </div>
          </>}
          {isOwner && (
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4 lg:col-span-2">
              <Button className="px-10" onClick={save} disabled={!form.name.trim()}>{t('save')}</Button>
              {message && <p role="status" className="text-sm font-semibold text-brand-deep">{message}</p>}
            </div>
          )}
        </fieldset>
      )}
      {tab === 'print' && isOwner && <PrintLookPanel />}
      {tab === 'security' && isOwner && <PasscodesPanel />}
      {tab === 'whatsapp' && isOwner && <WhatsAppBusinessPanel />}
    </div>
  )
}
