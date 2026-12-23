import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { setBillParty } from '../lib/billParty'
import { readGstin } from '../lib/gstin'
import { shownError } from '../lib/notify'

/**
 * A new supplier typed in full on the purchase screen: name (the only must), mobile, GSTIN, email and address. The GSTIN
 * is read as it is typed (state, and whether the bill is local or IGST). Saved, the supplier is picked for this bill.
 */
export function NewSupplierForm({ shopId, shopState, onDone }: { shopId: string; shopState: string | null; onDone: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [gstin, setGstin] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const g = gstin.replace(/\s/g, '').toUpperCase()
  const read = g ? readGstin(g) : null
  const phoneBad = phone.trim() !== '' && !/^[6-9]\d{9}$/.test(phone.trim())
  const emailBad = email.trim() !== '' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())
  const gstNote = !read ? t('purchaseClear.gstEmpty')
    : read.ok ? `✓ ${read.state ?? read.stateCode} · ${shopState && read.stateCode !== shopState ? t('purchaseClear.gstOther') : t('purchaseClear.gstSame')}`
    : read.problem === 'shape' ? t('purchaseClear.gstShape', { count: g.length }) : t('purchaseClear.gstWrong')

  const save = async () => {
    setError('')
    if (!name.trim()) { setError(t('purchaseClear.nameNeeded')); return }
    if (phoneBad || emailBad || (read && !read.ok)) { setError(t('purchaseClear.fixBoxes')); return }
    const id = crypto.randomUUID()
    setBusy(true)
    try {
      await api('/v1/suppliers', 'POST', {
        id, name: name.trim(), phone: phone.trim() || null, gstin: g || null, address: address.trim() || null,
        ...(email.trim() ? { contact: { email: email.trim() } } : {}),
      })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers'] })
      setBillParty({ supplierId: id })
      onDone()
    } catch (e) {
      setError(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  const box = 'h-11 w-full rounded-lg border border-line bg-white px-3 text-base'
  const lab = 'flex flex-col gap-1 text-xs text-muted'
  const bad = 'border-due'
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1.4fr] sm:items-start">
        <label className={lab}><span>{t('purchaseClear.name')} <span className="text-due">*</span></span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={t('purchaseClear.namePh')} className={box} />
        </label>
        <label className={lab}>{t('purchaseClear.phone')}
          <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, '').slice(0, 10))} inputMode="tel" placeholder={t('purchaseClear.phonePh')} className={`${box} ${phoneBad ? bad : ''}`} />
          <small>{phoneBad ? t('purchaseClear.phoneBad') : t('purchaseClear.phoneWhy')}</small>
        </label>
        <label className={lab}>{t('purchaseClear.gstin')}
          <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase().slice(0, 15))} autoCapitalize="characters" placeholder="24ABCPG1234K1Z5" className={`${box} font-mono ${read && !read.ok ? bad : ''}`} />
          <small className={read ? (read.ok ? 'font-semibold text-brand-strong' : 'font-semibold text-due') : ''}>{gstNote}</small>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1.4fr_2fr] sm:items-start">
        <label className={lab}>{t('purchaseClear.email')}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} placeholder="name@example.com" className={`${box} ${emailBad ? bad : ''}`} />
          <small>{emailBad ? t('purchaseClear.emailBad') : t('purchaseClear.emailWhy')}</small>
        </label>
        <label className={lab}>{t('purchaseClear.address')}
          <input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} placeholder={t('purchaseClear.addressPh')} className={box} />
          <small>{t('purchaseClear.addressWhy')}</small>
        </label>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-due">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void save()} disabled={busy} className="h-11 rounded-xl bg-brand px-5 font-bold text-white disabled:opacity-40">{t('purchaseClear.addUse')}</button>
        <button type="button" onClick={onDone} className="h-11 rounded-xl border border-line px-4 text-sm">{t('purchaseClear.cancel')}</button>
        <span className="text-xs text-muted">{t('purchaseClear.onlyName')}</span>
      </div>
    </div>
  )
}
