import { useCustomers } from '../lib/data'
import { PickCustomer } from '../components/PickCustomer'
import { shownLocale } from '../i18n'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Field } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { shrinkPhoto } from '../lib/images'
import { formatPhone, formatRupees } from '../lib/format'
import { navigate } from '../router'
import { ask, confirmAsk } from '../lib/ask'
import { useNow } from '../lib/useNow'
import { shownError, shownDone } from '../lib/notify'

type Source = 'direct' | 'walk_in' | 'make_my_trip' | 'goibibo' | 'booking_com' | 'oyo' | 'airbnb' | 'other'
type Status = 'booked' | 'checked_in' | 'checked_out' | 'cancelled'
interface Room { id: string; name: string; kind: string | null; rate: number; icalImportUrl?: string | null; icalExportPath?: string | null }
interface RatePeriod { id: string; name: string; from: string; to: string; roomId: string | null; rate: number }
interface Stay {
  id: string; number: number; roomId: string; roomName: string; checkIn: string; checkOut: string; nights: number; status: Status; customerId: string | null
  guestName: string; phone: string | null; guests: number; idType: string | null; idLast4: string | null; foreigner: boolean; formCFiledAt: string | null; formCDue: boolean
  rate: number; source: Source; sourceRef: string | null; commission: number; roomTotal: number; charges: { id: string; name: string; amount: number; gstRate?: number | null; roomService?: boolean }[]; total: number
  billId: string | null; note: string | null; bookingId?: string | null; others?: { name: string; idType: string | null; idLast4: string | null }[]
}
type Housekeeping = 'clean' | 'dirty' | 'out_of_order'
interface BoardRow { room: Room; state: 'free' | 'arriving' | 'occupied' | 'leaving'; stay: Stay | null; housekeeping?: Housekeeping; housekeepingNote?: string | null }
interface Passport { surname: string | null; givenNames: string | null; nationality: string | null; passportNumber: string | null; dateOfBirth: string | null; sex: string | null; placeOfIssue: string | null; dateOfIssue: string | null; dateOfExpiry: string | null; visaNumber: string | null; visaType: string | null; visaExpiry: string | null }
interface NightAudit { date: string; rooms: number; outOfOrder: number; sold: number; occupancy: number; roomRevenue: number; averageRate: number; revPar: number; guests: number; arrivals: number; departures: number; noShows: number; roomList: { room: string; state: 'sold' | 'arriving' | 'no_show' | 'out_of_order' | 'empty'; stay: number | null; guest: string | null; guests: number; rate: number }[] }
interface RegisterRow { stay: number; room: string; name: string; mainGuest: boolean; phone: string | null; idType: string | null; idLast4: string | null; foreigner: boolean; checkedInAt: string | null; checkedOutAt: string | null }
interface AdvanceRow { stay: number; room: string; guest: string; receivedAt: string; amount: number; gstRate: number; taxable: number; gst: number; billedLater: boolean }
interface Premises { setting: 'specified' | 'not_specified' | null; specified: boolean; autoSpecified: boolean; highestNightLastYear: number; year: string }
const HK_TONE: Record<Housekeeping, string> = { clean: 'bg-brand-soft text-brand', dirty: 'bg-warn-soft', out_of_order: 'bg-due-soft text-due' }

const ID_TYPES = ['Aadhaar', 'Passport', 'Driving licence', 'Voter ID', 'PAN']
const SOURCES: Source[] = ['direct', 'walk_in', 'make_my_trip', 'goibibo', 'booking_com', 'oyo', 'airbnb', 'other']
const STATE_TONE: Record<BoardRow['state'], string> = { free: 'bg-white', arriving: 'bg-warn-soft', occupied: 'bg-brand-soft', leaving: 'bg-due-soft' }
const day = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** Rooms today (free, arriving, guest in, leaving), the coming stays, and each stay from booking to checkout. */
export function NewStayInline(props: { shopId: string; bookingId: string; date: string; onDone: () => void }) {
  const rooms = useQuery({ queryKey: [props.shopId, 'rooms'], queryFn: () => api<Room[]>('/v1/rooms') }).data ?? []
  if (rooms.length === 0) return null
  return <NewStay shopId={props.shopId} rooms={rooms} roomId={null} bookingId={props.bookingId} startDate={props.date} onDone={() => props.onDone()} />
}

