import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { shownDone, shownError } from '../lib/notify'

/**
 * Emails the same words the WhatsApp button sends (bill link, UPI pay page) to the party's saved address. Without an
 * address it says where to add one instead of failing. Needs a connection: email goes from the server.
 */
export function EmailButton({ party, partyId, email, subject, body, className = '', onSent }: {
  party: 'customer' | 'supplier'; partyId: string; email: string | null | undefined; subject: string; body: string; className?: string; onSent?: () => void
}) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const missing = !email?.trim()

  async function send() {
    if (missing) { shownError(new Error(t('mail.noAddress', 'Add an email address in their details first.'))); return }
    setBusy(true)
    try {
      await api('/v1/messages/email', 'POST', { party, partyId, subject, body })
      shownDone(t('mail.sent', 'Email sent to {{email}}', { email }))
      onSent?.()
    } catch (e) {
      shownError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button type="button" onClick={() => void send()} disabled={busy} title={missing ? t('mail.noAddress', 'Add an email address in their details first.') : email ?? ''}
      aria-label={t('mail.send', 'Email')} className={`${className} ${missing ? 'opacity-60' : ''}`}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>
      {busy ? t('mail.sending', 'Sending…') : t('mail.send', 'Email')}
    </button>
  )
}
