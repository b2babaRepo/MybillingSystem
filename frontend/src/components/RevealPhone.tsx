import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatPhone } from '../lib/format'
import { notify } from '../lib/notify'
import { revealedNow, revealPerson, type Revealed } from '../lib/reveal'

/**
 * A person's hidden number on an admin screen, with "Show" (asks why, logged). Once shown: the number, and Call and
 * WhatsApp buttons. `withEmail` shows the email the same way.
 */
export function RevealPhone({ userId, masked, maskedEmail, withEmail = false, actions = true }: {
  userId: string; masked: string; maskedEmail?: string | null; withEmail?: boolean; actions?: boolean
}) {
  const { t } = useTranslation()
  const [person, setPerson] = useState<Revealed | undefined>(() => revealedNow(userId))
  const [busy, setBusy] = useState(false)

  async function show() {
    setBusy(true)
    try { setPerson(await revealPerson(userId)) } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  if (!person) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span className="font-mono text-muted">{masked}{withEmail && maskedEmail ? ` · ${maskedEmail}` : ''}</span>
        <button type="button" disabled={busy} onClick={() => void show()} className="min-h-9 rounded-lg border border-line px-2.5 text-xs font-semibold">👁 {t('platform.reveal')}</button>
      </span>
    )
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="font-semibold">{formatPhone(person.phone)}{withEmail && person.email ? ` · ${person.email}` : ''}</span>
      {actions && <>
        <a href={`tel:${person.phone}`} className="flex min-h-9 items-center rounded-lg border border-line px-2.5 text-xs font-semibold no-underline">{t('platform.call')}</a>
        <a href={`https://wa.me/${person.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="flex min-h-9 items-center rounded-lg border border-line px-2.5 text-xs font-semibold no-underline">WhatsApp</a>
      </>}
    </span>
  )
}
