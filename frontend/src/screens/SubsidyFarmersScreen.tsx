import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DataTable, type Column } from '../components/DataTable'
import { FarmerListUpload } from '../components/FarmerListUpload'
import { Button, Drawer, Field, Input, Select } from '../components/ui'
import { addText, shownLocale } from '../i18n'
import { subsidyFarmersText } from '../i18n/subsidyFarmers'
import { api } from '../lib/api'
import { formatDateTime, indiaToday, whatsAppLink } from '../lib/format'
import { notify } from '../lib/notify'

addText(subsidyFarmersText)

type Stage = 'on_list' | 'visited' | 'contact' | 'quoted' | 'permit' | 'sold' | 'papers' | 'checked' | 'paid' | 'claim_rejected' | 'lost'
const STAGES: Stage[] = ['on_list', 'visited', 'contact', 'quoted', 'permit', 'sold', 'papers', 'checked', 'paid', 'claim_rejected', 'lost']
const PERMISSIONS = ['signed_slip', 'whats_app', 'in_shop', 'other'] as const

interface Farmer {
  id: string; referenceNo: string; name: string; district: string | null; block: string | null; panchayat: string | null; village: string | null; implement: string; make: string | null
  appliedOn: string | null; portalStatus: string | null; scheme: string | null; newlySelected: boolean; stage: Stage; nextOn: string | null; permitExpiresOn: string | null; lostReason: string | null
  assignedToUserId: string | null; assignedToName: string | null; phone: string | null; permissionHow: string | null; permissionOn: string | null; doNotContact: boolean; listedAt: string
  billId: string | null; billNo: string | null; otherMachines?: string[] | null; notes?: { id: string; text: string; at: string; by: string | null }[] | null
}
interface Place { block: string | null; panchayat: string | null; village: string | null; selected: number; total: number }
interface Summary {
  selected: number; waiting: number; new: number; dueToday: number; permitsEnding: number; sold: number; lastListAt: string | null
  machines: { name: string; selected: number; total: number }[]; places: Place[]
}
const PAGE = 100

