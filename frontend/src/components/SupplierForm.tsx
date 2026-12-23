import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AddressBox, Box, goToFirstError, Group, Info, MoreDetails, StateBox, WhatsAppTick } from './PartyFormParts'
import { Button, Sheet } from './ui'
import { api } from '../lib/api'
import { readGstin } from '../lib/gstin'
import { shownDone, shownError } from '../lib/notify'
import { shopTypes, useShopSettings } from '../lib/reports'
import { setBillParty } from '../lib/billParty'

/**
 * The one "new supplier" form, wherever a supplier is added: what every bill needs first (name, mobile, GSTIN, state,
 * address), and the rest (contact, credit terms, opening balance, bank) behind More details. `saveLabel`: what saving
 * leads to, when it isn't the supplier's page.
 */
export function SupplierForm({ shopId, name = '', saveLabel, onSaved, onCancel, plain = false }: { shopId: string; name?: string; saveLabel?: string; onSaved: (id: string, name: string) => void; onCancel: () => void; plain?: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const pharmacy = shopTypes(useShopSettings(shopId).data).includes('medical')
  const form = useRef<HTMLFormElement>(null)
  // The same id if saving is tried again, so a lost answer never makes the supplier twice.
  const [id] = useState(() => crypto.randomUUID())
  const [openingId] = useState(() => crypto.randomUUID())
  const [more, setMore] = useState(false)
  const [tried, setTried] = useState(false)
  const [f, setF] = useState({ name, phone: '', gstin: '', address: '', days: '', limit: '', opening: '', openingSide: 'we' as 'we' | 'they', asOf: '', licence: '', licenceExpiry: '', contact: '', waSame: true, whatsapp: '', email: '', city: '', pincode: '', stateCode: '', pan: '', bankName: '', bankAccount: '', ifsc: '' })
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
  const g15 = g.length > 0 && g.length < 15
  const nameBad = f.name.trim().length < 2
  const daysBad = f.days !== '' && !(Number.isInteger(Number(f.days)) && Number(f.days) >= 0 && Number(f.days) <= 365)
  const moneyBad = (v: string) => v !== '' && !(Number(v) >= 0 && /^\d+(\.\d{1,2})?$/.test(v))
  const hiddenBad = bad.email || bad.pincode || (bad.pan && !gst?.ok) || bad.account || bad.ifsc || daysBad || moneyBad(f.limit) || moneyBad(f.opening)
  const anyBad = nameBad || !phoneOk || bad.whatsapp || g15 || (g !== '' && !gst?.ok) || hiddenBad

  function submit() {
    if (saving) return
    if (anyBad) {
      setTried(true)
      if (hiddenBad) setMore(true)
      goToFirstError(form.current)
      return
    }
    void save()
  }

  async function save() {
    setSaving(true); setError('')
    try {
      await api('/v1/suppliers', 'POST', {
        id, name: f.name.trim(), phone: f.phone.trim() || null, gstin: g || null, address: f.address.trim() || null,
        paymentDays: f.days ? Number(f.days) : null, creditLimit: f.limit ? Number(f.limit) : null,
        drugLicence: f.licence.trim() || null, drugLicenceExpiry: f.licenceExpiry || null,
        contact: { contactPerson: f.contact, whatsApp: f.waSame ? null : f.whatsapp, email: f.email, city: f.city, pincode: f.pincode, stateCode: gst?.ok ? gst.stateCode : f.stateCode, pan: gst?.ok ? gst.pan : f.pan, bankName: f.bankName, bankAccount: f.bankAccount, bankIfsc: f.ifsc },
      })
      const amount = Number(f.opening)
      if (amount > 0) {
        await api(`/v1/suppliers/${id}/opening`, 'POST', { id: openingId, amount: f.openingSide === 'we' ? amount : -amount, asOf: f.asOf || null })
      }
      shownDone(t('notice.supplierAdded', { name: f.name.trim() }))
      await queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers'] })
      onSaved(id, f.name.trim())
    } catch (e) {
      setError(shownError(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form ref={form} noValidate onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); submit() }} className={`flex flex-col gap-4 ${plain ? '' : 'm-4 rounded-card bg-white p-5 shadow-sm'}`}>
      {!plain && <h2 className="text-xl font-extrabold">{t('supForm.title', 'New supplier')}</h2>}

      <Group>
        <Box label={t('supForm.name', 'Supplier / firm name') + ' *'} value={f.name} onChange={set('name')} maxLength={120} autoFocus required error={tried && nameBad ? t('partyForm.supplierName') : ''} />
        <Box label={t('supForm.phone', 'Mobile number')} value={f.phone} onChange={set('phone')} inputMode="tel" maxLength={14} error={phoneOk || (!tried && f.phone.replace(/\D/g, '').length < 10) ? '' : t('supForm.phoneBad', 'Enter a 10-digit mobile number')} />
        <WhatsAppTick same={f.waSame} number={f.whatsapp} onSame={(waSame) => setF({ ...f, waSame })} onNumber={(whatsapp) => setF({ ...f, whatsapp })} error={bad.whatsapp && (tried || f.whatsapp.length === 10) ? t('wa.bad', 'Enter a 10-digit WhatsApp number') : ''} />
        <Box label={t('supForm.gstin', 'GSTIN')} value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} maxLength={15} placeholder="27AAPFU0939F1ZV" className="font-mono uppercase"
          error={g15 && tried ? t('supForm.gstShort', 'A GSTIN has 15 letters and numbers') : gst && !gst.ok ? t('supForm.gstBad', 'This GSTIN is not valid: check it') : ''} />
        {gst?.ok
          ? <Info label={t('supForm.state', 'State (place of supply)')} value={gst.state ? `${gst.state} (${gst.stateCode})` : '—'} />
          : <StateBox value={f.stateCode} onChange={(stateCode) => setF({ ...f, stateCode })} />}
        <AddressBox value={f.address} onChange={(address) => setF({ ...f, address })} />
      </Group>

      <MoreDetails open={more} onToggle={() => setMore(!more)} hint={t(pharmacy ? 'partyForm.supplierMoreMedical' : 'partyForm.supplierMore')} />

      {more && (
        <>
          <Group title={t('partyForm.contact')}>
            <Box label={t('supForm.contact', 'Contact person')} value={f.contact} onChange={set('contact')} maxLength={80} />
            <Box label={t('supForm.email', 'Email')} value={f.email} onChange={set('email')} type="email" maxLength={120} error={bad.email ? t('supForm.emailBad', 'Enter a valid email address') : ''} />
            {gst?.ok ? <Info label={t('supForm.pan', 'PAN')} value={gst.pan ?? '—'} />
              : <Box label={t('supForm.pan', 'PAN')} value={f.pan} onChange={(e) => setF({ ...f, pan: e.target.value.toUpperCase() })} maxLength={10} placeholder="ABCDE1234F" className="font-mono uppercase" error={bad.pan ? t('supForm.panBad', 'A PAN looks like ABCDE1234F') : ''} />}
            <Box label={t('supForm.city', 'City')} value={f.city} onChange={set('city')} maxLength={60} />
            <Box label={t('supForm.pincode', 'PIN code')} value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} inputMode="numeric" maxLength={6} error={bad.pincode ? t('supForm.pinBad', 'A PIN code has 6 digits') : ''} />
          </Group>

          <Group title={t('supForm.credit', 'Credit terms')}>
            <Box label={t('supForm.days', 'Credit days (to pay a bill)')} value={f.days} onChange={set('days')} inputMode="numeric" error={daysBad ? t('partyForm.daysBad') : ''} />
            <Box label={t('supForm.limit', 'Credit limit (₹)')} value={f.limit} onChange={set('limit')} inputMode="decimal" error={moneyBad(f.limit) ? t('partyForm.moneyBad') : ''} />
          </Group>

          <Group title={t('supForm.opening', 'Opening balance')}>
            <Box label={t('supForm.amount', 'Amount (₹)')} value={f.opening} onChange={set('opening')} inputMode="decimal" error={moneyBad(f.opening) ? t('partyForm.moneyBad') : ''} />
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-muted">{t('supForm.side', 'Balance type')}</span>
              <select value={f.openingSide} onChange={set('openingSide')} className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-3 text-base outline-none focus:border-brand-line focus:ring-4 focus:ring-brand-line/10">
                <option value="we">{t('supForm.we', 'We have to pay (Cr)')}</option>
                <option value="they">{t('supForm.they', 'They have to pay us (Dr)')}</option>
              </select>
            </label>
            <Box label={t('supForm.asOf', 'As on date')} value={f.asOf} onChange={set('asOf')} type="date" />
          </Group>

          <Group title={t('supForm.bank', 'Bank details (to pay by NEFT / RTGS)')}>
            <Box label={t('supForm.bankName', 'Bank name')} value={f.bankName} onChange={set('bankName')} maxLength={80} />
            <Box label={t('supForm.account', 'Account number')} value={f.bankAccount} onChange={(e) => setF({ ...f, bankAccount: e.target.value.replace(/\D/g, '') })} inputMode="numeric" maxLength={18} error={bad.account ? t('supForm.accountBad', 'An account number has 6 to 18 digits') : ''} />
            <Box label={t('supForm.ifsc', 'IFSC')} value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase() })} maxLength={11} placeholder="SBIN0001234" className="font-mono uppercase" error={bad.ifsc ? t('supForm.ifscBad', 'An IFSC looks like SBIN0001234') : ''} />
          </Group>

          {pharmacy && (
            <Group title={t('supForm.licence', 'Drug licence')}>
              <Box label={t('supForm.dl', 'Drug licence no. (20B/21B)')} value={f.licence} onChange={set('licence')} maxLength={60} />
              <Box label={t('supForm.dlExpiry', 'Valid till')} value={f.licenceExpiry} onChange={set('licenceExpiry')} type="date" />
            </Group>
          )}
        </>
      )}

      <p className="text-sm text-muted">{t('partyForm.onlyName')}</p>
      {error && <p role="alert" className="text-sm font-semibold text-due">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <Button type="button" tone="plain" onClick={onCancel} className="min-w-28">{t('supForm.cancel', 'Cancel')}</Button>
        <Button type="submit" busy={saving} className="min-w-40">{saveLabel ?? t('supForm.save', 'Save supplier')}</Button>
      </div>
    </form>
  )
}

/** The same form over a bill being typed: what is typed stays, and the new supplier is picked for it. */
export function NewSupplierSheet({ shopId, name, onClose, onSaved }: { shopId: string; name?: string; onClose: () => void; onSaved?: (id: string, name: string) => void }) {
  const { t } = useTranslation()
  return createPortal(
    <Sheet title={t('supForm.title', 'New supplier')} onClose={onClose} keep>
      <SupplierForm shopId={shopId} name={name} plain saveLabel={t('partyForm.useOnBill')} onCancel={onClose}
        onSaved={(id, saved) => { if (onSaved) onSaved(id, saved); else setBillParty({ supplierId: id }); onClose() }} />
    </Sheet>, document.body)
}
