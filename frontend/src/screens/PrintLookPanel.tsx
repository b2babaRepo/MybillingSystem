import { billNumberText, financialYear } from '../lib/billNumber'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useMemo, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { billAccents, billFormats, billParts, type BillFormat, type BillPart, type BillPrint, type BillView, type PrintTheme } from '../lib/types'

const BillPreview = lazy(() => import('./PrintScreen').then((module) => ({ default: module.BillPreview })))
import { shownError, shownDone } from '../lib/notify'
import { panFromGstin } from '../lib/states'

/** A picture shrunk on the phone to fit `max` px and kept as PNG (clear for logos and signatures, transparent where it was). */
async function shrink(file: File, max = 320): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const png = canvas.toDataURL('image/png')
  // A photo of a signature on paper can be large as PNG: WebP then, which stays small.
  return png.length * 0.75 < 55_000 ? png : canvas.toDataURL('image/webp', 0.85)
}

/**
 * How bills look on paper: the shop's logo, the owner's signature, a style and terms printed at the foot. Owner only.
 * Shows on every A4 bill and on the bill link customers open.
 */
export function PrintLookPanel() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const current = useQuery({ queryKey: ['print-look'], queryFn: () => api<BillPrint>('/v1/shop/print') })
  const shop = useQuery({ queryKey: ['print-look', 'shop'], queryFn: () => api<{ name: string; address?: string | null; gstin?: string | null; billPrefix?: string | null; shortBillNo?: boolean }>('/v1/shop') }).data
  if (!current.data) return null
  return <PrintLookForm shop={shop} initial={current.data} onSaved={() => { void queryClient.invalidateQueries({ queryKey: ['print-look'] }); void queryClient.invalidateQueries({ queryKey: ['print'] }) }} t={t} />
}

