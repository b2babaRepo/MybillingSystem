import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { AddressBox, Box, goToFirstError, Group, Info, MoreDetails, StateBox, WhatsAppTick } from './PartyFormParts'
import { Button, Sheet } from './ui'
import { readGstin } from '../lib/gstin'
import { addCustomer, useCustomers, useSession, type CustomerExtras } from '../lib/data'
import { todayIso } from '../lib/billParty'
import { validPhone } from '../lib/phone'
import { api } from '../lib/api'
import { shownError } from '../lib/notify'

/**
 * The one "new customer" form, wherever a customer is added: name, mobile and address first (all a sale needs), and GST,
 * wishes, credit terms and bank behind More details. Works offline and for a helper: it all goes in one write.
 */
interface Details { gstin: string | null; address: string | null; state: string | null; contactPerson: string | null; whatsApp: string | null; email: string | null; city: string | null; pincode: string | null; pan: string | null; bankName: string | null; bankAccount: string | null; bankIfsc: string | null; messageLanguage: string | null }

/**
 * With `edit`, the same form changes an existing customer's business details (owner, online): it loads what is saved,
 * leaves the name and mobile to "Correct name or phone", and saves the whole card at once.
 */
export function CustomerForm({ shopId, onSaved, onCancel, edit, name = '', phone = '', saveLabel, note, direct = false }: {
  shopId: string; /** `existing`: a customer the shop already had, picked by their mobile. */
  onSaved: (id: string, name: string, existing?: boolean) => void; onCancel: () => void; edit?: { id: string; name: string; phone: string | null }
  /** What was already typed in the search box. */
  name?: string; phone?: string; saveLabel?: string; note?: string
  /** Straight to the server, not the offline queue: a booking being made needs them there already. */
  direct?: boolean
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const isOwner = useSession()?.role === 'owner'
  const { customers } = useCustomers(shopId)
  const form = useRef<HTMLFormElement>(null)
  // The same id if saving is tried again, so a lost answer never makes the customer twice.
  const [directId] = useState(() => crypto.randomUUID())
  const [tried, setTried] = useState(false)
  const [loaded, setLoaded] = useState(!edit)
  const [problem, setProblem] = useState('')
  const [f, setF] = useState({ name: edit?.name ?? name, phone: edit?.phone ?? phone, birthday: '', anniversary: '', limit: '', days: '', contact: '', waSame: true, whatsapp: '', email: '', gstin: '', address: '', city: '', pincode: '', state: '', pan: '', bankName: '', bankAccount: '', ifsc: '', lang: '' })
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
  const today = todayIso()
  const mobile = validPhone(f.phone)
  // The same mobile is the same person: offer them instead of a second khata.
  const known = !edit && mobile ? customers.find((c) => c.phone && validPhone(c.phone) === mobile) ?? null : null
  const phoneBad = !edit && f.phone.trim() !== '' && !mobile
  const nameBad = !edit && f.name.trim() === ''
  const waBad = !f.waSame && !/^[6-9]\d{9}$/.test(f.whatsapp)
  // Boxes behind "More details": opened when one of them stops the save.
  const bad = {
    gstin: g !== '' && !gst?.ok,
    email: f.email.trim() !== '' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim()),
    pincode: f.pincode !== '' && !/^[1-9]\d{5}$/.test(f.pincode),
    pan: !gst?.ok && f.pan !== '' && !/^[A-Z]{5}\d{4}[A-Z]$/.test(f.pan),
    account: f.bankAccount !== '' && !/^\d{6,18}$/.test(f.bankAccount),
    ifsc: f.ifsc !== '' && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(f.ifsc),
    birthday: f.birthday > today,
    anniversary: f.anniversary > today,
    limit: f.limit !== '' && !/^\d+(\.\d{1,2})?$/.test(f.limit),
    days: f.days !== '' && !(/^\d+$/.test(f.days) && Number(f.days) <= 365),
  }
  const hiddenBad = Object.values(bad).some(Boolean)

  async function submit(e: FormEvent) {
    e.preventDefault()
    // Shown over another form (a booking, a job): only this one is being saved.
    e.stopPropagation()
    if (saving || !loaded) return
    if (nameBad || phoneBad || known || waBad || hiddenBad) {
      setTried(true)
      if (hiddenBad) setMore(true)
      goToFirstError(form.current)
      return
    }
    setSaving(true)
    setProblem('')
    const card = { gstin: g || null, address: f.address, state: gst?.ok ? null : f.state, contactPerson: f.contact, whatsApp: f.waSame ? null : f.whatsapp, email: f.email, city: f.city, pincode: f.pincode, pan: gst?.ok ? null : f.pan, bankName: f.bankName, bankAccount: f.bankAccount, bankIfsc: f.ifsc, messageLanguage: f.lang || null }
    try {
      if (edit) {
        await api(`/v1/customers/${edit.id}/details`, 'PUT', card)
        onSaved(edit.id, edit.name)
        return
      }
      const typed = f.name.trim()
      const extras: CustomerExtras = {
        ...(Object.values(card).some((x) => x?.trim()) ? { details: card } : {}),
        birthday: f.birthday || null, anniversary: f.anniversary || null,
        ...(isOwner ? { creditLimit: f.limit ? Number(f.limit) : null, creditDays: f.days ? Number(f.days) : null } : {}),
      }
      if (direct) {
        await api('/v1/customers', 'POST', { id: directId, name: typed, phone: f.phone.trim() || null, ...extras })
        await queryClient.invalidateQueries({ queryKey: [shopId, 'customers'] })
        onSaved(directId, typed)
      } else {
        onSaved(await addCustomer(shopId, typed, f.phone.trim(), false, extras), typed)
      }
    } catch (err) {
      setProblem(shownError(err))
    } finally {
      setSaving(false)
    }
  }

  const phoneError = known
    ? <span className="flex flex-wrap items-center gap-2">{t('partyForm.thisIs', { name: known.name })}<button type="button" onClick={() => onSaved(known.id, known.name, true)} className="min-h-11 rounded-xl border-[1.5px] border-brand bg-white px-3 font-bold text-brand-strong">{t('partyForm.use', { name: known.name })}</button></span>
    : phoneBad && (tried || f.phone.replace(/\D/g, '').length >= 10) ? t('hwp2.badPhone') : ''

  return (
    <form ref={form} noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
      <Group>
        {!edit && <Box label={t('customerName') + ' *'} value={f.name} onChange={set('name')} maxLength={120} required autoFocus={!name || !!phone} error={tried && nameBad ? t('partyForm.customerName') : ''} />}
        {!edit && <Box label={t('supForm.phone', 'Mobile number')} value={f.phone} onChange={set('phone')} inputMode="tel" maxLength={14} autoFocus={!!name && !phone} error={phoneError} />}
        <WhatsAppTick same={f.waSame} number={f.whatsapp} onSame={(waSame) => setF({ ...f, waSame })} onNumber={(whatsapp) => setF({ ...f, whatsapp })} error={waBad && (tried || f.whatsapp.length === 10) ? t('wa.bad', 'Enter a 10-digit WhatsApp number') : ''} />
        <AddressBox value={f.address} onChange={(address) => setF({ ...f, address })} />
      </Group>

      <MoreDetails open={more} onToggle={() => setMore(!more)} hint={t(edit ? 'partyForm.customerMoreEdit' : isOwner ? 'partyForm.customerMore' : 'partyForm.customerMoreHelper')} />

      {more && (
        <>
          <Group title={t('partyForm.gst')}>
            <Box label={t('supForm.gstin', 'GSTIN')} value={f.gstin} onChange={set('gstin', true)} maxLength={15} placeholder="27AAPFU0939F1ZV" className="font-mono uppercase"
              error={g.length > 0 && g.length < 15 && tried ? t('supForm.gstShort', 'A GSTIN has 15 letters and numbers') : gst && !gst.ok ? t('supForm.gstBad', 'This GSTIN is not valid: check it') : ''} />
            {gst?.ok
              ? <Info label={t('supForm.state', 'State (place of supply)')} value={gst.state ? `${gst.state} (${gst.stateCode})` : '—'} />
              : <StateBox value={f.state} onChange={(state) => setF({ ...f, state })} />}
            {gst?.ok ? <Info label={t('supForm.pan', 'PAN')} value={gst.pan ?? '—'} />
              : <Box label={t('supForm.pan', 'PAN')} value={f.pan} onChange={set('pan', true)} maxLength={10} placeholder="ABCDE1234F" className="font-mono uppercase" error={bad.pan ? t('supForm.panBad', 'A PAN looks like ABCDE1234F') : ''} />}
            <Box label={t('supForm.city', 'City')} value={f.city} onChange={set('city')} maxLength={60} />
            <Box label={t('supForm.pincode', 'PIN code')} value={f.pincode} onChange={set('pincode', false, true)} inputMode="numeric" maxLength={6} error={bad.pincode ? t('supForm.pinBad', 'A PIN code has 6 digits') : ''} />
          </Group>

          <Group title={t(edit ? 'partyForm.contact' : 'partyForm.wishes')}>
            <Box label={t('supForm.contact', 'Contact person')} value={f.contact} onChange={set('contact')} maxLength={80} />
            <Box label={t('supForm.email', 'Email')} value={f.email} onChange={set('email')} type="email" maxLength={120} error={bad.email ? t('supForm.emailBad', 'Enter a valid email address') : ''} />
            {!edit && <Box label={t('occasions.birthday')} value={f.birthday} onChange={set('birthday')} type="date" max={today} error={bad.birthday ? t('partyForm.dateBad') : ''} />}
            {!edit && <Box label={t('occasions.anniversary')} value={f.anniversary} onChange={set('anniversary')} type="date" max={today} error={bad.anniversary ? t('partyForm.dateBad') : ''} />}
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-muted">{t('wa.language', 'Message language')}</span>
              <select value={f.lang} onChange={set('lang')} className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-3 text-base outline-none focus:border-brand-line focus:ring-4 focus:ring-brand-line/10">
                <option value="">{t('wa.langShop', "Same as the shop's choice")}</option>
                <option value="en">English</option>
                <option value="hi">हिंदी</option>
                <option value="gu">ગુજરાતી</option>
              </select>
            </label>
          </Group>

          {!edit && isOwner && (
            <Group title={t('supForm.credit', 'Credit terms')}>
              <Box label={t('supForm.limit', 'Credit limit (₹)')} value={f.limit} onChange={set('limit')} inputMode="decimal" error={bad.limit ? t('partyForm.moneyBad') : ''} />
              <Box label={t('partyForm.creditDays')} value={f.days} onChange={set('days')} inputMode="numeric" error={bad.days ? t('partyForm.daysBad') : ''} />
            </Group>
          )}

          <Group title={t('custForm.bank', 'Bank details (for refunds by NEFT / RTGS)')}>
            <Box label={t('supForm.bankName', 'Bank name')} value={f.bankName} onChange={set('bankName')} maxLength={80} />
            <Box label={t('supForm.account', 'Account number')} value={f.bankAccount} onChange={set('bankAccount', false, true)} inputMode="numeric" maxLength={18} error={bad.account ? t('supForm.accountBad', 'An account number has 6 to 18 digits') : ''} />
            <Box label={t('supForm.ifsc', 'IFSC')} value={f.ifsc} onChange={set('ifsc', true)} maxLength={11} placeholder="SBIN0001234" className="font-mono uppercase" error={bad.ifsc ? t('supForm.ifscBad', 'An IFSC looks like SBIN0001234') : ''} />
          </Group>
        </>
      )}

      {!edit && <p className="text-sm text-muted">{note ?? t('partyForm.onlyName')}</p>}
      {problem && <p role="alert" className="rounded-xl bg-due-soft p-2 text-sm font-semibold text-due">{problem}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <Button type="button" tone="plain" onClick={onCancel} className="min-w-28">{t('supForm.cancel', 'Cancel')}</Button>
        <Button type="submit" busy={saving} disabled={!loaded} className="min-w-40">{saveLabel ?? t('save')}</Button>
      </div>
    </form>
  )
}

/** What was typed in a search box, split for the form: digits are a mobile, anything else a name (with its mobile, if there). */
export function typedCustomer(text: string): { name: string; phone: string } {
  const typed = text.trim()
  const digits = typed.replace(/\D/g, '')
  if (digits && digits.length === typed.replace(/[\s+()-]/g, '').length) return { name: '', phone: digits.slice(-10) }
  const number = typed.match(/(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}/)?.[0]
  return { name: (number ? typed.replace(number, ' ') : typed).replace(/\s+/g, ' ').trim(), phone: number ? number.replace(/\D/g, '').slice(-10) : '' }
}

/** The form over whatever is being done: the bill or booking behind it stays as it is, and the new customer is picked for it. */
export function NewCustomerSheet({ shopId, typed = '', forBill = false, direct = false, onClose, onSaved }: { shopId: string; typed?: string; forBill?: boolean; direct?: boolean; onClose: () => void; onSaved: (id: string, name: string, existing?: boolean) => void }) {
  const { t } = useTranslation()
  return createPortal(
    <Sheet title={t('partyForm.newCustomer')} onClose={onClose} keep>
      <CustomerForm shopId={shopId} {...typedCustomer(typed)} direct={direct} saveLabel={t(forBill ? 'partyForm.useOnBill' : 'partyForm.saveUse')} note={forBill ? t('partyForm.billStays') : undefined}
        onCancel={onClose} onSaved={(id, name, existing) => { onSaved(id, name, existing); onClose() }} />
    </Sheet>, document.body)
}