export function RoomsScreen({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState<string | null | false>(false)
  const rooms = useQuery({ queryKey: [shopId, 'rooms'], queryFn: () => api<Room[]>('/v1/rooms') }).data ?? []
  const board = useQuery({ queryKey: [shopId, 'rooms', 'board'], queryFn: () => api<BoardRow[]>('/v1/rooms/board') }).data ?? []
  const stays = useQuery({ queryKey: [shopId, 'stays'], queryFn: () => api<Stay[]>('/v1/stays') }).data ?? []

  if (openId) return <StayPage shopId={shopId} id={openId} onBack={() => setOpenId(null)} />
  const formCDue = stays.filter((s) => s.formCDue)
  return (
    <div className="flex flex-col gap-3 p-4 pb-28">
      <p className="text-sm text-muted">{t('rooms.hint')}</p>
      {rooms.length === 0 ? (isOwner ? <AddRoom shopId={shopId} first /> : <p className="text-muted">{t('rooms.noRooms')}</p>) : (
        <>
          {formCDue.map((s) => (
            <button key={s.id} onClick={() => setOpenId(s.id)} className="rounded-xl bg-due-soft p-3 text-left text-sm font-semibold text-due">{t('rooms.formCDue', { name: s.guestName, room: s.roomName })} →</button>
          ))}
          <h3 className="font-bold">{t('rooms.today')}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {board.map((r) => (
              <div key={r.room.id} className={`flex flex-col rounded-card border border-line ${STATE_TONE[r.state]}`}>
                <button onClick={() => (r.stay ? setOpenId(r.stay.id) : setAdding(r.room.id))} className="flex min-h-20 flex-col p-3 text-left">
                  <span className="font-bold">{r.room.name}{r.room.kind ? ` · ${r.room.kind}` : ''}</span>
                  <span className="text-xs font-semibold">{t(`rooms.state.${r.state}`)}</span>
                  <span className="truncate text-xs text-muted">{r.stay ? `${r.stay.guestName} · ${t('rooms.until', { date: day(r.stay.checkOut) })}` : formatRupees(r.room.rate)}</span>
                </button>
                <Housekeeper shopId={shopId} row={r} />
              </div>
            ))}
          </div>
          {adding !== false ? <NewStay shopId={shopId} rooms={rooms} roomId={adding} onDone={(id) => { setAdding(false); if (id) setOpenId(id) }} /> : <Button onClick={() => setAdding(null)}>{t('rooms.newStay')}</Button>}
          <h3 className="font-bold">{t('rooms.coming')}</h3>
          {stays.filter((s) => s.status === 'booked').length === 0 && <p className="rounded-card bg-white p-3 text-center text-muted">{t('rooms.noneComing')}</p>}
          <ul className="flex flex-col gap-1">
            {stays.filter((s) => s.status === 'booked').map((s) => (
              <li key={s.id}>
                <button onClick={() => setOpenId(s.id)} className="flex min-h-12 w-full items-center gap-2 rounded-xl bg-white px-3 text-left">
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{s.guestName} · {s.roomName}</span><span className="block text-xs text-muted">{day(s.checkIn)} → {day(s.checkOut)} · {t('rooms.nights', { count: s.nights })} · {t(`rooms.source.${s.source}`)}</span></span>
                  <span className="text-sm font-bold">{formatRupees(s.roomTotal)}</span>
                </button>
              </li>
            ))}
          </ul>
          {isOwner && <AddRoom shopId={shopId} />}
          {isOwner && <NightAudit shopId={shopId} />}
          {isOwner && <Register shopId={shopId} />}
          {isOwner && <Advances shopId={shopId} />}
          {isOwner && <RestaurantGst shopId={shopId} />}
          {isOwner && <SeasonPrices shopId={shopId} rooms={rooms} />}
          {isOwner && <Calendars shopId={shopId} />}
        </>
      )}
    </div>
  )
}

function AddRoom({ shopId, first = false }: { shopId: string; first?: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [d, setD] = useState({ name: '', kind: '', rate: '' })
  const [open, setOpen] = useState(first)
  const [message, setMessage] = useState('')
  if (!open) return <button onClick={() => setOpen(true)} className={`min-h-11 text-sm self-start ${btn.add}`}>+ {t('rooms.addRoom')}</button>
  const save = () => api('/v1/rooms', 'POST', { id: crypto.randomUUID(), name: d.name.trim(), kind: d.kind.trim() || null, rate: Number(d.rate) || 0 })
    .then(() => { setD({ name: '', kind: '', rate: '' }); setMessage(shownDone(t('saved'))); void queryClient.invalidateQueries({ queryKey: [shopId, 'rooms'] }) })
    .catch((e: unknown) => setMessage(shownError(e)))
  return (
    <div className="flex flex-col gap-2 rounded-card bg-white p-3">
      <h3 className="font-bold">{t(first ? 'rooms.firstRoom' : 'rooms.addRoom')}</h3>
      <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3 max-sm:[&>*:first-child]:col-span-2">
        <Field label={t('rooms.roomName')} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="101" />
        <Field label={t('rooms.kind')} value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value })} placeholder={t('rooms.kindHint')} />
        <Field label={t('rooms.rate')} value={d.rate} onChange={(e) => setD({ ...d, rate: e.target.value })} inputMode="decimal" />
      </div>
      {message && <p className="text-sm text-muted">{message}</p>}
      <Button disabled={!d.name.trim() || !(Number(d.rate) > 0)} onClick={() => void save()}>{t('save')}</Button>
      {Number(d.rate) > 7500 && <p className="text-xs font-semibold text-due">{t('rooms.gstHint')}</p>}
    </div>
  )
}

