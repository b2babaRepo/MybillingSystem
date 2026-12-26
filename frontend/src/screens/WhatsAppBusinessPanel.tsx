import { btn } from '../lib/buttonStyles'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { confirmAsk } from '../lib/ask'
import { keysError, WhatsAppKeys } from '../components/WhatsAppKeys'
import { api } from '../lib/api'
import { shownError } from '../lib/notify'

interface Config { enabled: boolean; appId: string | null; configId: string | null; graphVersion: string }
interface Connection { connected: boolean; displayNumber: string | null; verifiedName: string | null; quality: string | null; connectedAt: string | null; testSentAt: string | null; tokenStopped?: boolean }

declare global {
  interface Window {
    FB?: { init: (o: object) => void; login: (cb: (r: { authResponse?: { code?: string } }) => void, o: object) => void }
    fbAsyncInit?: () => void
  }
}

/** Meta's JavaScript SDK, loaded only when the owner presses Connect. */
function loadSdk(appId: string, version: string): Promise<NonNullable<Window['FB']>> {
  return new Promise((resolve, reject) => {
    if (window.FB) { window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version }); resolve(window.FB); return }
    window.fbAsyncInit = () => { window.FB!.init({ appId, autoLogAppEvents: true, xfbml: false, version }); resolve(window.FB!) }
    const script = document.createElement('script')
    script.src = 'https://connect.facebook.net/en_US/sdk.js'
    script.async = true
    script.crossOrigin = 'anonymous'
    script.onerror = () => reject(new Error('sdk'))
    document.body.appendChild(script)
  })
}

/**
 * The shop's own WhatsApp Business number, connected with Meta's Embedded Signup (the official way). Messages then go
 * from the shop's number through Meta's Cloud API: no linked WhatsApp Web device, no risk to the number.
 */