const addDays = (n: number) => new Date(Date.parse(`${indiaToday()}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const daysTo = (iso: string) => Math.round((Date.parse(iso) - Date.parse(indiaToday())) / 86_400_000)
const day = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })
const TONE: Record<Stage, string> = {
  on_list: 'bg-slate-100 text-slate-700', visited: 'bg-blue-50 text-blue-700', contact: 'bg-blue-50 text-blue-700', quoted: 'bg-violet-50 text-violet-700', permit: 'bg-warn-soft text-warn-ink',
  sold: 'bg-brand-soft text-brand', papers: 'bg-brand-soft text-brand', checked: 'bg-brand-soft text-brand', paid: 'bg-brand text-white', claim_rejected: 'bg-due-soft text-due', lost: 'bg-slate-100 text-slate-600',
}
const pill = 'inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold'
const closed = (f: Farmer) => f.billId !== null || f.stage === 'lost'

function SchemePill({ farmer }: { farmer: Farmer }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={`${pill} ${farmer.scheme ? 'bg-brand-soft text-brand' : 'bg-slate-100 text-slate-600'}`}>{farmer.scheme ? t('sf.selectedPill', { scheme: farmer.scheme }) : t('sf.waitingPill')}</span>
      {farmer.newlySelected && <span className={`${pill} bg-blue-600 text-white`}>{t('sf.newPill')}</span>}
    </span>
  )
}

/** What to do next: the permit's last days first, then the visit or call. */
function NextText({ farmer }: { farmer: Farmer }) {
  const { t } = useTranslation()
  if (closed(farmer)) return <span className="text-muted">{farmer.billNo ? t('sf.billShort', { no: farmer.billNo }) : farmer.lostReason ?? '–'}</span>
  const left = farmer.permitExpiresOn ? daysTo(farmer.permitExpiresOn) : null
  return (
    <span className="flex flex-col">
      {left !== null && <b className={left <= 3 ? 'text-due' : ''}>{left < 0 ? t('sf.permitOver', { date: day(farmer.permitExpiresOn!) }) : t('sf.permitTill', { date: day(farmer.permitExpiresOn!) })}</b>}
      {farmer.doNotContact ? <span className="font-semibold text-due">{t('sf.dncShort')}</span>
        : farmer.nextOn ? <span className={daysTo(farmer.nextOn) <= 0 ? 'font-semibold text-due' : ''}>{t(farmer.phone ? 'sf.followOn' : 'sf.visitOn', { date: day(farmer.nextOn) })}</span>
          : left === null && <span className="text-muted">–</span>}
    </span>
  )
}

/**
 * The government's subsidy list and the shop's own follow-up in one window: who is selected, in which village, for which
 * machine, and how far the shop has got with them, up to the bill and the subsidy paid.
 */
export function SubsidyFarmersScreen({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const [f, setF] = useState({ selection: 'selected', stage: '', machine: '', block: '', panchayat: '', village: '', q: '', due: false, mine: false })
  const [page, setPage] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const set = (change: Partial<typeof f>) => { setF({ ...f, ...change }); setPage(0) }
  const summary = useQuery({ queryKey: [shopId, 'subsidy-farmers', 'summary'], queryFn: () => api<Summary>('/v1/subsidy-farmers/summary') }).data
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(f)) if (v) params.set(k, String(v).trim())
  if (page) params.set('page', String(page))
  const list = useQuery({ queryKey: [shopId, 'subsidy-farmers', 'list', params.toString()], queryFn: () => api<{ items: Farmer[]; total: number }>(`/v1/subsidy-farmers?${params}`), placeholderData: (old) => old })
  const rows = list.data?.items ?? []
  const total = list.data?.total ?? 0

  const places = summary?.places ?? []
  const names = (key: 'block' | 'panchayat' | 'village', within: Place[]) => {
    const counts = new Map<string, number>()
    for (const p of within) if (p[key]) counts.set(p[key]!, (counts.get(p[key]!) ?? 0) + (f.selection === 'selected' ? p.selected : f.selection === 'waiting' ? p.total - p.selected : p.total))
    return [...counts].sort((a, b) => a[0].localeCompare(b[0]))
  }
  const inBlock = places.filter((p) => !f.block || p.block === f.block)
  const inPanchayat = inBlock.filter((p) => !f.panchayat || p.panchayat === f.panchayat)
  const pick = (key: 'block' | 'panchayat' | 'village', within: Place[], reset: Partial<typeof f>) => (
    <Select small aria-label={t(`sf.${key}`)} value={f[key]} onChange={(e) => set({ ...reset, [key]: e.target.value })} className="w-full">
      <option value="">{t(`sf.all_${key}`)}</option>
      {names(key, within).map(([name, n]) => <option key={name} value={name}>{name} ({n})</option>)}
    </Select>
  )

  const ALL = { selection: '', stage: '', due: false, mine: false }
  const tiles: [string, number | undefined, string, boolean, Partial<typeof f>][] = [
    ['sf.selected', summary?.selected, 'text-brand', f.selection === 'selected' && !f.due && !f.stage, { ...ALL, selection: 'selected' }],
    ['sf.new', summary?.new, 'text-blue-700', f.selection === 'new', { ...ALL, selection: 'new' }],
    ['sf.dueToday', summary?.dueToday, 'text-due', f.due, { ...ALL, due: true }],
    ['sf.permitsEnding', summary?.permitsEnding, 'text-warn-ink', f.stage === 'permit', { ...ALL, stage: 'permit' }],
    ['sf.waiting', summary?.waiting, 'text-ink', f.selection === 'waiting', { ...ALL, selection: 'waiting' }],
  ]
  const place = (x: Farmer) => [x.village, x.panchayat !== x.village ? x.panchayat : null].filter(Boolean).join(', ')
  const columns: Column<Farmer>[] = [
    { key: 'name', header: t('sf.farmer'), render: (x) => <b>{x.name}</b>, csv: (x) => x.name },
    { key: 'ref', header: t('sf.refNo'), render: (x) => <span className="flex flex-col">{x.referenceNo}{x.appliedOn && <span className="text-xs text-muted">{t('sf.appliedOn', { date: day(x.appliedOn) })}</span>}</span>, csv: (x) => x.referenceNo },
    { key: 'village', header: t('sf.village'), render: (x) => <span className="flex flex-col">{x.village ?? '–'}<span className="text-xs text-muted">{x.panchayat}</span></span>, csv: (x) => place(x) },
    { key: 'machine', header: t('sf.machine'), render: (x) => <span className="flex max-w-64 flex-col">{x.implement}{x.make && <span className="text-xs font-semibold text-warn-ink">{t('sf.makeOnPortal', { make: x.make })}</span>}</span>, csv: (x) => x.implement },
    { key: 'scheme', header: t('sf.scheme'), render: (x) => <SchemePill farmer={x} />, csv: (x) => x.scheme },
    { key: 'stage', header: t('sf.ourStep'), render: (x) => <span className="flex flex-col items-start gap-0.5"><span className={`${pill} ${TONE[x.stage]}`}>{t(`sf.s_${x.stage}`)}</span>{x.assignedToName && <span className="text-xs text-muted">{x.assignedToName}</span>}</span>, csv: (x) => t(`sf.s_${x.stage}`) },
    { key: 'phone', header: t('sf.contact'), render: (x) => x.doNotContact ? <span className="font-semibold text-due">{t('sf.dncShort')}</span> : x.phone ? <span className="whitespace-nowrap">{x.phone}</span> : <span className="font-semibold text-brand">{t('sf.addShort')}</span>, csv: (x) => x.phone },
    { key: 'next', header: t('sf.next'), render: (x) => <NextText farmer={x} />, csv: (x) => x.nextOn },
  ]

  const none = summary && summary.selected + summary.waiting === 0
  return (
    <div className="flex flex-col gap-3 p-4 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold">{t('sf.title')}</h1>
          <p className="text-sm text-muted">{summary?.lastListAt ? t('sf.lastList', { date: formatDateTime(summary.lastListAt) }) : t('sf.hint')}</p>
        </div>
        {isOwner && <Button onClick={() => setUploading(true)}>{t('sf.add')}</Button>}
      </div>

      {none ? (
        <section className="flex flex-col gap-2 rounded-card bg-white p-5 text-sm shadow-sm">
          <b className="text-base">{t('sf.emptyTitle')}</b>
          <p className="text-muted">{t(isOwner ? 'sf.emptyHow' : 'sf.emptyStaff')}</p>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-2 text-center lg:grid-cols-5">
            {tiles.map(([key, n, tone, on, to]) => (
              <button key={key} type="button" onClick={() => set(to)} aria-pressed={on} className={`rounded-card border-2 bg-white p-2 shadow-sm ${on ? 'border-brand' : 'border-transparent'}`}>
                <b className={`block text-2xl ${tone}`}>{n ?? '–'}</b><span className="text-xs text-muted">{t(key)}</span>
              </button>
            ))}
          </section>
          <section className="grid grid-cols-2 gap-2 lg:grid-cols-6">
            <Input small type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t('sf.search')} aria-label={t('sf.search')} className="col-span-2 lg:col-span-1" />
            <Select small aria-label={t('sf.machine')} value={f.machine} onChange={(e) => set({ machine: e.target.value })} className="w-full">
              <option value="">{t('sf.all_machine')}</option>
              {(summary?.machines ?? []).map((m) => <option key={m.name} value={m.name}>{m.name} ({f.selection === 'selected' ? m.selected : f.selection === 'waiting' ? m.total - m.selected : m.total})</option>)}
            </Select>
            {pick('block', places, { panchayat: '', village: '' })}
            {pick('panchayat', inBlock, { village: '' })}
            {pick('village', inPanchayat, {})}
            <Select small aria-label={t('sf.ourStep')} value={f.stage} onChange={(e) => set({ stage: e.target.value })} className="w-full">
              <option value="">{t('sf.all_stage')}</option>
              {STAGES.map((s) => <option key={s} value={s}>{t(`sf.s_${s}`)}</option>)}
            </Select>
          </section>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button type="button" aria-pressed={f.mine} onClick={() => set({ mine: !f.mine })} className={`min-h-10 rounded-full px-4 font-semibold ${f.mine ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{t('sf.mine')}</button>
            <button type="button" aria-pressed={f.selection === '' && !f.due && !f.stage} onClick={() => set(ALL)} className={`min-h-10 rounded-full px-4 font-semibold ${f.selection === '' && !f.due && !f.stage ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{t('sf.everyone')}</button>
            <span className="text-muted">{t('sf.count', { count: total })}</span>
          </div>

          <DataTable columns={columns} rows={rows} rowKey={(x) => x.id} onRowClick={(x) => setOpenId(x.id)} selectedKey={openId} label={t('sf.title')} download={total <= PAGE ? 'subsidy-farmers' : undefined}
            empty={list.isSuccess ? <p className="rounded-card bg-white p-4 text-center text-muted">{t('sf.noMatch')}</p> : <p className="p-4 text-center text-muted">…</p>}
            renderCard={(x) => (
              <button type="button" onClick={() => setOpenId(x.id)} className="mb-2 flex w-full flex-col gap-1 rounded-card bg-white p-3 text-left text-sm shadow-sm">
                <span className="flex w-full items-start justify-between gap-2"><b className="text-base">{x.name}</b><span className={`shrink-0 ${pill} ${TONE[x.stage]}`}>{t(`sf.s_${x.stage}`)}</span></span>
                <span>{x.implement}</span>
                <span className="text-muted">{place(x)}</span>
                <span className={x.phone ? 'font-semibold' : 'text-muted'}>{x.phone ?? t(x.doNotContact ? 'sf.dncShort' : 'sf.noNumber')}</span>
                <span className="flex w-full items-end justify-between gap-2"><SchemePill farmer={x} /><span className="text-right"><NextText farmer={x} /></span></span>
              </button>
            )} />
          {total > PAGE && (
            <div className="flex items-center justify-center gap-3 text-sm">
              <Button tone="plain" disabled={page === 0} onClick={() => setPage(page - 1)}>{t('sf.prev')}</Button>
              <span>{page * PAGE + 1}–{Math.min(total, (page + 1) * PAGE)} / {total}</span>
              <Button tone="plain" disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)}>{t('sf.nextPage')}</Button>
            </div>
          )}
        </>
      )}
      {openId && <FarmerDrawer key={openId} shopId={shopId} id={openId} isOwner={isOwner} onClose={() => setOpenId(null)} />}
      {uploading && <FarmerListUpload shopId={shopId} onClose={() => setUploading(false)} />}
    </div>
  )
}

/** A date that is saved once, on leaving the box: typed digit by digit it passes through years like 0002. */
function DateBox({ value, min, onSave }: { value: string | null; min?: string; onSave: (iso: string) => void }) {
  const [text, setText] = useState(value ?? '')
  return <Input small type="date" min={min} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => { if (text !== (value ?? '')) onSave(text) }} />
}

function FarmerDrawer({ shopId, id, isOwner, onClose }: { shopId: string; id: string; isOwner: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'subsidy-farmers', 'one', id]
  const farmer = useQuery({ queryKey: key, queryFn: () => api<Farmer>(`/v1/subsidy-farmers/${id}`) }).data
  const staff = useQuery({ queryKey: [shopId, 'staff'], queryFn: () => api<{ userId: string; name: string; isActive: boolean }[]>('/v1/shop/staff'), enabled: isOwner, retry: false }).data ?? []
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [phone, setPhone] = useState('')
  const [how, setHow] = useState('')
  const [billNo, setBillNo] = useState('')
  const [asking, setAsking] = useState<'lost' | 'erase' | null>(null)
  const [reason, setReason] = useState('')

  async function run(work: () => Promise<Farmer | void>) {
    setBusy(true)
    try {
      const now = await work()
      if (now) queryClient.setQueryData(key, now)
      void queryClient.invalidateQueries({ queryKey: [shopId, 'subsidy-farmers'], predicate: (q) => q.queryKey[2] !== 'one' || q.queryKey[3] !== id })
      notify.success(t('saved'))
      return true
    } catch (e) {
      notify.error(e)
      return false
    } finally {
      setBusy(false)
    }
  }
  const put = (body: object) => run(() => api<Farmer>(`/v1/subsidy-farmers/${id}`, 'PUT', body))
  if (!farmer) return <Drawer title={t('sf.farmer')} onClose={onClose}><p className="p-4 text-muted">…</p></Drawer>

  const done = closed(farmer)
  const permitLeft = farmer.permitExpiresOn ? daysTo(farmer.permitExpiresOn) : null
  const asked = farmer.permissionOn ? -daysTo(farmer.permissionOn) : 0
  const outcome = (step: string | null, text: string, days: number) => put({ step, note: [text, note.trim()].filter(Boolean).join('. '), nextOn: addDays(days) }).then((ok) => { if (ok) setNote('') })
  const small = 'min-h-10 px-3 text-sm'
  const facts: [string, string | null][] = [
    [t('sf.machine'), farmer.implement], [t('sf.village'), [farmer.village, farmer.panchayat, farmer.block, farmer.district].filter((x, i, all) => x && all.indexOf(x) === i).join(', ')],
    [t('sf.refNo'), farmer.referenceNo], [t('sf.applied'), farmer.appliedOn ? day(farmer.appliedOn) : null], [t('sf.portalStatus'), farmer.portalStatus], [t('sf.make'), farmer.make],
    [t('sf.otherMachines'), farmer.otherMachines?.length ? farmer.otherMachines.join(', ') : null],
  ]
  return (
    <Drawer title={farmer.name} onClose={onClose}>
      <div className="flex flex-col gap-4 text-sm">
        <div className="flex flex-wrap items-center gap-2"><SchemePill farmer={farmer} /><span className={`${pill} ${TONE[farmer.stage]}`}>{t(`sf.s_${farmer.stage}`)}</span></div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-card bg-white p-3">
          {facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}
        </dl>
        <section className="flex flex-col gap-2 rounded-card bg-white p-3">
          <h3 className="font-bold">{t('sf.contact')}</h3>
          {farmer.doNotContact ? (
            <div className="flex items-center justify-between gap-2"><span className="font-semibold text-due">{t('sf.dnc')}</span>
              <Button tone="plain" className={small} busy={busy} onClick={() => void put({ doNotContact: false })}>{t('sf.dncOff')}</Button></div>
          ) : farmer.phone ? (
            <>
              <div className="flex gap-2">
                <a href={`tel:${farmer.phone}`} className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-brand font-bold text-white">{t('sf.call')}</a>
                <a href={whatsAppLink(farmer.phone, t('sf.waText', { name: farmer.name, machine: farmer.implement }))} target="_blank" rel="noreferrer" className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line font-bold">WhatsApp</a>
              </div>
              <p className="text-muted">{farmer.phone} · {t('sf.agreed', { how: t(`sf.how_${farmer.permissionHow ?? 'other'}`), date: farmer.permissionOn ? day(farmer.permissionOn) : '' })}</p>
              {asked > 7 && <p className="rounded-xl bg-warn-soft p-2 text-warn-ink">{t('sf.askAgain')}</p>}
            </>
          ) : <p className="text-muted">{t('sf.noPhone')}</p>}
          {!farmer.doNotContact && (
            <details open={!farmer.phone}>
              <summary className="min-h-10 cursor-pointer content-center font-semibold text-brand">{t(farmer.phone ? 'sf.changePhone' : 'sf.addPhone')}</summary>
              <div className="flex flex-col gap-2 pt-1">
                <Field label={t('sf.phone')} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={16} />
                <label className="flex flex-col gap-1 font-semibold text-muted">{t('sf.howAgreed')}
                  <Select value={how} onChange={(e) => setHow(e.target.value)}><option value="">{t('sf.choose')}</option>{PERMISSIONS.map((p) => <option key={p} value={p}>{t(`sf.how_${p}`)}</option>)}</Select>
                </label>
                <Button busy={busy} disabled={phone.replace(/\D/g, '').length < 10 || !how} onClick={() => void put({ phone: phone.trim(), permissionHow: how }).then((ok) => { if (ok) { setPhone(''); setHow('') } })}>{t('sf.savePhone')}</Button>
              </div>
            </details>
          )}
          {!farmer.doNotContact && <button type="button" disabled={busy} onClick={() => void put({ doNotContact: true })} className="min-h-10 self-start font-semibold text-due underline">{t('sf.dncOn')}</button>}
        </section>

        {farmer.scheme && !farmer.permitExpiresOn && !done && <p className="rounded-card bg-warn-soft p-3 text-warn-ink">{t('sf.askPermit')}</p>}

        {farmer.billNo && <p className="rounded-card bg-brand-soft p-3">{t('sf.onBill', { no: farmer.billNo })}</p>}
        {farmer.stage === 'lost' && (
          <div className="flex items-center justify-between gap-2 rounded-card bg-white p-3"><span>{farmer.lostReason ?? t('sf.s_lost')}</span>
            <Button tone="plain" className={small} busy={busy} onClick={() => void put({ step: 'visited' })}>{t('sf.reopen')}</Button></div>
        )}

        {!done && (
          <section className="flex flex-col gap-2 rounded-card bg-white p-3">
            <h3 className="font-bold">{t('sf.whatHappened')}</h3>
            <Field label={t('sf.note')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} placeholder={t('sf.noteHint')} />
            <div className="flex flex-wrap gap-2">
              <Button tone="plain" className={small} disabled={busy} onClick={() => void outcome(farmer.stage === 'on_list' ? 'visited' : null, t('sf.met'), 4)}>{t('sf.met')}</Button>
              <Button tone="plain" className={small} disabled={busy} onClick={() => void outcome(null, t('sf.notHome'), 3)}>{t('sf.notHome')}</Button>
              <Button tone="plain" className={small} disabled={busy} onClick={() => void outcome(farmer.stage === 'permit' ? null : 'quoted', t('sf.quoteGiven'), 2)}>{t('sf.quoteGiven')}</Button>
              <Button tone="plain" className={small} disabled={busy} onClick={() => setAsking(asking === 'lost' ? null : 'lost')}>{t('sf.markLost')}</Button>
              {note.trim() && <Button className={small} disabled={busy} onClick={() => void put({ note: note.trim() }).then((ok) => { if (ok) setNote('') })}>{t('sf.saveNote')}</Button>}
            </div>
            {asking === 'lost' && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">{(['boughtElsewhere', 'noMoney', 'notInterested', 'permitGone'] as const).map((r) => <button key={r} type="button" onClick={() => setReason(t(`sf.${r}`))} className={`min-h-10 rounded-full px-3 font-semibold ${reason === t(`sf.${r}`) ? 'bg-ink text-white' : 'border border-line'}`}>{t(`sf.${r}`)}</button>)}</div>
                <Field label={t('sf.lostWhy')} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} />
                <Button busy={busy} disabled={!reason.trim()} onClick={() => void put({ step: 'lost', lostReason: reason.trim() }).then(() => setAsking(null))}>{t('sf.markLost')}</Button>
              </div>
            )}
            {!farmer.doNotContact && (
              <label className="flex flex-col gap-1 font-semibold text-muted">{t('sf.nextVisit')}
                <DateBox key={farmer.nextOn} value={farmer.nextOn} min={indiaToday()} onSave={(v) => void put(v ? { nextOn: v } : { clearNext: true })} />
              </label>
            )}
            <label className="flex flex-col gap-1 font-semibold text-muted">{t('sf.permitLast')}
              <DateBox key={farmer.permitExpiresOn} value={farmer.permitExpiresOn} onSave={(v) => void put(v ? { permitExpiresOn: v } : { clearPermit: true })} />
            </label>
            {permitLeft !== null && <p className={`font-semibold ${permitLeft <= 3 ? 'text-due' : 'text-muted'}`}>{permitLeft < 0 ? t('sf.permitExpired') : t('sf.permitDays', { count: permitLeft })}</p>}
          </section>
        )}

        {!farmer.billId && farmer.stage !== 'lost' && (
          <section className="flex flex-col gap-2 rounded-card bg-white p-3">
            <h3 className="font-bold">{t('sf.soldTitle')}</h3>
            <p className="text-muted">{t('sf.soldHint')}</p>
            {(permitLeft === null || permitLeft < 0) && <p className="rounded-xl bg-due-soft p-2 font-semibold text-due">{t(permitLeft === null ? 'sf.noPermitWarn' : 'sf.permitExpired')}</p>}
            <div className="grid grid-cols-[1fr_auto] items-end gap-2">
              <Field label={t('sf.billNo')} value={billNo} onChange={(e) => setBillNo(e.target.value)} maxLength={20} />
              <Button busy={busy} disabled={!billNo.trim()} onClick={() => void run(() => api<Farmer>(`/v1/subsidy-farmers/${id}/bill`, 'POST', { billNo: billNo.trim() }))}>{t('sf.link')}</Button>
            </div>
          </section>
        )}

        {isOwner && staff.length > 0 && (
          <label className="flex flex-col gap-1 rounded-card bg-white p-3 font-bold">{t('sf.assigned')}
            <Select value={farmer.assignedToUserId ?? ''} onChange={(e) => void put(e.target.value ? { assignedToUserId: e.target.value } : { clearAssigned: true })}>
              <option value="">{t('sf.nobody')}</option>
              {staff.filter((s) => s.isActive).map((s) => <option key={s.userId} value={s.userId}>{s.name}</option>)}
            </Select>
          </label>
        )}

        <section className="flex flex-col gap-1">
          <h3 className="text-xs font-bold text-muted uppercase">{t('sf.history')}</h3>
          {(farmer.notes ?? []).length === 0 && <p className="text-muted">{t('sf.noNotes')}</p>}
          {(farmer.notes ?? []).map((n) => <p key={n.id}><span className="text-xs text-muted">{formatDateTime(n.at)}{n.by ? ` · ${n.by}` : ''}: </span>{n.text}</p>)}
        </section>

        {isOwner && (asking === 'erase' ? (
          <div className="flex flex-col gap-2 rounded-card bg-due-soft p-3">
            <p>{t('sf.eraseSure')}</p>
            <div className="flex gap-2">
              <Button tone="plain" className="flex-1" onClick={() => setAsking(null)}>{t('cancel')}</Button>
              <Button className="flex-1" busy={busy} onClick={() => void run(() => api<void>(`/v1/subsidy-farmers/${id}`, 'DELETE')).then((ok) => { if (ok) onClose() })}>{t('sf.erase')}</Button>
            </div>
          </div>
        ) : <button type="button" onClick={() => setAsking('erase')} className="min-h-10 self-start text-muted underline">{t('sf.erase')}</button>)}
      </div>
    </Drawer>
  )
}
