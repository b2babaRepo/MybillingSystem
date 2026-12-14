import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './ui'
import { api } from '../lib/api'
import { readGstin } from '../lib/gstin'
import { GST_STATES } from '../lib/states'
import { shownDone, shownError } from '../lib/notify'

/**
 * The full "new supplier" form, as Marg and Busy ask for it: who they are, GST and address, credit terms and the
 * opening balance. Opens beside the supplier list on a computer, on its own on a phone.
 */
export function SupplierForm({ pharmacy, onSaved, onCancel }: { pharmacy: boolean; onSaved: (id: string) => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [f, setF] = useState({ name: '', phone: '', gstin: '', address: '', days: '', limit: '', opening: '', openingSide: 'we' as 'we' | 'they', asOf: '', licence: '', licenceExpiry: '', contact: '', waSame: true, whatsapp: '', email: '', city: '', pincode: '', stateCode: '', pan: '', bankName: '', bankAccount: '', ifsc: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const g = f.gstin.replace(/\s/g, '').toUpperCase()
  const gst = g.length === 15 ? readGstin(g) : null
  const phoneOk = f.phone.trim() === '' || /^[6-9]\d{9}$/.test(f.phone.replace(/\D/g, '').slice(-10))
  const bad = {
    whatsapp: !f.waSame && !/^[6-9]\d{9}$/.test(f.whatsapp),
    email: f.email.trim() !== '' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim()),
    pincode: f.pincode !== '' && !/^[1-9]\d{5}$/.test(f.pincode),
    pan: f.pan !== '' && !/^[A-Z]{5}\d{4}[A-Z]$/.test(f.pan),
    account: f.bankAccount !== '' && !/^\d{6,18}$/.test(f.bankAccount),
    ifsc: f.ifsc !== '' && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(f.ifsc),
  }
  const canSave = f.name.trim().length >= 2 && (g === '' || gst?.ok === true) && phoneOk && !Object.values(bad).some(Boolean) && !saving

  async function save() {
    setSaving(true); setError('')
    try {
      const id = crypto.randomUUID()
      await api('/v1/suppliers', 'POST', {
        id, name: f.name.trim(), phone: f.phone.trim() || null, gstin: g || null, address: f.address.trim() || null,
        paymentDays: f.days ? Number(f.days) : null, creditLimit: f.limit ? Number(f.limit) : null,
        drugLicence: f.licence.trim() || null, drugLicenceExpiry: f.licenceExpiry || null,
        contact: { contactPerson: f.contact, whatsApp: f.waSame ? null : f.whatsapp, email: f.email, city: f.city, pincode: f.pincode, stateCode: gst?.ok ? gst.stateCode : f.stateCode, pan: gst?.ok ? gst.pan : f.pan, bankName: f.bankName, bankAccount: f.bankAccount, bankIfsc: f.ifsc },
      })
      const amount = Number(f.opening)
      if (amount > 0) {
        await api(`/v1/suppliers/${id}/opening`, 'POST', { id: crypto.randomUUID(), amount: f.openingSide === 'we' ? amount : -amount, asOf: f.asOf || null })
      }
      shownDone(t('notice.supplierAdded', { name: f.name.trim() }))
      onSaved(id)
    } catch (e) {
      setError(shownError(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (canSave) void save() }} className="m-4 flex flex-col gap-4 rounded-card bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <h2 className="mr-auto text-xl font-extrabold">{t('supForm.title', 'New supplier')}</h2>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-[#edf2f1]">{t('supForm.cancel', 'Cancel')}</button>
      </div>

      <Group title={t('supForm.basic', 'Supplier details')}>
        <Input label={t('supForm.name', 'Supplier / firm name') + ' *'} value={f.name} onChange={set('name')} maxLength={120} autoFocus wide />
        <Input label={t('supForm.phone', 'Mobile number')} value={f.phone} onChange={set('phone')} inputMode="tel" maxLength={14} error={phoneOk ? '' : t('supForm.phoneBad', 'Enter a 10-digit mobile number')} />
        <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-[#effaf3] px-3 text-sm font-semibold text-[#166534] sm:col-span-2">
          <input type="checkbox" checked={f.waSame} onChange={(e) => setF({ ...f, waSame: e.target.checked })} className="h-5 w-5 accent-[#16a34a]" />
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.8.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg>
          {t('wa.same', 'This mobile number is on WhatsApp')}
        </label>
        {!f.waSame && <Input label={t('wa.number', 'WhatsApp number')} value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value.replace(/\D/g, '').slice(-10) })} inputMode="tel" maxLength={10} error={bad.whatsapp ? t('wa.bad', 'Enter a 10-digit WhatsApp number') : ''} />}
        <p className="text-xs text-muted sm:col-span-2">{t('wa.hint', 'Bills, reminders and messages will be sent on this WhatsApp number.')}</p>
        <Input label={t('supForm.contact', 'Contact person')} value={f.contact} onChange={set('contact')} maxLength={80} />
        <Input label={t('supForm.email', 'Email')} value={f.email} onChange={set('email')} type="email" maxLength={120} error={bad.email ? t('supForm.emailBad', 'Enter a valid email address') : ''} />
      </Group>

      <Group title={t('supForm.gst', 'GST and address')}>
        <Input label={t('supForm.gstin', 'GSTIN')} value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} maxLength={15} placeholder="27AAPFU0939F1ZV" className="font-mono uppercase"
          error={g.length > 0 && g.length < 15 ? t('supForm.gstShort', 'A GSTIN has 15 letters and numbers') : gst && !gst.ok ? t('supForm.gstBad', 'This GSTIN is not valid: check it') : ''} />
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
              <select value={f.stateCode} onChange={set('stateCode')} className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-3 text-base outline-none focus:border-brand-line focus:ring-4 focus:ring-brand-line/10">
                <option value="">{t('supForm.pickState', 'Choose state')}</option>
                {Object.entries(GST_STATES).sort((a, b) => a[1].localeCompare(b[1])).map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
              </select>
            </label>
            <Input label={t('supForm.pan', 'PAN')} value={f.pan} onChange={(e) => setF({ ...f, pan: e.target.value.toUpperCase() })} maxLength={10} placeholder="ABCDE1234F" className="font-mono uppercase" error={bad.pan ? t('supForm.panBad', 'A PAN looks like ABCDE1234F') : ''} />
          </>
        )}
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-semibold text-muted">{t('supForm.address', 'Address (shop no., street, city, PIN)')}</span>
          <textarea value={f.address} onChange={set('address')} maxLength={200} rows={2} className="w-full rounded-2xl border-[1.5px] border-line bg-white px-3 py-2 text-base outline-none transition focus:border-brand-line focus:ring-4 focus:ring-brand-line/10" />
        </label>
        <Input label={t('supForm.city', 'City')} value={f.city} onChange={set('city')} maxLength={60} />
        <Input label={t('supForm.pincode', 'PIN code')} value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} inputMode="numeric" maxLength={6} error={bad.pincode ? t('supForm.pinBad', 'A PIN code has 6 digits') : ''} />
      </Group>

      <Group title={t('supForm.credit', 'Credit terms')}>
        <Input label={t('supForm.days', 'Credit days (to pay a bill)')} value={f.days} onChange={set('days')} inputMode="numeric" type="number" min={0} max={365} />
        <Input label={t('supForm.limit', 'Credit limit (₹)')} value={f.limit} onChange={set('limit')} inputMode="decimal" type="number" min={0} />
      </Group>

      <Group title={t('supForm.opening', 'Opening balance')}>
        <Input label={t('supForm.amount', 'Amount (₹)')} value={f.opening} onChange={set('opening')} inputMode="decimal" type="number" min={0} step="0.01" />
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">{t('supForm.side', 'Balance type')}</span>
          <select value={f.openingSide} onChange={set('openingSide')} className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-3 text-base outline-none focus:border-brand-line focus:ring-4 focus:ring-brand-line/10">
            <option value="we">{t('supForm.we', 'We have to pay (Cr)')}</option>
            <option value="they">{t('supForm.they', 'They have to pay us (Dr)')}</option>
          </select>
        </label>
        <Input label={t('supForm.asOf', 'As on date')} value={f.asOf} onChange={set('asOf')} type="date" />
      </Group>

      <Group title={t('supForm.bank', 'Bank details (to pay by NEFT / RTGS)')}>
        <Input label={t('supForm.bankName', 'Bank name')} value={f.bankName} onChange={set('bankName')} maxLength={80} />
        <Input label={t('supForm.account', 'Account number')} value={f.bankAccount} onChange={(e) => setF({ ...f, bankAccount: e.target.value.replace(/\D/g, '') })} inputMode="numeric" maxLength={18} error={bad.account ? t('supForm.accountBad', 'An account number has 6 to 18 digits') : ''} />
        <Input label={t('supForm.ifsc', 'IFSC')} value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase() })} maxLength={11} placeholder="SBIN0001234" className="font-mono uppercase" error={bad.ifsc ? t('supForm.ifscBad', 'An IFSC looks like SBIN0001234') : ''} />
      </Group>

      {pharmacy && (
        <Group title={t('supForm.licence', 'Drug licence')}>
          <Input label={t('supForm.dl', 'Drug licence no. (20B/21B)')} value={f.licence} onChange={set('licence')} maxLength={60} />
          <Input label={t('supForm.dlExpiry', 'Valid till')} value={f.licenceExpiry} onChange={set('licenceExpiry')} type="date" />
        </Group>
      )}

      {error && <p role="alert" className="text-sm text-due">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <Button type="button" tone="plain" onClick={onCancel} className="min-w-28">{t('supForm.cancel', 'Cancel')}</Button>
        <Button type="submit" busy={saving} disabled={!canSave} className="min-w-40">{t('supForm.save', 'Save supplier')}</Button>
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

function Input({ label, error, wide, className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; wide?: boolean }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-1' : ''}`}>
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
