import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { confirmAsk } from '../lib/ask'
import { api } from '../lib/api'
import { formatRupees, whatsAppLink } from '../lib/format'
import { shownError } from '../lib/notify'

interface OfferCustomer { id: string; name: string; phone: string; agreed: boolean }
interface Audience { connected: boolean; agreed: number; costLow: number; costHigh: number; lastSentAt: string | null; customers: OfferCustomer[]; withEmail: number }

const MAX = 300

/**
 * Offers and new-arrival news, only to customers who agreed to offers (separate from reminders). With the shop's own
 * WhatsApp number connected, one button sends to all of them (Meta charges its marketing rate); without it, each
 * customer gets a free tap-to-send link. Every message tells the customer they can reply STOP.
 */
export function OfferMessagesScreen({ shopId, shopName }: { shopId: string; shopName: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'offer-audience']
  const audience = useQuery({ queryKey: key, queryFn: () => api<Audience>('/v1/offer-messages/audience') })
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [tapped, setTapped] = useState<Set<string>>(new Set())
  const [byWhatsApp, setByWhatsApp] = useState(true)
  const [byEmail, setByEmail] = useState(true)
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })

  const message = t('offerMsg.message', 'Namaste {{name}}, news from {{shop}}: {{text}} Reply STOP to stop these offers.', { name: '{{name}}', shop: shopName, text: text.trim() })
  const data = audience.data
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.customers ?? []).filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q))
  }, [data, search])

  async function consent(c: OfferCustomer, given: boolean) {
    if (!(await confirmAsk(given
      ? t('offerMsg.agreeConfirm', 'Did {{name}} say yes to getting offers and new-arrival news on WhatsApp?', { name: c.name })
      : t('offerMsg.stopConfirm', 'Stop offers for {{name}}?', { name: c.name })))) return
    try {
      await api(`/v1/customers/${c.id}/offer-consent`, 'PUT', { given })
      await refresh()
    } catch (e) {
      setNote({ ok: false, text: shownError(e) })
    }
  }

  async function sendAll() {
    if (!data) return
    const wa = byWhatsApp && data.connected
    const mail = byEmail && data.withEmail > 0
    if (!(await confirmAsk([
      wa ? t('offerMsg.sendConfirm', 'Send this offer to {{n}} customers? Meta charges about {{low}}–{{high}} for all of them.', { n: data.agreed, low: formatRupees(data.costLow), high: formatRupees(data.costHigh) }) : '',
      mail ? t('offerMsg.emailConfirm', 'Email it to {{n}} customers (free).', { n: data.withEmail }) : '',
    ].filter(Boolean).join(' ')))) return
    setBusy(true)
    setNote(null)
    try {
      const r = await api<{ queued: number }>('/v1/offer-messages/send', 'POST', { text, whatsApp: wa, email: mail, appUrl: `${location.origin}${location.pathname}` })
      setNote({ ok: true, text: t('offerMsg.queued', 'Sending to {{n}} customers. It goes out over the next few minutes.', { n: r.queued }) })
      setText('')
      await refresh()
    } catch (e) {
      setNote({ ok: false, text: shownError(e) })
    } finally {
      setBusy(false)
    }
  }

  if (audience.isError) return <p className="p-4 text-due">{audience.error.message}</p>
  if (!data) return <p className="p-4 text-muted">…</p>
  const ready = text.trim().length >= 5
  const sentToday = data.lastSentAt != null && Date.now() - new Date(data.lastSentAt).getTime() < 20 * 3600 * 1000
  const agreedList = shown.filter((c) => c.agreed)
  const others = shown.filter((c) => !c.agreed)

  return (
    <div className="flex flex-col gap-4 p-4 lg:mx-auto lg:w-full lg:max-w-4xl">
      <div>
        <h1 className="text-lg font-bold">{t('offerMsg.title', 'Offers and new arrivals')}</h1>
        <p className="text-sm text-muted">{t('offerMsg.hint', 'Tell customers about offers, new stock and festival deals on WhatsApp. Only customers who said yes get these, and they can reply STOP any time.')}</p>
      </div>

      <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
        <label className="flex flex-col gap-1">
          <span className="font-semibold">{t('offerMsg.write', 'Your offer')}</span>
          <textarea value={text} maxLength={MAX} rows={3} onChange={(e) => setText(e.target.value)}
            placeholder={t('offerMsg.placeholder', 'Fresh Alphonso mangoes are in, ₹450 a dozen this week.')}
            className="rounded-xl border border-line p-3 text-base focus:border-brand focus:outline-none" />
          <span className="self-end text-xs text-muted">{text.length}/{MAX}</span>
        </label>
        {ready && (
          <div className="rounded-xl bg-[#effaf3] p-3 text-sm">
            <p className="mb-1 text-xs font-semibold text-[#166534]">{t('offerMsg.preview', 'What customers will see')}</p>
            {message.replace('{{name}}', agreedList[0]?.name ?? 'Ramesh')}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-bold text-brand-deep">{t('offerMsg.agreedCount', 'Agreed to offers: {{n}}', { n: data.agreed })}</span>
          {data.connected && data.agreed > 0 && (
            <span className="text-sm text-muted">{t('offerMsg.cost', 'About {{low}}–{{high}} charged by Meta, plus GST', { low: formatRupees(data.costLow), high: formatRupees(data.costHigh) })}</span>
          )}
        </div>
        {(data.connected || data.withEmail > 0) && (
          <div className="flex flex-wrap gap-2">
            {data.connected && (
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 ring-1 ring-line">
                <input type="checkbox" checked={byWhatsApp} onChange={(e) => setByWhatsApp(e.target.checked)} className="h-5 w-5 accent-[#15803d]" />
                <span className="text-sm font-semibold">{t('offerMsg.byWhatsApp', 'WhatsApp ({{n}})', { n: data.agreed })}</span>
              </label>
            )}
            {data.withEmail > 0 && (
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 ring-1 ring-line">
                <input type="checkbox" checked={byEmail} onChange={(e) => setByEmail(e.target.checked)} className="h-5 w-5 accent-[#15803d]" />
                <span className="text-sm font-semibold">{t('offerMsg.byEmail', 'Email ({{n}}, free)', { n: data.withEmail })}</span>
              </label>
            )}
          </div>
        )}
        {(data.connected || data.withEmail > 0) && (
          <button disabled={!ready || busy || data.agreed === 0 || sentToday || !((byWhatsApp && data.connected) || (byEmail && data.withEmail > 0))} onClick={() => void sendAll()}
            className="min-h-12 self-start rounded-xl bg-[#15803d] px-5 font-bold text-white shadow-sm disabled:opacity-50">
            {busy ? t('offerMsg.sending', 'Sending…') : t('offerMsg.sendNow', 'Send offer')}
          </button>
        )}
        {!data.connected && (
          <p className="rounded-xl bg-[#f6faf9] p-3 text-sm text-muted">{t('offerMsg.notConnected', 'Your shop WhatsApp is not connected, so offers go one by one: tap Send next to each customer below. It costs nothing.')}</p>
        )}
        {sentToday && <p className="text-sm font-semibold text-warn">{t('offerMsg.onePerDay', 'An offer already went out today. Send the next one tomorrow, so customers don\'t get tired of them.')}</p>}
        {note && <p role="status" className={`rounded-xl p-2 text-sm font-semibold ${note.ok ? 'bg-brand-soft text-brand-deep' : 'bg-due-soft text-due'}`}>{note.text}</p>}
      </section>

      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-bold">{t('offerMsg.customers', 'Customers')}</h2>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('offerMsg.search', 'Search name or number')}
            className="min-h-11 rounded-xl border border-line px-3 text-sm focus:border-brand focus:outline-none" />
        </div>
        <p className="text-xs text-muted">{t('offerMsg.askHint', 'Ask at the counter: "May we send you offers on WhatsApp?" Tick only if they say yes.')}</p>
        {[...agreedList, ...others].map((c) => (
          <div key={c.id} className="flex min-h-14 flex-wrap items-center gap-2 border-t border-line py-2">
            <div className="mr-auto min-w-0">
              <p className="truncate font-semibold">{c.name}</p>
              <p className="text-xs text-muted">{c.phone}</p>
            </div>
            {c.agreed ? (
              <>
                <span className="rounded-full bg-[#dcfce7] px-2 py-0.5 text-xs font-bold text-[#166534]">{t('offerMsg.agreed', 'Agreed')}</span>
                {!data.connected && ready && (
                  <a href={whatsAppLink(c.phone, message.replace('{{name}}', c.name))} target="_blank" rel="noreferrer"
                    onClick={() => setTapped((s) => new Set(s).add(c.id))}
                    className={`flex min-h-11 items-center rounded-xl px-4 text-sm font-bold ${tapped.has(c.id) ? 'bg-[#edf2f1] text-muted' : 'bg-[#15803d] text-white'}`}>
                    {tapped.has(c.id) ? t('offerMsg.sent', 'Sent') : t('offerMsg.send', 'Send')}
                  </a>
                )}
                <button onClick={() => void consent(c, false)} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-[#f6faf9]">{t('offerMsg.stop', 'Stop')}</button>
              </>
            ) : (
              <button onClick={() => void consent(c, true)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold hover:bg-[#f6faf9]">{t('offerMsg.markAgreed', 'Said yes')}</button>
            )}
          </div>
        ))}
        {shown.length === 0 && <p className="py-4 text-center text-sm text-muted">{t('offerMsg.none', 'No customers with a phone number yet.')}</p>}
      </section>
    </div>
  )
}