function NewStay({ shopId, rooms, roomId, onDone, bookingId, startDate }: { shopId: string; rooms: Room[]; roomId: string | null; onDone: (id?: string) => void; bookingId?: string; startDate?: string }) {
  const nowMs = useNow()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const tomorrow = (() => { const d = new Date(nowMs); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
  const firstRoom = rooms.find((r) => r.id === roomId) ?? rooms[0]
  const next = (iso: string) => { const x = new Date(`${iso}T00:00`); x.setDate(x.getDate() + 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
  const [d, setD] = useState({ roomId: firstRoom?.id ?? '', checkIn: startDate ?? todayIso(), checkOut: startDate ? next(startDate) : tomorrow, customerId: '', guestName: '', phone: '', guests: '2', rate: '', source: 'direct' as Source, sourceRef: '', commission: '', foreigner: false, note: '' })
  const [message, setMessage] = useState('')
  const set = (key: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [key]: e.target.value })
  const select = 'h-12 w-full rounded-xl border border-line bg-white px-3'
  const nights = Math.max(0, Math.round((new Date(`${d.checkOut}T00:00`).getTime() - new Date(`${d.checkIn}T00:00`).getTime()) / 86_400_000))
  const site = !['direct', 'walk_in'].includes(d.source)
  const quote = useQuery({ queryKey: [shopId, 'quote', d.roomId, d.checkIn, d.checkOut], queryFn: () => api<{ nights: number; total: number; nightRates: number[] }>(`/v1/rooms/${d.roomId}/quote?checkIn=${d.checkIn}&checkOut=${d.checkOut}`), enabled: !!d.roomId && nights > 0 }).data
  const seasonal = quote && new Set(quote.nightRates).size > 1
  const estimate = d.rate ? nights * Number(d.rate) : quote?.total ?? 0

  async function save() {
    setMessage('')
    const id = crypto.randomUUID()
    try {
      await api('/v1/stays', 'POST', {
        id, roomId: d.roomId, checkIn: d.checkIn, checkOut: d.checkOut, customerId: d.customerId || null, guestName: d.guestName.trim() || null, phone: d.phone.trim() || null,
        guests: Number(d.guests) || 1, rate: Number(d.rate) || null, source: d.source, bookingId: bookingId ?? null, sourceRef: site ? d.sourceRef.trim() || null : null,
        commission: site ? Number(d.commission) || 0 : 0, foreigner: d.foreigner, note: d.note.trim() || null,
      })
      void queryClient.invalidateQueries({ queryKey: [shopId] })
      onDone(id)
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  const labelled = (label: string, node: React.ReactNode) => <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{label}</span>{node}</label>
  return (
    <div className="flex flex-col gap-2 rounded-card bg-white p-3">
      <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3 max-sm:[&>*:first-child]:col-span-2">
        {labelled(t('rooms.room'), <select value={d.roomId} onChange={(e) => setD({ ...d, roomId: e.target.value })} className={select}>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>)}
        <Field label={t('rooms.checkIn')} type="date" value={d.checkIn} onChange={set('checkIn')} />
        <Field label={t('rooms.checkOut')} type="date" value={d.checkOut} onChange={set('checkOut')} />
      </div>
      <PickCustomer shopId={shopId} value={d.customerId} onChange={(customerId) => setD({ ...d, customerId })} />
      {!d.customerId && <div className="grid grid-cols-2 gap-2"><Field label={t('rooms.guestName')} value={d.guestName} onChange={set('guestName')} /><Field label={t('tables.phone')} value={d.phone} onChange={set('phone')} inputMode="tel" /></div>}
      <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3 max-sm:[&>*:last-child]:col-span-2">
        <Field label={t('rooms.guests')} value={d.guests} onChange={set('guests')} inputMode="numeric" />
        <Field label={t('rooms.ownRate')} value={d.rate} onChange={set('rate')} inputMode="decimal" placeholder={quote ? formatRupees(Math.round(quote.total / Math.max(quote.nights, 1))) : ''} />
        {labelled(t('rooms.sourceLabel'), <select value={d.source} onChange={set('source')} className={select}>{SOURCES.map((s) => <option key={s} value={s}>{t(`rooms.source.${s}`)}</option>)}</select>)}
      </div>
      {site && <div className="grid grid-cols-2 gap-2"><Field label={t('rooms.sourceRef')} value={d.sourceRef} onChange={set('sourceRef')} /><Field label={t('rooms.commission')} value={d.commission} onChange={set('commission')} inputMode="decimal" /></div>}
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={d.foreigner} onChange={(e) => setD({ ...d, foreigner: e.target.checked })} className="h-5 w-5" />{t('rooms.foreigner')}</label>
      <Field label={t('bookings.note')} value={d.note} onChange={set('note')} />
      <p className="font-bold">{t('rooms.estimate', { count: nights, amount: formatRupees(estimate) })}</p>
      {seasonal && !d.rate && <p className="text-xs text-muted">{t('rooms.seasonal', { rates: quote!.nightRates.map((r) => formatRupees(r)).join(' + ') })}</p>}
      {message && <p className="text-sm text-due">{message}</p>}
      <div className="grid grid-cols-[1fr_2fr] gap-2">
        <Button tone="plain" onClick={() => onDone()}>{t('cancel')}</Button>
        <Button disabled={!d.roomId || nights < 1 || !(estimate > 0) || (!d.customerId && d.guestName.trim().length < 2)} onClick={() => void save()}>{t('rooms.book')}</Button>
      </div>
    </div>
  )
}

function StayPage({ shopId, id, onBack }: { shopId: string; id: string; onBack: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const stay = useQuery({ queryKey: [shopId, 'stay', id], queryFn: () => api<Stay>(`/v1/stays/${id}`) }).data
  // What the guest has paid ahead sits on their khata; it comes off the bill at checkout.
  const guest = useCustomers(shopId).customers.find((c) => c.id === stay?.customerId)
  const held = Math.max(0, -(guest?.balance ?? 0))
  const left = Math.max(0, Math.round(((stay?.total ?? 0) - held) * 100) / 100)
  const [form, setForm] = useState<'checkin' | 'charge' | 'advance' | 'checkout' | 'move' | null>(null)
  const rooms = useQuery({ queryKey: [shopId, 'rooms'], queryFn: () => api<Room[]>('/v1/rooms') }).data ?? []
  const [move, setMove] = useState({ roomId: '', keepRate: true })
  const [copied, setCopied] = useState(false)
  const ai = useQuery({ queryKey: ['ai-status'], queryFn: () => api<{ consentedAt: string | null; canReadPhotos: boolean }>('/v1/me/ai') }).data
  const [passport, setPassport] = useState<Passport | null>(null)
  const [reading, setReading] = useState(false)
  const readPassport = async (file: File | undefined) => {
    if (!file) return
    setReading(true)
    setMessage('')
    try {
      if (!ai?.consentedAt) {
        await api('/v1/me/ai/consent', 'POST', { agree: true })
        void queryClient.invalidateQueries({ queryKey: ['ai-status'] })
      }
      setPassport(await api<Passport>(`/v1/stays/${id}/passport-photo`, 'POST', { imageDataUrl: await shrinkPhoto(file, 1600, 1_200_000, false) }))
      setCopied(false)
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setReading(false)
    }
  }
  const [f, setF] = useState({ idType: 'Aadhaar', idNumber: '', name: '', amount: '', mode: 'upi' })
  const [others, setOthers] = useState<{ name: string; idType: string; idNumber: string }[]>([])
  const [message, setMessage] = useState('')
  if (!stay) return <p className="p-4 text-muted">…</p>
  const s = stay

  async function run(path: string, body: unknown) {
    setMessage('')
    try {
      await api(`/v1/stays/${id}/${path}`, 'POST', body)
      setForm(null)
      setF({ ...f, idNumber: '', name: '', amount: '' })
      void queryClient.invalidateQueries({ queryKey: [shopId] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  const line = (label: string, value: string, strong = false) => <div className={`flex justify-between ${strong ? 'font-bold' : ''}`}><span>{label}</span><span>{value}</span></div>
  const live = s.status === 'booked' || s.status === 'checked_in'

  return (
    <div className="flex flex-col gap-3 p-4 pb-28">
      <button onClick={onBack} className="min-h-11 self-start font-semibold text-brand">← {t('rooms.all')}</button>
      <div className="rounded-card bg-white p-4">
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">{t(`rooms.status.${s.status}`)}</span>
        <h2 className="mt-1 text-lg font-bold">#{s.number} {s.guestName} · {t('rooms.roomLabel', { room: s.roomName })}</h2>
        <p className="text-sm text-muted">{day(s.checkIn)} → {day(s.checkOut)} · {t('rooms.nights', { count: s.nights })} · {t('rooms.guestsCount', { count: s.guests })} · {t(`rooms.source.${s.source}`)}{s.sourceRef ? ` (${s.sourceRef})` : ''}</p>
        {s.phone && <p className="text-sm text-muted">{formatPhone(s.phone)}</p>}
        {s.idLast4 && <p className="text-sm text-muted">{t('rooms.idSeen', { type: s.idType, last4: s.idLast4 })}</p>}
        {!!s.others?.length && <p className="text-sm text-muted">{t('rooms.othersLine', { names: s.others.map((o) => (o.idLast4 ? `${o.name} (${o.idType} …${o.idLast4})` : o.name)).join(', ') })}</p>}
        {s.foreigner && s.status !== 'booked' && s.status !== 'cancelled' && (
          <div className="mt-2 rounded-xl bg-ground p-3 text-sm">
            <p className="font-semibold">{t('rooms.formCCopyTitle')}</p>
            <p className="text-xs text-muted">{t('rooms.formCCopyHint')}</p>
            {ai?.canReadPhotos && (
              <label className={`mt-2 flex min-h-11 cursor-pointer items-center justify-center rounded-xl text-sm font-semibold ${btn.add}`}>
                {reading ? t('rooms.passportReading') : passport ? t('rooms.passportAgain') : t('rooms.passportRead')}
                <input type="file" accept="image/*" capture="environment" className="hidden" disabled={reading} onChange={(e) => void readPassport(e.target.files?.[0])} />
              </label>
            )}
            {ai?.canReadPhotos && !ai.consentedAt && <p className="text-xs text-muted">{t('rooms.passportConsent')}</p>}
            {passport && <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-white p-2 text-xs">{formCText(s, passport)}</pre>}
            {passport && <p className="text-xs text-muted">{t('rooms.passportCheck')}</p>}
            <Button tone="plain" className="mt-2 h-11" onClick={() => void navigator.clipboard?.writeText(formCText(s, passport)).then(() => setCopied(true))}>{copied ? t('rooms.copied') : t('rooms.formCCopy')}</Button>
          </div>
        )}
        {s.note && <p className="text-sm text-muted">{s.note}</p>}
        {s.formCDue && (
          <div className="mt-2 rounded-xl bg-due-soft p-3 text-sm">
            <p className="font-semibold text-due">{t('rooms.formCText')}</p>
            <Button tone="plain" className="mt-2 h-11" onClick={() => void run('form-c', {})}>{t('rooms.formCFiled')}</Button>
          </div>
        )}
        <div className="mt-3 flex flex-col gap-1 text-sm">
          {line(t('rooms.roomLine', { count: s.nights, rate: formatRupees(s.rate) }), formatRupees(s.roomTotal))}
          {s.charges.map((c) => <div key={c.id}>{line(c.gstRate != null ? `${c.name} · ${t('rooms.gstAt', { rate: c.gstRate })}` : c.name, formatRupees(c.amount))}</div>)}
          {line(t('total'), formatRupees(s.total), true)}
          {live && held > 0 && line(t('jobs.advance'), `−${formatRupees(Math.min(held, s.total))}`)}
          {live && held > 0 && line(t('pickCustomer.leftToPay'), formatRupees(left), true)}
          {s.commission > 0 && line(t('rooms.commissionLine'), formatRupees(s.commission))}
        </div>
      </div>

      {live && (
        <div className="grid grid-cols-2 gap-2">
          {s.status === 'booked' && <Button onClick={() => setForm('checkin')}>{t('rooms.checkInButton')}</Button>}
          <Button tone="plain" onClick={() => setForm('charge')}>{t('rooms.addCharge')}</Button>
          {<Button tone="plain" onClick={() => setForm('advance')}>{t('rooms.takeAdvance')}</Button>}
          <Button tone="plain" onClick={() => { setForm('move'); setMove({ roomId: rooms.find((r) => r.id !== s.roomId)?.id ?? '', keepRate: true }) }}>{t('rooms.moveButton')}</Button>
          {s.status === 'checked_in' && <Button onClick={() => { setForm('checkout'); setF({ ...f, amount: String(left) }) }}>{t('rooms.checkoutButton')}</Button>}
        </div>
      )}
      {s.billId && <Button tone="plain" onClick={() => navigate(`/print/bill/${s.billId}`)}>{t('print.viewBill')}</Button>}

      {form && (
        <div className="flex flex-col gap-2 rounded-card bg-white p-3">
          <h3 className="font-bold">{t(`rooms.form.${form}`)}</h3>
          {form === 'checkin' && (
            <>
              <div className="grid grid-cols-[1fr_2fr] gap-2">
                <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('rooms.idType')}</span>
                  <select value={f.idType} onChange={(e) => setF({ ...f, idType: e.target.value })} className="h-12 w-full rounded-xl border border-line bg-white px-3">
                    {ID_TYPES.map((x) => <option key={x}>{x}</option>)}
                  </select>
                </label>
                <Field label={t('rooms.idNumber')} value={f.idNumber} onChange={(e) => setF({ ...f, idNumber: e.target.value })} autoComplete="off" />
              </div>
              <p className="text-xs text-muted">{t('rooms.idHint')}</p>
              {s.guests > 1 && (
                <div className="flex flex-col gap-2 border-t border-line pt-2">
                  <p className="font-semibold">{t('rooms.otherGuests')}</p>
                  {others.map((o, i) => (
                    <div key={i} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3 max-sm:[&>*:first-child]:col-span-2">
                      <Field label={t('rooms.otherName')} value={o.name} onChange={(e) => setOthers(others.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                      <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('rooms.idType')}</span>
                        <select value={o.idType} onChange={(e) => setOthers(others.map((x, j) => (j === i ? { ...x, idType: e.target.value } : x)))} className="h-12 w-full rounded-xl border border-line bg-white px-2">
                          {ID_TYPES.map((x) => <option key={x}>{x}</option>)}
                        </select>
                      </label>
                      <Field label={t('rooms.idNumber')} value={o.idNumber} onChange={(e) => setOthers(others.map((x, j) => (j === i ? { ...x, idNumber: e.target.value } : x)))} autoComplete="off" />
                    </div>
                  ))}
                  {others.length < s.guests - 1 && <button onClick={() => setOthers([...others, { name: '', idType: 'Aadhaar', idNumber: '' }])} className={`min-h-11 self-start text-sm ${btn.add}`}>{t('rooms.addOther')}</button>}
                  <p className="text-xs text-muted">{t('rooms.otherHint')}</p>
                </div>
              )}
            </>
          )}
          {form === 'move' && (
            <>
              <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('rooms.moveTo')}</span>
                <select value={move.roomId} onChange={(e) => setMove({ ...move, roomId: e.target.value })} className="h-12 w-full rounded-xl border border-line bg-white px-3">
                  {rooms.filter((r) => r.id !== s.roomId).map((r) => <option key={r.id} value={r.id}>{r.name}{r.kind ? ` · ${r.kind}` : ''} · {formatRupees(r.rate)}</option>)}
                </select>
              </label>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={move.keepRate} onChange={(e) => setMove({ ...move, keepRate: e.target.checked })} className="h-5 w-5" />{t('rooms.keepRate', { rate: formatRupees(s.rate) })}</label>
              <p className="text-xs text-muted">{t(s.status === 'checked_in' ? 'rooms.moveHintIn' : 'rooms.moveHintBooked')}</p>
            </>
          )}
          {form === 'charge' && <Field label={t('rooms.chargeName')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t('rooms.chargeHint')} />}
          {(form === 'charge' || form === 'advance' || form === 'checkout') && (
            <div className="grid grid-cols-2 gap-2">
              <Field label={t(form === 'checkout' ? 'jobs.paidNow' : 'jobs.amount')} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} inputMode="decimal" />
              {form !== 'charge' && (
                <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('jobs.mode')}</span>
                  <select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} className="h-12 w-full rounded-xl border border-line bg-white px-3"><option value="upi">UPI</option><option value="cash">{t('cash')}</option></select>
                </label>
              )}
            </div>
          )}
          {form === 'checkout' && <p className="text-xs text-muted">{t(s.customerId ? 'rooms.checkoutKhata' : 'rooms.checkoutCash', { amount: formatRupees(s.total) })}</p>}
          {message && <p className="text-sm text-due">{message}</p>}
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button tone="plain" onClick={() => setForm(null)}>{t('cancel')}</Button>
            <Button disabled={form === 'move' && !move.roomId} onClick={() => void (form === 'move' ? run('move', move) : form === 'checkin' ? run('check-in', { idType: f.idType, idNumber: f.idNumber, others: others.filter((o) => o.name.trim()).map((o) => ({ name: o.name.trim(), idType: o.idNumber.trim() ? o.idType : null, idNumber: o.idNumber.trim() || null })) })
              : form === 'charge' ? run('charges', { id: crypto.randomUUID(), name: f.name.trim(), amount: Number(f.amount) })
              : form === 'advance' ? run('advance', { amount: Number(f.amount), mode: f.mode })
              : run('checkout', { billId: crypto.randomUUID(), paidAmount: Number(f.amount) || 0, mode: f.mode }))}>{t('save')}</Button>
          </div>
        </div>
      )}
      {!form && message && <p className="text-sm text-due">{message}</p>}
      {s.status === 'booked' && <button onClick={async () => { if ((await confirmAsk(t('rooms.cancelConfirm')))) void run('cancel', {}) }} className={`min-h-11 text-sm ${btn.dangerOutline}`}>{t('rooms.cancel')}</button>}
    </div>
  )
}

/** Season and date prices: from a date to a date, one room or all rooms go for a different rate a night. */
function SeasonPrices({ shopId, rooms }: { shopId: string; rooms: Room[] }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const periods = useQuery({ queryKey: [shopId, 'room-rates'], queryFn: () => api<RatePeriod[]>('/v1/room-rates') }).data ?? []
  const [d, setD] = useState({ name: '', from: '', to: '', roomId: '', rate: '' })
  const [message, setMessage] = useState('')
  const run = (path: string, body: unknown) => api(path, 'POST', body)
    .then(() => { setD({ name: '', from: '', to: '', roomId: '', rate: '' }); setMessage(''); void queryClient.invalidateQueries({ queryKey: [shopId] }) })
    .catch((e: unknown) => setMessage(shownError(e)))
  const roomName = (id: string | null) => (id ? rooms.find((r) => r.id === id)?.name ?? '' : t('rooms.allRooms'))
  return (
    <details className="rounded-card bg-white p-3">
      <summary className="min-h-11 cursor-pointer font-bold">{t('rooms.seasonTitle', { count: periods.length })}</summary>
      <p className="text-xs text-muted">{t('rooms.seasonHint')}</p>
      <ul className="my-2 flex flex-col gap-1">
        {periods.map((p) => (
          <li key={p.id} className="flex min-h-11 items-center gap-2 text-sm">
            <span className="min-w-0 flex-1"><span className="font-semibold">{p.name}</span> · {day(p.from)} – {day(p.to)} · {roomName(p.roomId)}</span>
            <span className="font-bold">{formatRupees(p.rate)}</span>
            <button onClick={() => void run(`/v1/room-rates/${p.id}/remove`, {})} className={`min-h-11 ${btn.dangerOutline}`}>{t('rooms.remove')}</button>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('rooms.seasonName')} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder={t('rooms.seasonNameHint')} />
        <label className="block"><span className="mb-1 block text-sm font-semibold text-muted">{t('rooms.room')}</span>
          <select value={d.roomId} onChange={(e) => setD({ ...d, roomId: e.target.value })} className="h-12 w-full rounded-xl border border-line bg-white px-3">
            <option value="">{t('rooms.allRooms')}</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <Field label={t('rooms.firstNight')} type="date" value={d.from} onChange={(e) => setD({ ...d, from: e.target.value })} />
        <Field label={t('rooms.lastNight')} type="date" value={d.to} onChange={(e) => setD({ ...d, to: e.target.value })} />
        <Field label={t('rooms.rate')} value={d.rate} onChange={(e) => setD({ ...d, rate: e.target.value })} inputMode="decimal" />
      </div>
      {message && <p className="text-sm text-due">{message}</p>}
      <Button className="mt-2 w-full" disabled={d.name.trim().length < 2 || !d.from || !d.to || !(Number(d.rate) > 0)}
        onClick={() => void run('/v1/room-rates', { id: crypto.randomUUID(), name: d.name.trim(), from: d.from, to: d.to, roomId: d.roomId || null, rate: Number(d.rate) })}>{t('rooms.addSeason')}</Button>
    </details>
  )
}

/**
 * Booking-site calendars (iCal): paste the site's link for a room to bring its bookings in, and give the site this
 * room's own link so nights booked here show as taken there. Real two-way links with the sites need their partner
 * programmes or a channel manager; calendar links are what every site offers to small properties.
 */
function Calendars({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const rooms = useQuery({ queryKey: [shopId, 'room-calendars'], queryFn: () => api<Room[]>('/v1/rooms/calendars') }).data ?? []
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<Record<string, string>>({})
  async function save(room: Room, sync: boolean) {
    try {
      if (urls[room.id] !== undefined) await api(`/v1/rooms/${room.id}/ical`, 'PUT', { importUrl: urls[room.id].trim() || null })
      if (sync) {
        const r = await api<{ added: number; skipped: number; problems: string[] }>(`/v1/rooms/${room.id}/ical/sync`, 'POST', {})
        setMessage({ ...message, [room.id]: [t('rooms.synced', r), ...r.problems].join('\n') })
      } else setMessage({ ...message, [room.id]: t('saved') })
      void queryClient.invalidateQueries({ queryKey: [shopId] })
    } catch (e) {
      setMessage({ ...message, [room.id]: shownError(e) })
    }
  }
  return (
    <details className="rounded-card bg-white p-3">
      <summary className="min-h-11 cursor-pointer font-bold">{t('rooms.calendarsTitle')}</summary>
      <p className="text-xs text-muted">{t('rooms.calendarsHint')}</p>
      <ul className="mt-2 flex flex-col gap-3">
        {rooms.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 border-t border-line pt-2">
            <p className="font-semibold">{t('rooms.roomLabel', { room: r.name })}</p>
            <Field label={t('rooms.siteLink')} value={urls[r.id] ?? r.icalImportUrl ?? ''} onChange={(e) => setUrls({ ...urls, [r.id]: e.target.value })} placeholder="https://www.airbnb.co.in/calendar/ical/…" />
            <div className="grid grid-cols-2 gap-2">
              <Button tone="plain" onClick={() => void save(r, false)}>{t('save')}</Button>
              <Button disabled={!(urls[r.id] ?? r.icalImportUrl)} onClick={() => void save(r, true)}>{t('rooms.bringIn')}</Button>
            </div>
            {r.icalExportPath && (
              <div className="rounded-xl bg-ground p-2 text-xs">
                <p className="font-semibold">{t('rooms.ourLink')}</p>
                <p className="break-all font-mono">{`${window.location.origin}${r.icalExportPath}`}</p>
                <button onClick={() => void navigator.clipboard?.writeText(`${window.location.origin}${r.icalExportPath}`)} className="min-h-11 font-semibold text-brand">{t('payPage.copy')}</button>
              </div>
            )}
            {message[r.id] && <p className="whitespace-pre-line text-sm text-muted">{message[r.id]}</p>}
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Housekeeping under each room: dirty after checkout, cleaned, or out of order with the reason. */
function Housekeeper({ shopId, row }: { shopId: string; row: BoardRow }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const state = row.housekeeping ?? 'clean'
  const set = async (next: Housekeeping) => {
    const note = next === 'out_of_order' ? await ask(t('rooms.outAsk')) : null
    if (next === 'out_of_order' && !note?.trim()) return
    try {
      await api(`/v1/rooms/${row.room.id}/housekeeping`, 'POST', { state: next, note: note?.trim() || null })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'rooms'] })
    } catch (e) {
      shownError(e)
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-1 border-t border-line px-2 py-1">
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${HK_TONE[state]}`}>{t(`rooms.hk.${state}`)}{row.housekeepingNote ? ` · ${row.housekeepingNote}` : ''}</span>
      {state !== 'clean' && <button onClick={() => void set('clean')} className="min-h-11 px-1 text-xs font-semibold text-brand">{t('rooms.markClean')}</button>}
      {state === 'clean' && !row.stay && <button onClick={() => void set('dirty')} className="min-h-11 px-1 text-xs font-semibold text-muted">{t('rooms.markDirty')}</button>}
      {state !== 'out_of_order' && row.state === 'free' && <button onClick={() => void set('out_of_order')} className="min-h-11 px-1 text-xs font-semibold text-due">{t('rooms.markOut')}</button>}
    </div>
  )
}

const stamp = (iso: string | null) => (iso ? new Date(iso).toLocaleString(shownLocale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—')

/** The police register: every person checked in over the dates, with the ID seen. */
function Register({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [back] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 6); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  const [range, setRange] = useState({ from: back, to: todayIso() })
  const rows = useQuery({ queryKey: [shopId, 'stays', 'register', range], queryFn: () => api<RegisterRow[]>(`/v1/stays/register?from=${range.from}&to=${range.to}`), enabled: open }).data
  return (
    <details className="rounded-card bg-white p-3" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="min-h-11 cursor-pointer font-bold">{t('rooms.registerTitle')}</summary>
      <p className="text-xs text-muted">{t('rooms.registerHint')}</p>
      <div className="my-2 grid grid-cols-2 gap-2">
        <Field label={t('rooms.checkIn')} type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        <Field label={t('rooms.checkOut')} type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
      </div>
      {rows && rows.length === 0 && <p className="text-sm text-muted">{t('rooms.registerEmpty')}</p>}
      <ul className="flex flex-col gap-1">
        {rows?.map((r, i) => (
          <li key={i} className={`text-sm ${r.mainGuest ? 'border-t border-line pt-1' : 'pl-4'}`}>
            <span className="font-semibold">#{r.stay} · {t('rooms.roomLabel', { room: r.room })} · {r.name}</span>{r.mainGuest && <span className="text-xs text-muted"> ({t('rooms.mainGuest')})</span>}
            <span className="block text-xs text-muted">{r.idLast4 ? `${r.idType} …${r.idLast4}` : '—'}{r.phone ? ` · ${formatPhone(r.phone)}` : ''}{r.foreigner ? ' · Form C' : ''} · {t('rooms.inOut')}: {stamp(r.checkedInAt)} / {stamp(r.checkedOutAt)}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Advances for rooms not yet billed this month, with the GST due on each. */
function Advances({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const rows = useQuery({ queryKey: [shopId, 'stays', 'advances'], queryFn: () => api<AdvanceRow[]>('/v1/stays/advances'), enabled: open }).data
  return (
    <details className="rounded-card bg-white p-3" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="min-h-11 cursor-pointer font-bold">{t('rooms.advancesTitle')}</summary>
      <p className="text-xs text-muted">{t('rooms.advancesHint')}</p>
      {rows && rows.length === 0 && <p className="mt-2 text-sm text-muted">{t('rooms.advancesEmpty')}</p>}
      <ul className="mt-2 flex flex-col gap-1 text-sm">
        {rows?.map((r, i) => (
          <li key={i} className="flex justify-between gap-2 border-t border-line pt-1">
            <span>#{r.stay} · {r.room} · {r.guest}<span className="block text-xs text-muted">{stamp(r.receivedAt)} · {formatRupees(r.amount)}{r.billedLater ? ` · ${t('rooms.billedLater')}` : ''}</span></span>
            <span className="text-right">{t('rooms.taxable')} {formatRupees(r.taxable)}<span className="block font-bold">{t('rooms.gst')} {r.gstRate}% {formatRupees(r.gst)}</span></span>
          </li>
        ))}
      </ul>
      {rows && rows.length > 0 && <p className="mt-2 text-right font-bold">{t('rooms.gst')} {formatRupees(rows.reduce((a, r) => a + r.gst, 0))}</p>}
    </details>
  )
}

/** Restaurant GST for a hotel: worked out from last year's room prices, or declared by the owner. */
function RestaurantGst({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const premises = useQuery({ queryKey: [shopId, 'premises'], queryFn: () => api<Premises>('/v1/table-orders/premises') }).data
  if (!premises) return null
  const save = (setting: string) => api('/v1/table-orders/premises', 'PUT', { setting: setting || null })
    .then(() => queryClient.invalidateQueries({ queryKey: [shopId, 'premises'] })).catch((e: unknown) => shownError(e))
  return (
    <details className="rounded-card bg-white p-3">
      <summary className="min-h-11 cursor-pointer font-bold">{t('rooms.premisesTitle')} · {premises.specified ? '18%' : '5%'}</summary>
      <p className="text-xs text-muted">{t('rooms.premisesHint')}</p>
      <p className="mt-2 text-sm font-semibold">{t('rooms.premisesNow', { year: premises.year, rate: premises.specified ? 18 : 5 })}</p>
      <p className="text-xs text-muted">{t('rooms.premisesHighest', { amount: formatRupees(premises.highestNightLastYear) })}</p>
      <select value={premises.setting ?? ''} onChange={(e) => void save(e.target.value)} aria-label={t('rooms.premisesTitle')} className="mt-2 h-12 w-full rounded-xl border border-line bg-white px-3">
        <option value="">{t('rooms.premises.auto')}</option>
        <option value="specified">{t('rooms.premises.specified')}</option>
        <option value="not_specified">{t('rooms.premises.not_specified')}</option>
      </select>
    </details>
  )
}

/**
 * What the FRRO's Form C asks for, filled with what the app knows and blanks for the rest (passport and visa details
 * are not kept here), to paste into indianfrro.gov.in within 24 hours of arrival.
 */
function formCText(s: Stay, p?: Passport | null) {
  const v = (x: string | null | undefined) => x || '____'
  return [
    p?.surname || p?.givenNames ? `Surname: ${v(p?.surname)}  Given names: ${v(p?.givenNames)}` : `Name: ${s.guestName}`,
    p?.passportNumber ? `Passport no.: ${p.passportNumber}` : `Passport no.: ____ (ending ${s.idType === 'Passport' && s.idLast4 ? s.idLast4 : '____'})`,
    `Place of issue: ${v(p?.placeOfIssue)}  Date of issue: ${v(p?.dateOfIssue)}  Valid till: ${v(p?.dateOfExpiry)}`,
    `Nationality: ${v(p?.nationality)}`, `Date of birth: ${v(p?.dateOfBirth)}  Sex: ${v(p?.sex)}`,
    `Visa no.: ${v(p?.visaNumber)}  Type: ${v(p?.visaType)}  Valid till: ${v(p?.visaExpiry)}`, 'Date of arrival in India: ____', 'Arrived from (city, country): ____',
    `Arrival at this hotel: ${s.checkIn}`, `Expected departure: ${s.checkOut}`, `Room: ${s.roomName}`, `Guests: ${s.guests}`,
    s.phone ? `Phone in India: ${s.phone}` : 'Phone in India: ____', 'Next destination: ____', 'Purpose of visit: ____',
    ...(s.others ?? []).map((o) => `Also staying: ${o.name}${o.idLast4 ? ` (${o.idType} …${o.idLast4})` : ''}`),
  ].join('\n')
}

/** The night audit: every room tonight (or a past night), rooms sold, occupancy, average rate and no-shows. */
function NightAudit({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(todayIso)
  const a = useQuery({ queryKey: [shopId, 'stays', 'night-audit', date], queryFn: () => api<NightAudit>(`/v1/stays/night-audit?date=${date}`), enabled: open }).data
  const tile = (label: string, value: string) => <div className="rounded-xl bg-ground p-2 text-center"><span className="block text-xs text-muted">{label}</span><b>{value}</b></div>
  return (
    <details className="rounded-card bg-white p-3" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="min-h-11 cursor-pointer font-bold">{t('rooms.auditTitle')}</summary>
      <p className="text-xs text-muted">{t('rooms.auditHint')}</p>
      <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label={t('tables.date')} className="my-2 h-11 rounded-xl border border-line bg-white px-2 font-bold" />
      {a && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {tile(t('rooms.auditSold'), `${a.sold} / ${a.rooms - a.outOfOrder}`)}
            {tile(t('rooms.auditOccupancy'), `${a.occupancy}%`)}
            {tile(t('rooms.auditRevenue'), formatRupees(a.roomRevenue))}
            {tile(t('rooms.auditAdr'), formatRupees(a.averageRate))}
            {tile(t('rooms.auditRevPar'), formatRupees(a.revPar))}
            {tile(t('rooms.auditGuests'), String(a.guests))}
          </div>
          <p className="mt-2 text-sm text-muted">{t('rooms.auditMoves', { arrivals: a.arrivals, departures: a.departures, noShows: a.noShows, outOfOrder: a.outOfOrder })}</p>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {a.roomList.map((r) => (
              <li key={r.room} className={`flex justify-between gap-2 border-t border-line pt-1 ${r.state === 'no_show' || r.state === 'out_of_order' ? 'text-due' : ''}`}>
                <span><b>{r.room}</b> · {t(`rooms.audit.${r.state}`)}{r.guest ? ` · #${r.stay} ${r.guest}` : ''}</span>
                <span>{r.rate > 0 ? formatRupees(r.rate) : ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  )
}
