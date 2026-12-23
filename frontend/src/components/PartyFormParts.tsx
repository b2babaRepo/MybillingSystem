import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { GST_STATES } from '../lib/states'

// The pieces the supplier and the customer form share, so both look and answer the same way.

const box = 'w-full rounded-2xl border-[1.5px] bg-white px-3 text-base outline-none transition focus:ring-4'
const fine = 'border-line focus:border-brand-line focus:ring-brand-line/10'

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {title && <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-brand">{title}</legend>}
      {children}
    </fieldset>
  )
}

/** A box with its name above it and what is wrong under it. */
export function Box({ label, error, className = '', ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & { label: string; error?: ReactNode }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-muted">{label}</label>
      <input {...props} id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} className={`h-12 ${box} ${error ? 'border-due focus:ring-due/10' : fine} ${className}`} />
      {error && <div id={`${id}-e`} role="alert" className="mt-1 text-sm font-semibold text-due">{error}</div>}
    </div>
  )
}

export function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col justify-center rounded-2xl bg-brand-soft px-3 py-2">
      <span className="text-xs font-semibold text-muted">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  )
}

export function AddressBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation()
  return (
    <label className="block sm:col-span-2">
      <span className="mb-1 block text-sm font-semibold text-muted">{t('supForm.address', 'Address (shop no., street, city, PIN)')}</span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} maxLength={200} rows={2} className={`py-2 ${box} ${fine}`} />
    </label>
  )
}

export function StateBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation()
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-muted">{t('supForm.state', 'State (place of supply)')}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`h-12 ${box} ${fine}`}>
        <option value="">{t('supForm.pickState', 'Choose state')}</option>
        {Object.entries(GST_STATES).sort((a, b) => a[1].localeCompare(b[1])).map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
      </select>
    </label>
  )
}

/** "This mobile number is on WhatsApp", and the other number when it isn't. */
export function WhatsAppTick({ same, number, onSame, onNumber, error }: { same: boolean; number: string; onSame: (v: boolean) => void; onNumber: (v: string) => void; error?: string }) {
  const { t } = useTranslation()
  return (
    <>
      <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-[#effaf3] px-3 text-sm font-semibold text-[#166534] sm:col-span-2">
        <input type="checkbox" checked={same} onChange={(e) => onSame(e.target.checked)} className="h-5 w-5 accent-[#16a34a]" />
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.8.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg>
        {t('wa.same', 'This mobile number is on WhatsApp')}
      </label>
      {!same && <Box label={t('wa.number', 'WhatsApp number')} value={number} onChange={(e) => onNumber(e.target.value.replace(/\D/g, '').slice(-10))} inputMode="tel" maxLength={10} error={error} />}
    </>
  )
}

/** Opens the second half of a form. Its line says what is inside, so nobody has to open it to know. */
export function MoreDetails({ open, onToggle, hint }: { open: boolean; onToggle: () => void; hint: string }) {
  const { t } = useTranslation()
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-12 w-full items-center gap-3 rounded-2xl border-[1.5px] border-brand bg-brand-soft px-4 py-2.5 text-left font-bold text-brand-deep transition hover:bg-brand-soft/70">
      <span className="min-w-0 flex-1">{t('partyForm.more')}<span className="block text-sm font-normal">{hint}</span></span>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}><path d="M5 9l7 7 7-7" /></svg>
    </button>
  )
}

/** After a refused save: to the first box marked wrong, once it is on the page. */
export function goToFirstError(form: HTMLElement | null) {
  setTimeout(() => {
    const at = form?.querySelector<HTMLElement>('[aria-invalid="true"]')
    at?.focus()
    at?.scrollIntoView({ block: 'center' })
  }, 0)
}