function PrintLookForm({ shop, initial, onSaved, t }: { shop?: { name: string; address?: string | null; gstin?: string | null; billPrefix?: string | null; shortBillNo?: boolean }; initial: BillPrint; onSaved: () => void; t: (key: string, values?: Record<string, unknown>) => string }) {
  const [logo, setLogo] = useState(initial.logo)
  const [signature, setSignature] = useState(initial.signature)
  const [theme, setTheme] = useState<PrintTheme>(initial.theme)
  const [terms, setTerms] = useState(initial.terms ?? '')
  const [format, setFormat] = useState<BillFormat>(initial.format ?? 'simple')
  const [upiQr, setUpiQr] = useState(initial.upiQr ?? true)
  const [stamp, setStamp] = useState(initial.stamp ?? true)
  const [pan, setPan] = useState(initial.pan ?? '')
  const [bisNo, setBisNo] = useState(initial.bisNo ?? '')
  const [fssaiNo, setFssaiNo] = useState(initial.fssaiNo ?? '')
  const [who, setWho] = useState({ phone: initial.phone ?? '', email: initial.email ?? '', bankName: initial.bankName ?? '', bankAccount: initial.bankAccount ?? '', bankIfsc: initial.bankIfsc ?? '' })
  const [billLanguage, setBillLanguage] = useState(initial.billLanguage ?? '')
  const [hide, setHide] = useState<BillPart[]>(initial.hide ?? [])
  const [accent, setAccent] = useState(initial.accent ?? '')
  const toggle = (part: BillPart, shown: boolean) => setHide((h) => (shown ? h.filter((x) => x !== part) : [...h, part]))
  const [message, setMessage] = useState('')

  const pick = (set: (v: string) => void) => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) set(await shrink(file))
  }

  async function save() {
    setMessage('')
    try {
      await api('/v1/shop/print', 'PUT', { logo, signature, theme, terms, format, upiQr, stamp, pan, bisNo, fssaiNo, billLanguage, hide, accent, ...who })
      setMessage(shownDone(t('printLook.saved')))
      onSaved()
    } catch (err) {
      setMessage(shownError(err))
    }
  }

  const picture = (label: string, value: string | null, set: (v: string | null) => void) => (
    <div className="flex items-center gap-3">
      <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-xl border border-dashed border-line bg-white">
        {value ? <img src={value} alt={label} className="max-h-14 max-w-22 object-contain" /> : <span className="text-xs text-muted">{t('printLook.none')}</span>}
      </div>
      <div className="flex flex-1 flex-wrap gap-2">
        <label className="flex min-h-11 cursor-pointer items-center rounded-xl border border-line bg-white px-3 text-sm font-semibold">
          {label}<input type="file" accept="image/*" className="sr-only" onChange={(e) => void pick((v) => set(v))(e)} />
        </label>
        {value && <button onClick={() => set(null)} className={`min-h-11 px-3 text-sm ${btn.dangerOutline}`}>{t('printLook.remove')}</button>}
      </div>
    </div>
  )

  // A made-up bill drawn with what is on this form, unsaved: every change shows at once.
  const sample = useMemo<BillView['bill']>(() => ({
    id: '00000000-0000-0000-0000-000000000000', customerId: null, total: 2950, paidAmount: 2000, onKhata: 950, paymentMode: 'cash', occurredAt: new Date().toISOString(),
    customerBalance: null, billNo: billNumberText(shop?.billPrefix ?? '', !!shop?.shortBillNo, financialYear(new Date()), 1), gstin: shop?.gstin ?? null, shopAddress: initial.address || shop?.address || t('billParts.sampleAddress'), buyerAddress: t('billParts.sampleBuyerAddress'),
    lines: [
      { productId: null, name: t('billParts.sampleItem1'), quantity: 2, unit: 'piece', unitPrice: 1000, amount: 2000, hsnCode: '7113', gstRate: shop?.gstin ? 3 : null },
      { productId: null, name: t('billParts.sampleItem2'), quantity: 1, unit: 'piece', unitPrice: 950, amount: 950, hsnCode: '7113', gstRate: shop?.gstin ? 3 : null },
    ],
    print: { logo, signature, theme, terms: terms || null, format, upiQr, stamp, upiId: initial.upiId, pan: pan || null, bisNo: bisNo || null, fssaiNo: fssaiNo || null, phone: who.phone || null, email: who.email || null, bankName: who.bankName || null, bankAccount: who.bankAccount || null, bankIfsc: who.bankIfsc || null, billLanguage: (billLanguage || null) as BillPrint['billLanguage'], hide, accent: accent || null },
  }) as BillView['bill'], [shop, initial.address, t, logo, signature, theme, terms, format, upiQr, stamp, initial.upiId, pan, bisNo, fssaiNo, who, billLanguage, hide, accent])

  return (
    <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <section className="flex flex-col gap-3 rounded-card bg-white p-4">
      <h2 className="text-lg font-bold">{t('printLook.title')}</h2>
      <p className="text-sm text-muted">{t('printLook.hint')}</p>
      {picture(t('printLook.logo'), logo, setLogo)}
      {picture(t('printLook.signature'), signature, setSignature)}
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-semibold text-muted">{t('printLook.theme')}</legend>
        {(['classic', 'modern', 'compact'] as const).map((k) => (
          <label key={k} className="flex min-h-11 items-center gap-2"><input type="radio" name="print-theme" checked={theme === k} onChange={() => setTheme(k)} className="h-5 w-5" />
            <span><b>{t(`printLook.themes.${k}`)}</b> <span className="text-sm text-muted">{t(`printLook.themeHint.${k}`)}</span></span></label>
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-semibold text-muted">{t('billFormat.label')}</legend>
        <p className="text-sm text-muted">{t('billFormat.defaultHint')}</p>
        {billFormats.map((k) => (
          <label key={k} className="flex min-h-11 items-center gap-2"><input type="radio" name="bill-format" checked={format === k} onChange={() => setFormat(k)} className="h-5 w-5" /><span><b>{t(`billFormat.${k}`)}</b> <span className="text-sm text-muted">{t(`billFormat.hint.${k}`)}</span></span></label>
        ))}
      </fieldset>
      <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('billLang.setting')}</span>
        <select value={billLanguage} onChange={(e) => setBillLanguage(e.target.value as typeof billLanguage)} className="h-11 w-full rounded-xl border border-line bg-white px-2">
          <option value="">{t('billLang.app')}</option><option value="en">English</option><option value="hi">हिंदी</option><option value="gu">ગુજરાતી</option>
        </select>
        <span className="mt-1 block text-sm text-muted">{t('billLang.settingHint')}</span></label>
      <h3 className="font-bold">{t('shopIds.title')}</h3>
      <p className="-mt-2 text-sm text-muted">{t('shopIds.hint')}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {([['phone', 60, '98765 43210', 'tel'], ['email', 120, 'shop@example.com', 'email'], ['bankName', 80, 'State Bank of India, Main Road', 'text'], ['bankAccount', 24, '12345678901', 'numeric'], ['bankIfsc', 11, 'SBIN0001234', 'text']] as const).map(([k, max, sample, keys]) => (
          <label key={k} className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t(`shopIds.${k}`)}</span>
            <input value={who[k]} maxLength={max} inputMode={keys} placeholder={sample} onChange={(e) => setWho({ ...who, [k]: k === 'bankIfsc' ? e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : e.target.value })} className="h-11 w-full rounded-xl border border-line bg-white px-3" /></label>
        ))}
        <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('shopIds.pan')}</span>
          <input value={pan} maxLength={10} onChange={(e) => setPan(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder={panFromGstin(shop?.gstin) ?? "ABCDE1234F"} className="h-11 w-full rounded-xl border border-line bg-white px-3 font-mono" /></label>
        <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('shopIds.bis')}</span>
          <input value={bisNo} maxLength={40} onChange={(e) => setBisNo(e.target.value)} placeholder="HM/C-1234567890" className="h-11 w-full rounded-xl border border-line bg-white px-3" /></label>
        <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('shopIds.fssai')}</span>
          <input value={fssaiNo} inputMode="numeric" maxLength={14} onChange={(e) => setFssaiNo(e.target.value.replace(/\D/g, ''))} placeholder="12224008000123" className="h-11 w-full rounded-xl border border-line bg-white px-3 font-mono" /></label>
      </div>
      <label className="flex min-h-11 items-start gap-2"><input type="checkbox" checked={upiQr} onChange={(e) => setUpiQr(e.target.checked)} className="mt-0.5 h-5 w-5" />
        <span><b>{t('upiDue.setting')}</b> <span className="block text-sm text-muted">{initial.upiId ? t('upiDue.settingHint', { upi: initial.upiId }) : t('upiDue.noUpi')}</span></span></label>
      <label className="flex min-h-11 items-start gap-2"><input type="checkbox" checked={stamp} onChange={(e) => setStamp(e.target.checked)} className="mt-0.5 h-5 w-5" />
        <span><b>{t('upiDue.stampSetting')}</b> <span className="block text-sm text-muted">{t('upiDue.stampHint')}</span></span></label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-muted">{t('printLook.terms')}</span>
        <textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={3} maxLength={400} placeholder={t('printLook.termsPlaceholder')}
          className="w-full rounded-[14px] border-[1.5px] border-line bg-white p-3 text-base outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" />
      </label>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-semibold text-muted">{t('billParts.title')}</legend>
        <p className="text-sm text-muted">{t('billParts.hint')}</p>
        <div className="grid gap-x-3 sm:grid-cols-2">
          {billParts.map((k) => (
            <label key={k} className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={!hide.includes(k)} onChange={(e) => toggle(k, e.target.checked)} className="h-5 w-5" />{t(`billParts.${k}`)}</label>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold text-muted">{t('billParts.colour')}</legend>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setAccent('')} aria-pressed={!accent} className={`min-h-11 rounded-xl border px-3 text-sm font-semibold ${!accent ? 'border-brand ring-2 ring-brand/30' : 'border-line'}`}>{t('billParts.ownColour')}</button>
          {billAccents.map((c) => (
            <button key={c} type="button" onClick={() => setAccent(c)} aria-label={c} aria-pressed={accent === c}
              className={`h-11 w-11 rounded-full border-2 ${accent === c ? 'border-black ring-2 ring-black/30' : 'border-white shadow'}`} style={{ background: c }} />
          ))}
          <label className="flex min-h-11 items-center gap-2 text-sm">{t('billParts.custom')}<input type="color" value={accent || '#0f766e'} onChange={(e) => setAccent(e.target.value)} className="h-11 w-14 cursor-pointer rounded-lg border border-line" /></label>
        </div>
      </fieldset>
      <Button onClick={() => void save()}>{t('save')}</Button>
      {message && <p role="status" className="text-sm font-semibold">{message}</p>}
    </section>
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 lg:sticky lg:top-20">
      <h2 className="text-lg font-bold">{t('billParts.preview')}</h2>
      <p className="text-sm text-muted">{t('billParts.previewHint')}</p>
      <div className="max-h-[75vh] overflow-auto rounded-xl border border-line">
        <Suspense fallback={<p className="p-4 text-muted">…</p>}>
          <BillPreview key={`${format}-${billLanguage}`} shopName={shop?.name ?? ''} bill={sample} customerName={t('billParts.sampleCustomer')} phone="98765 43210" designs />
        </Suspense>
      </div>
    </section>
    </div>
  )
}