export function WhatsAppBusinessPanel() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const config = useQuery({ queryKey: ['wa-business-config'], queryFn: () => api<Config>('/v1/whatsapp/business/config'), staleTime: Infinity }).data
  const conn = useQuery({ queryKey: ['wa-business'], queryFn: () => api<Connection>('/v1/whatsapp/business') }).data
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [entering, setEntering] = useState(false)
  // Not kept: a connected number says it by itself, and the free way needs nothing.
  const [way, setWay] = useState<'own' | 'meta' | null>(null)
  const [testTo, setTestTo] = useState('')
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['wa-business'] })

  async function connect() {
    if (!config?.enabled || !config.appId || !config.configId) return
    setMessage(null)
    setBusy(true)
    // The popup tells the page which account and number were chosen; the login callback brings the one-time code.
    let chosen: { waba_id?: string; phone_number_id?: string } | null = null
    const listen = (e: MessageEvent) => {
      if (!/(^|\.)facebook\.com$/.test(new URL(e.origin).hostname)) return
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
        if (data?.type === 'WA_EMBEDDED_SIGNUP' && data.event?.startsWith('FINISH')) chosen = data.data
        if (data?.type === 'WA_EMBEDDED_SIGNUP' && data.event === 'CANCEL') setMessage({ ok: false, text: t('waBiz.cancelled') })
      } catch { /* other messages from Facebook */ }
    }
    window.addEventListener('message', listen)
    try {
      const FB = await loadSdk(config.appId, config.graphVersion)
      const code = await new Promise<string | null>((resolve) => FB.login((r) => resolve(r.authResponse?.code ?? null), {
        config_id: config.configId, response_type: 'code', override_default_response_type: true, extras: { setup: {}, sessionInfoVersion: '3' },
      }))
      // The number's details may arrive a moment after the login callback.
      for (let i = 0; i < 20 && !chosen && code; i++) await new Promise((r) => setTimeout(r, 150))
      const picked = chosen as { waba_id?: string; phone_number_id?: string } | null
      if (!code || !picked?.waba_id || !picked.phone_number_id) {
        setMessage((m) => m ?? { ok: false, text: t('waBiz.notFinished') })
        return
      }
      await api('/v1/whatsapp/business/connect', 'POST', { code, wabaId: picked.waba_id, phoneNumberId: picked.phone_number_id })
      setMessage({ ok: true, text: t('waBiz.connected') })
      await refresh()
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error && e.message !== 'sdk' ? e.message : t('waBiz.sdkFailed') })
    } finally {
      window.removeEventListener('message', listen)
      setBusy(false)
    }
  }

  async function test() {
    setMessage(null)
    setBusy(true)
    try {
      await api('/v1/whatsapp/business/test', 'POST', { to: testTo || null })
      setMessage({ ok: true, text: t('waBiz.testSent') })
      await refresh()
    } catch (e) {
      setMessage({ ok: false, text: keysError(e, t) ?? shownError(e) })
    } finally {
      setBusy(false)
    }
  }

  async function disconnect() {
    if (!(await confirmAsk(t('waBiz.disconnectConfirm')))) return
    await api('/v1/whatsapp/business', 'DELETE')
    setMessage(null)
    await refresh()
  }

  async function keysSaved() {
    setEntering(false)
    setMessage({ ok: true, text: t('waBiz.connected') })
    await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ['wa-business-on'] }), queryClient.invalidateQueries({ queryKey: ['wa-templates'] })])
  }

  if (!config || !conn) return null
  const note = message && <p role="status" className={`rounded-xl p-2 text-sm font-semibold ${message.ok ? 'bg-brand-soft text-brand-deep' : 'bg-due-soft text-due'}`}>{message.text}</p>
  const openKeys = () => { setMessage(null); setEntering(true) }
  const chosen = way ?? (conn.connected ? 'meta' : 'own')
  const tone = conn.quality === 'GREEN' ? 'bg-green-50 text-green-800' : conn.quality === 'YELLOW' ? 'bg-warn-soft text-warn' : conn.quality === 'RED' ? 'bg-due-soft text-due' : 'bg-[#edf2f1] text-muted'
  return (
    <>
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold">{t('waFree.how')}</h2>
      <div role="radiogroup" aria-label={t('waFree.how')} className="grid gap-2 lg:grid-cols-2">
        {(['own', 'meta'] as const).map((w) => (
          <button key={w} type="button" role="radio" aria-checked={chosen === w} onClick={() => setWay(w)}
            className={`flex gap-3 rounded-xl p-3 text-left ${chosen === w ? 'border-2 border-[#15803d] bg-green-50' : 'border border-line bg-white'}`}>
            <span aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 ${chosen === w ? 'border-[6px] border-[#15803d]' : 'border-muted'}`} />
            <span className="flex flex-col items-start gap-1"><b>{t(`waFree.${w}`)}</b>
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${w === 'own' ? 'bg-green-100 text-green-900' : 'bg-warn-soft text-warn-ink'}`}>{t(`waFree.${w}Tag`)}</span>
              <span className="text-sm text-muted">{t(`waFree.${w}Hint`)}</span></span>
          </button>
        ))}
      </div>
      {chosen === 'own' && <>
        <p role="status" className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">{t(conn.connected ? 'waFree.stillOn' : 'waFree.readyNow')}</p>
        <ul className="list-inside list-disc text-sm"><li>{t('waFree.tip1')}</li><li>{t('waFree.tip2')}</li></ul>
      </>}
    </section>
    {chosen === 'meta' && <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-xl text-white">✆</span>
        <div><h2 className="text-lg font-bold">{t('waBiz.title')}</h2><p className="text-sm text-muted">{t('waBiz.hint')}</p></div>
      </div>
      {entering ? <WhatsAppKeys onDone={() => void keysSaved()} onCancel={() => setEntering(false)} /> : conn.connected ? (
        <div className="flex flex-col gap-2 rounded-xl bg-[#f6faf9] p-3">
          <p className="flex flex-wrap items-center gap-2">
            <b className="text-lg">{conn.displayNumber}</b>
            {conn.verifiedName && <span className="text-muted">· {conn.verifiedName}</span>}
            {conn.quality && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${tone}`}>{t('waBiz.quality', { q: t(`waBiz.q.${conn.quality}`, { defaultValue: conn.quality }) })}</span>}
          </p>
          <p className="text-xs text-muted">{t('waBiz.since', { date: conn.connectedAt ? new Date(conn.connectedAt).toLocaleDateString() : '' })}{conn.testSentAt ? ` · ${t('waBiz.lastTest', { date: new Date(conn.testSentAt).toLocaleString() })}` : ''}</p>
          {conn.tokenStopped && <p role="alert" className="rounded-xl bg-due-soft p-3 text-sm font-semibold text-due">{t('waKeys.stopped')}</p>}
          <label className="flex flex-col gap-1 text-sm font-semibold">{t('waKeys.testTo')}
            <input value={testTo} onChange={(e) => setTestTo(e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" autoComplete="off" placeholder={t('waKeys.testToHint')} className="h-12 rounded-xl border border-line bg-white px-3 text-base font-normal" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy || (testTo !== '' && testTo.length !== 10)} onClick={() => void test()} className="min-h-11 rounded-xl bg-[#15803d] px-4 font-semibold text-white disabled:opacity-50">{t('waBiz.test')}</button>
            {config.enabled && <button disabled={busy} onClick={() => void connect()} className="min-h-11 rounded-xl border border-line px-4 font-semibold disabled:opacity-50">{t('waBiz.change')}</button>}
            <button disabled={busy} onClick={openKeys} className="min-h-11 rounded-xl border border-line px-4 font-semibold disabled:opacity-50">{t('waKeys.change')}</button>
            <button onClick={() => void disconnect()} className={`min-h-11 text-sm ${btn.dangerOutline}`}>{t('waBiz.disconnect')}</button>
          </div>
          {note}
          {!conn.tokenStopped && <Templates />}
          <AutoSend />
        </div>
      ) : (
        <>
          {config.enabled && <>
          <ul className="list-inside list-disc text-sm text-muted">
            <li>{t('waBiz.step1')}</li><li>{t('waBiz.step2')}</li><li>{t('waBiz.step3')}</li>
          </ul>
          <button disabled={busy} onClick={() => void connect()} className="min-h-12 self-start rounded-xl bg-[#25D366] px-5 font-bold text-white shadow-sm disabled:opacity-50">
            {busy ? t('waBiz.connecting') : t('waBiz.connect')}</button>
          </>}
          <p className="font-bold">{t('waKeys.ready')}</p>
          <ol className="list-inside list-decimal text-sm">
            <li>{t('waKeys.ready1')}</li><li>{t('waKeys.ready2')}</li><li>{t('waKeys.ready3')}</li>
          </ol>
          <button disabled={busy} onClick={openKeys} className="min-h-12 rounded-xl bg-[#15803d] px-5 font-bold text-white shadow-sm disabled:opacity-50 sm:self-start">{t('waKeys.enter')}</button>
          <p className="text-xs text-muted">{t('waBiz.cost')}</p>
        </>
      )}
      {(entering || !conn.connected) && note}
    </section>}
    </>
  )
}

/** "gk_bill_v1_hi" is the Hindi one; the plain name is English. */
const language = (name: string) => (name.endsWith('_hi') ? 'हिंदी' : name.endsWith('_gu') ? 'ગુજરાતી' : 'English')

interface TemplateStatus { key: string; name: string; status: string; reason: string | null }

/**
 * The shop's three message templates (bill, payment reminder, khata statement) and Meta's verdict on each. A message
 * the shop starts can only use an approved template, so this is what turns on "Send from shop WhatsApp".
 */
function Templates() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const list = useQuery({ queryKey: ['wa-templates'], queryFn: () => api<{ canCreate: boolean; templates: TemplateStatus[] }>('/v1/whatsapp/business/templates'), retry: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const data = list.data
  const missing = data?.templates.some((x) => x.status === 'MISSING' || x.status === 'REJECTED')
  async function ask() {
    setBusy(true)
    setError('')
    try {
      await api('/v1/whatsapp/business/templates', 'POST', {})
    } catch (e) {
      setError(shownError(e))
    } finally {
      // Also after a refusal: Meta may have taken some of the messages and refused others.
      await queryClient.invalidateQueries({ queryKey: ['wa-templates'] })
      setBusy(false)
    }
  }
  const tone = (s: string) => (s === 'APPROVED' ? 'bg-green-50 text-green-800' : s === 'PENDING' ? 'bg-warn-soft text-warn' : s === 'MISSING' ? 'bg-[#edf2f1] text-muted' : 'bg-due-soft text-due')
  return (
    <div className="mt-2 flex flex-col gap-2 border-t border-line pt-2">
      <p className="text-sm font-bold">{t('waBiz.templates')}</p>
      {list.isError && <p className="text-xs text-due">{list.error.message}</p>}
      {data?.templates.map((x) => (
        <p key={x.name} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{t(`waKeys.tpl.${x.key}`)}{language(x.name) && ` · ${language(x.name)}`}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${tone(x.status)}`} title={x.reason ?? undefined}>{t(`waBiz.tplStatus.${x.status}`, { defaultValue: x.status })}</span>
        </p>
      ))}
      {data && missing && (data.canCreate
        ? <button disabled={busy} onClick={() => void ask()} className={`min-h-11 self-start px-4 text-sm rounded-xl ${btn.solid}`}>{busy ? t('waBiz.asking') : t('waBiz.ask')}</button>
        : <p className="text-xs text-muted">{t('waBiz.noPublicUrl')}</p>)}
      {data && !missing && data.templates.some((x) => x.status === 'PENDING') && <p className="text-xs text-muted">{t('waBiz.pendingHint')}</p>}
      {error && <p className="text-xs text-due">{error}</p>}
    </div>
  )
}

