import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './ui'
import { readGstin } from '../lib/gstin'
import { GST_STATES } from '../lib/states'
import { addCustomer } from '../lib/data'
import { enqueue } from '../lib/outbox'
import { phoneOk } from '../lib/phone'
import { uuidv7 } from '../lib/ids'
import { api } from '../lib/api'
import { shownError } from '../lib/notify'

/**
 * The full "new customer" form, as Marg and Busy ask for it: name and mobile first (all a walk-in needs), then GST and
 * address, contact and bank for a business customer. Works offline: the card goes to the server after the customer.
 */
interface Details { gstin: string | null; address: string | null; state: string | null; contactPerson: string | null; whatsApp: string | null; email: string | null; city: string | null; pincode: string | null; pan: string | null; bankName: string | null; bankAccount: string | null; bankIfsc: string | null; messageLanguage: string | null }

/**
 * With `edit`, the same form changes an existing customer's business details (owner, online): it loads what is saved,
 * leaves the name and mobile to "Correct name or phone", and saves the whole card at once.
 */
export function CustomerForm({ shopId, onSaved, onCancel, edit }: {
  shopId: string; onSaved: (id: string, name: string) => void; onCancel: () => void; edit?: { id: string; name: string; phone: string | null }
}) {
  const { t } = useTranslation()
  const [loaded, setLoaded] = useState(!edit)
  const [problem, setProblem] = useState('')
  const [f, setF] = useState({ name: edit?.name ?? '', phone: edit?.phone ?? '', contact: '', waSame: true, whatsapp: '', email: '', gstin: '', address: '', city: '', pincode: '', state: '', pan: '', bankName: '', bankAccount: '', ifsc: '', lang: '' })
  const [more, setMore] = useState(!!edit)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (!edit) return
    api<Details>(`/v1/customers/${edit.id}/details`).then((d) => {
      const s = (v: string | null) => v ?? ''
      setF((x) => ({ ...x, contact: s(d.contactPerson), waSame: !d.whatsApp, whatsapp: s(d.whatsApp), email: s(d.email), gstin: s(d.gstin), address: s(d.address), city: s(d.city),
        pincode: s(d.pincode), state: s(d.state), pan: s(d.pan), bankName: s(d.bankName), bankAccount: s(d.bankAccount), ifsc: s(d.bankIfsc), lang: s(d.messageLanguage) }))
      setLoaded(true)
    }).catch((e) => setProblem(shownError(e)))
  }, [edit?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof typeof f, upper = false, digits = false) => (e: { target: { value: string } }) =>
    setF({ ...f, [k]: digits ? e.target.value.replace(/\D/g, '') : upper ? e.target.value.toUpperCase() : e.target.value })

  const g = f.gstin.replace(/\s/g, '')
  const gst = g.length === 15 ? readGstin(g) : null
  const bad = {
    whatsapp: !f.waSame && !/^[6-9]\d{9}$/.test(f.whatsapp),
    phone: !edit && !phoneOk(f.phone),
    gstin: g !== '' && !gst?.ok,
    email: f.email.trim() !== '' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim()),
    pincode: f.pincode !== '' && !/^[1-9]\d{5}$/.test(f.pincode),
    pan: f.pan !== '' && !/^[A-Z]{5}\d{4}[A-Z]$/.test(f.pan),
    account: f.bankAccount !== '' && !/^\d{6,18}$/.test(f.bankAccount),
    ifsc: f.ifsc !== '' && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(f.ifsc),
  }
  const canSave = loaded && f.name.trim() !== '' && !Object.values(bad).some(Boolean) && !saving
  const anyCard = !f.waSame || [f.lang, f.contact, f.email, g, f.address, f.city, f.pincode, f.state, f.pan, f.bankName, f.bankAccount, f.ifsc].some((x) => x.trim() !== '')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!canSave) return
    setSaving(true)
    const card = { gstin: g || null, address: f.address, state: gst?.ok ? null : f.state, contactPerson: f.contact, whatsApp: f.waSame ? null : f.whatsapp, email: f.email, city: f.city, pincode: f.pincode, pan: gst?.ok ? null : f.pan, bankName: f.bankName, bankAccount: f.bankAccount, bankIfsc: f.ifsc, messageLanguage: f.lang || null }
    if (edit) {
      try {
        setProblem('')
        await api(`/v1/customers/${edit.id}/details`, 'PUT', card)
        onSaved(edit.id, edit.name)
      } catch (err) {
        setProblem(shownError(err))
      } finally {
        setSaving(false)
      }
      return
    }
    try {
      const name = f.name.trim()
      const id = await addCustomer(shopId, name, f.phone.trim())
      if (anyCard) {
        await enqueue({ id: uuidv7(), shopId, kind: 'customer', method: 'PUT', path: `/v1/customers/${id}/details`, label: `${name}: details`,
          body: card })
      }
      onSaved(id, name)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Group title={edit ? t('custForm.whatsapp', 'WhatsApp and messages') : t('custForm.basic', 'Customer details')}>
        {!edit && <Input label={t('customerName') + ' *'} value={f.name} onChange={set('name')} maxLength={120} required autoFocus />}
        {!edit && <Input label={t('phoneOptional')} value={f.phone} onChange={set('phone')} inputMode="tel" maxLength={14} error={bad.phone ? t('hwp2.badPhone') : ''} />}
        <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-[#effaf3] px-3 text-sm font-semibold text-[#166534] sm:col-span-2">
          <input type="checkbox" checked={f.waSame} onChange={(e) => setF({ ...f, waSame: e.target.checked })} className="h-5 w-5 accent-[#16a34a]" />
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.8.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg>
          {t('wa.same', 'This mobile number is on WhatsApp')}
        </label>
        {!f.waSame && <Input label={t('wa.number', 'WhatsApp number')} value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value.replace(/\D/g, '').slice(-10) })} inputMode="tel" maxLength={10} error={bad.whatsapp ? t('wa.bad', 'Enter a 10-digit WhatsApp number') : ''} />}
        <p className="text-xs text-muted sm:col-span-2">{t('wa.hint', 'Bills, reminders and messages will be sent on this WhatsApp number.')}</p>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="text-sm font-semibold">{t('wa.language', 'Message language')}</span>
          <select value={f.lang} onChange={(e) => setF({ ...f, lang: e.target.value })} className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-3 text-base outline-none focus:border-brand-line focus:ring-4 focus:ring-brand-line/10">
            <option value="">{t('wa.langShop', "Same as the shop's choice")}</option>
            <option value="en">English</option>
            <option value="hi">हिंदी</option>
            <option value="gu">ગુજરાતી</option>
          </select>
        </label>
      </Group>

      <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="flex min-h-11 items-center justify-between rounded-2xl bg-[#f4f8f7] px-4 text-left text-sm font-bold text-brand">
        {t('custForm.more', 'Business details: GST, address, contact, bank')}
        <span aria-hidden className={`transition ${more ? 'rotate-180' : ''}`}>▾</span>
      </button>

      {more && (
        <>
          <Group title={t('supForm.gst', 'GST and address')}>
            <Input label={t('supForm.gstin', 'GSTIN')} value={f.gstin} onChange={set('gstin', true)} maxLength={15} placeholder="27AAPFU0939F1ZV" className="font-mono uppercase"
              error={g.length > 0 && g.length < 15 ? t('supForm.gstShort', 'A GSTIN has 15 letters and numbers') : bad.gstin ? t('supForm.gstBad', 'This GSTIN is not valid: check it') : ''} />
            <Info label={t('supForm.regType', 'Registration')} value={g === '' ? t('supForm.unreg', 'Unregistered') : gst?.ok ? t('supForm.regular', 'Registered (regular)') : '—'} />
            {gst?.ok ? (
              <>
                <Info label={t('supForm.state', 'State (place of supply)')} value={gst.state ? `${gst.state} (${gst.stateCode})` : '—'} />
                <Info label={t('supForm.pan', 'PAN')} value={gst.pan ?? '—'} />
              </>
            ) : (
              <>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold text-muted">{t('supForm.state', 'State (place of supply)')}</span>
                  <select value={f.state} onChange={set('state')} className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-3 text-base outline-none focus:border-brand-line focus:ring-4 focus:ring-brand-line/10">
                    <option value="">{t('supForm.pickState', 'Choose state')}</option>
                    {Object.entries(GST_STATES).sort((a, b) => a[1].localeCompare(b[1])).map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
                  </select>
                </label>
                <Input label={t('supForm.pan', 'PAN')} value={f.pan} onChange={set('pan', true)} maxLength={10} placeholder="ABCDE1234F" className="font-mono uppercase" error={bad.pan ? t('supForm.panBad', 'A PAN looks like ABCDE1234F') : ''} />
              </>
            )}
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-sm font-semibold text-muted">{t('supForm.address', 'Address (shop no., street, city, PIN)')}</span>
              <textarea value={f.address} onChange={set('address')} maxLength={200} rows={2} className="w-full rounded-2xl border-[1.5px] border-line bg-white px-3 py-2 text-base outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" />
            </label>
            <Input label={t('supForm.city', 'City')} value={f.city} onChange={set('city')} maxLength={60} />
            <Input label={t('supForm.pincode', 'PIN code')} value={f.pincode} onChange={set('pincode', false, true)} inputMode="numeric" maxLength={6} error={bad.pincode ? t('supForm.pinBad', 'A PIN code has 6 digits') : ''} />
          </Group>

          <Group title={t('custForm.contact', 'Contact')}>
            <Input label={t('supForm.contact', 'Contact person')} value={f.contact} onChange={set('contact')} maxLength={80} />
            <Input label={t('supForm.email', 'Email')} value={f.email} onChange={set('email')} type="email" maxLength={120} error={bad.email ? t('supForm.emailBad', 'Enter a valid email address') : ''} />
          </Group>

          <Group title={t('custForm.bank', 'Bank details (for refunds by NEFT / RTGS)')}>
            <Input label={t('supForm.bankName', 'Bank name')} value={f.bankName} onChange={set('bankName')} maxLength={80} />
            <Input label={t('supForm.account', 'Account number')} value={f.bankAccount} onChange={set('bankAccount', false, true)} inputMode="numeric" maxLength={18} error={bad.account ? t('supForm.accountBad', 'An account number has 6 to 18 digits') : ''} />
            <Input label={t('supForm.ifsc', 'IFSC')} value={f.ifsc} onChange={set('ifsc', true)} maxLength={11} placeholder="SBIN0001234" className="font-mono uppercase" error={bad.ifsc ? t('supForm.ifscBad', 'An IFSC looks like SBIN0001234') : ''} />
          </Group>
        </>
      )}

      {problem && <p role="alert" className="rounded-xl bg-due-soft p-2 text-sm font-semibold text-due">{problem}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <Button type="button" tone="plain" onClick={onCancel} className="min-w-28">{t('supForm.cancel', 'Cancel')}</Button>
        <Button type="submit" busy={saving} disabled={!canSave} className="min-w-40">{t('save')}</Button>
      </div>
    </form>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-brand">{title}</legend>
      {children}
    </fieldset>
  )
}

function Input({ label, error, className = '', ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-muted">{label}</span>
      <input {...props} aria-invalid={!!error} className={`h-12 w-full rounded-2xl border-[1.5px] bg-white px-3 text-base outline-none transition focus:ring-4 ${error ? 'border-due focus:ring-due/10' : 'border-line focus:border-brand-line focus:ring-brand-line/10'} ${className}`} />
      {error && <span className="mt-1 block text-xs text-due">{error}</span>}
    </label>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col justify-center rounded-2xl bg-[#f4f8f7] px-3 py-2">
      <span className="text-xs font-semibold text-muted">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  )
}