interface AutoSettings { autoBill: boolean; autoReceipt: boolean; autoReminders: boolean; messageLanguage?: string | null }

/**
 * What goes out by itself from the shop's number: each bill when saved, a receipt when a customer pays, and the
 * morning's payment reminders. Only to customers who agreed to WhatsApp messages (asked on their khata page).
 */
function AutoSend() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const settings = useQuery({ queryKey: ['wa-auto'], queryFn: () => api<AutoSettings>('/v1/whatsapp/business/auto'), retry: false })
  const [saving, setSaving] = useState(false)
  const s = settings.data
  if (!s) return null

  async function save(change: Partial<AutoSettings>) {
    setSaving(true)
    try {
      await api('/v1/whatsapp/business/auto', 'PUT', { ...s, ...change })
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['wa-auto'] }), queryClient.invalidateQueries({ queryKey: ['wa-business-on'] })])
    } catch (e) {
      shownError(e)
    } finally {
      setSaving(false)
    }
  }

  const rows: { key: 'autoBill' | 'autoReceipt' | 'autoReminders'; title: string; hint: string }[] = [
    { key: 'autoBill', title: t('waAuto.bill', 'Send each bill on WhatsApp when it is saved'), hint: t('waAuto.billHint', 'With a link to the bill and what is still due on it.') },
    { key: 'autoReceipt', title: t('waAuto.receipt', 'Send a receipt when a customer pays'), hint: t('waAuto.receiptHint', 'Amount received, date and the balance left on their khata.') },
    { key: 'autoReminders', title: t('waAuto.reminders', 'Send payment reminders by themselves every morning at 10'), hint: t('waAuto.remindersHint', 'The Reminders page list: at most once a week per customer, and never while their payment is waiting to be matched.') },
  ]
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <p className="text-sm font-bold">{t('waAuto.title', 'Send by itself')}</p>
      {rows.map((r) => (
        <label key={r.key} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-line">
          <input type="checkbox" checked={s[r.key]} disabled={saving} onChange={() => void save({ [r.key]: !s[r.key] })} className="mt-0.5 h-5 w-5 shrink-0 accent-[#15803d]" />
          <span className="flex flex-col"><span className="font-semibold">{r.title}</span><span className="text-xs text-muted">{r.hint}</span></span>
        </label>
      ))}
      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold">{t('waAuto.language', 'Language of messages')}</span>
        <select value={s.messageLanguage ?? 'en'} disabled={saving} onChange={(e) => void save({ messageLanguage: e.target.value === 'en' ? null : e.target.value })}
          className="min-h-11 rounded-xl border border-line bg-white px-3">
          <option value="en">English</option>
          <option value="hi">हिंदी</option>
          <option value="gu">ગુજરાતી</option>
        </select>
        <span className="text-xs text-muted">{t('waAuto.languageHint', 'A customer can have their own language in their details. Until Meta approves the Hindi or Gujarati templates, messages go in English.')}</span>
      </label>
      <p className="text-xs text-muted">{t('waAuto.consent', 'Only customers who agreed to WhatsApp messages get these. Each message is charged by Meta (about ₹0.12–0.15 for a bill, receipt or reminder).')}</p>
    </div>
  )
}
