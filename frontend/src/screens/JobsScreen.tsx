import { DataTable } from '../components/DataTable'
import { PickCustomer } from '../components/PickCustomer'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { notify } from '../lib/notify'
import { getSession } from '../lib/session'
import { HandoverProof } from '../components/HandoverProof'
import { OldPartControl, WarrantyIntake, type OldPartStatus } from '../components/MachineRecords'
import { Button, Field } from '../components/ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { useProducts } from '../lib/products'
import { formatRupees, whatsAppLink } from '../lib/format'
import { servesUnits, shopTypes, useShopSettings } from '../lib/reports'
import { ExportImportPanel } from './ExportImportPanel'
import { KarigarPanel, MachinesPanel } from './WorkshopPanels'
import { confirmAsk } from '../lib/ask'
import { shownError } from '../lib/notify'
import { clearJobSerial, peekJobSerial, type Serial } from '../lib/serials'

interface SpeechRec { lang: string; start: () => void; onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void; onend: () => void }
type Status = 'quote' | 'order' | 'making' | 'ready' | 'delivered' | 'cancelled'
interface Job {
  id: string; number: number; customerId: string | null; customerName: string | null; title: string; status: Status; price: number
  estimatedCost: number | null; dueOn: string | null; note: string | null; billId: string | null
  material: number; labour: number; other: number; cost: number; advance: number; profit: number
  customerPhone: string | null; serialNo: string | null; complaint: string | null; inWarranty: boolean
  freeServiceNo?: number | null
  assignedToUserId?: string | null; assignedToName?: string | null
  rewindHp?: number | null; wireGauge?: string | null; copperKg?: number | null
  backAfterNumber?: number | null; backAfterDays?: number | null
}
interface Entry {
  id: string; kind: 'material' | 'labour' | 'other' | 'advance'; description: string; quantity: number | null; amount: number; occurredAt: string
  newPartSerial?: string | null; oldPartSerial?: string | null; partWarrantyUntil?: string | null; oldPartStatus?: OldPartStatus
}

const NEXT: Partial<Record<Status, Status>> = { quote: 'order', order: 'making', making: 'ready' }

/**
 * Work made to order (furniture, fittings): each job from quote to delivery, with what went into it and what it
 * earned. Built on the shop's khata (advances), stock (materials) and kharcha book (wages, other spending).
 */
export function JobsScreen({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'jobs' | 'machines' | 'karigar' | 'trade'>('jobs')
  const [done, setDone] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  // A serial handed over from the serials screen ("new job card for this unit") opens a new job with it filled in.
  const [startSerial] = useState(peekJobSerial)
  const [adding, setAdding] = useState(!!startSerial)
  useEffect(clearJobSerial, [])
  const jobs = useQuery({ queryKey: [shopId, 'jobs', done], queryFn: () => api<Job[]>(`/v1/jobs${done ? '?done=true' : ''}`) })

  if (openId) return <JobPage shopId={shopId} id={openId} onBack={() => setOpenId(null)} />
  const chip = (on: boolean) => `min-h-11 flex-1 rounded-full text-sm font-semibold ${on ? 'bg-brand text-white' : 'border border-line bg-white'}`
  const tabs = isOwner && (
    <div className="flex gap-2 rounded-full bg-white p-1">
      {(['jobs', 'machines', 'karigar', 'trade'] as const).map((x) => <button key={x} onClick={() => setTab(x)} className={chip(tab === x)}>{t(`workshop.tab.${x}`)}</button>)}
    </div>
  )
  if (tab !== 'jobs') {
    return <div className="flex flex-col gap-3 p-4 pb-28">{tabs}{tab === 'machines' ? <MachinesPanel shopId={shopId} /> : tab === 'karigar' ? <KarigarPanel shopId={shopId} /> : <ExportImportPanel />}</div>
  }
  return (
    <div className="flex flex-col gap-3 p-4 pb-28">
      {tabs}
      <p className="text-sm text-muted">{t('jobs.hint')}</p>
      <div className="flex gap-2">
        <button onClick={() => setDone(false)} className={chip(!done)}>{t('jobs.open')}</button>
        <button onClick={() => setDone(true)} className={chip(done)}>{t('jobs.closed')}</button>
      </div>
      {!done && (adding ? <NewJob shopId={shopId} serial={startSerial} onDone={(id) => { setAdding(false); if (id) setOpenId(id) }} /> : <Button onClick={() => setAdding(true)}>{t('jobs.new')}</Button>)}
      {jobs.isLoading && <p className="text-muted">…</p>}
      {jobs.data?.length === 0 && <p className="rounded-card bg-white p-4 text-center text-muted">{t('jobs.empty')}</p>}
      {(jobs.data?.length ?? 0) > 0 && <DataTable label={t('jobs.title')} rows={jobs.data!} rowKey={(j) => j.id} onRowClick={(j) => setOpenId(j.id)}
        columns={[
          { key: 'no', header: '#', sortValue: (j) => j.number, render: (j) => `#${j.number}` },
          { key: 'title', narrow: 'lead', header: t('jobTable.work'), sortValue: (j) => j.title, filter: { kind: 'text', value: (j) => `${j.title} ${j.customerName ?? ''} ${j.serialNo ?? ''}` }, render: (j) => (
            <button type="button" onClick={(e) => { e.stopPropagation(); setOpenId(j.id) }} className="flex flex-col text-left">
              <span className="font-semibold">{j.title}{j.serialNo ? ` · S/N ${j.serialNo}` : ''}</span>
              <span className="text-xs text-muted empty:hidden">{j.inWarranty ? `${t('jobs.inWarranty')}` : ''}{j.freeServiceNo ? `${t('serials.freeJob', { no: j.freeServiceNo })}` : ''}</span>
              {j.backAfterNumber ? <span className="text-xs font-semibold text-due">{t('rewind.backAfter', { count: j.backAfterDays ?? 0, number: j.backAfterNumber })}</span> : null}
            </button>) },
          { key: 'who', header: t('chequeTable.customer'), sortValue: (j) => j.customerName ?? '', render: (j) => j.customerName || '—' },
          { key: 'status', header: t('chequeTable.status'), sortValue: (j) => j.status, render: (j) => t(`jobs.status.${j.status}`) },
          { key: 'due', header: t('jobTable.due'), sortValue: (j) => j.dueOn ?? '', render: (j) => j.dueOn ?? '—' },
          { key: 'price', narrow: 'keep', header: t('expense.amount'), align: 'right', sortValue: (j) => j.price, render: (j) => <b>{formatRupees(j.price)}</b> },
          { key: 'profit', header: t('sl.profit'), align: 'right', sortValue: (j) => j.profit, render: (j) => <span className={`font-semibold ${j.profit < 0 ? 'text-due' : 'text-brand'}`}>{formatRupees(j.profit)}</span> },
        ]} />}
    </div>
  )
}

function NewJob({ shopId, serial = '', onDone }: { shopId: string; serial?: string; onDone: (id?: string) => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const kinds = shopTypes(useShopSettings(shopId).data)
  const service = servesUnits(kinds)
  // A clothes shop's jobs are alterations and stitching (Marg has none): the work, the customer, the tailor, the date.
  const tailoring = kinds.includes('clothes') && !service && !kinds.includes('woodwork')
  const [d, setD] = useState({ title: '', customerId: '', price: '', cost: '', dueOn: '', quote: false, serialNo: serial, complaint: '' })
  // The unit's next free service, found from its serial; ticked, the job is that free service (no labour charged).
  const [free, setFree] = useState<{ no: number; use: boolean } | null>(null)
  async function findFree(serial: string) {
    setFree(null)
    if (!serial.trim()) return
    try {
      const units = await api<Serial[]>(`/v1/serials/lookup?serial=${encodeURIComponent(serial.trim())}`)
      const next = units.find((u) => u.status === 'sold' && u.nextFreeServiceNo)?.nextFreeServiceNo
      if (next) setFree({ no: next, use: true })
    } catch {
      // A unit not sold here: just noted on the job.
    }
  }
  const [message, setMessage] = useState('')
  const [note, setNote] = useState('')
  const [parts, setParts] = useState<{ name: string; quantity: number; productId: string | null; productName: string | null; use: boolean }[]>([])
  const [listening, setListening] = useState(false)

  // Speech to text in the phone's browser (Hindi first); the text then goes to the server to fill the card.
  function listen() {
    const Speech = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition
    if (!Speech) { setMessage(t('jobs.noMic')); return }
    const rec = new Speech()
    rec.lang = 'hi-IN'
    rec.onresult = (e) => setNote((n) => `${n} ${e.results[0][0].transcript}`.trim())
    rec.onend = () => setListening(false)
    setListening(true)
    rec.start()
  }

  async function fill() {
    setMessage('')
    try {
      const r = await api<{ title: string | null; complaint: string | null; serialNo: string | null; customerId: string | null; customerName: string | null
        parts: { name: string; quantity: number; productId: string | null; productName: string | null }[] }>('/v1/service/job-note', 'POST', { note })
      setD((x) => ({ ...x, title: r.title ?? x.title, complaint: r.complaint ?? x.complaint, serialNo: r.serialNo ?? x.serialNo, customerId: r.customerId ?? x.customerId }))
      setParts(r.parts.map((p) => ({ ...p, use: p.productId != null })))
      if (r.customerName && !r.customerId) setMessage(t('jobs.customerNotFound', { name: r.customerName }))
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  async function save() {
    setMessage('')
    const id = crypto.randomUUID()
    try {
      await api('/v1/jobs', 'POST', {
        id, title: d.title.trim(), customerId: d.customerId || null, price: Number(d.price) || 0, estimatedCost: d.cost ? Number(d.cost) : null,
        dueOn: d.dueOn || null, status: d.quote ? 'quote' : 'order', serialNo: d.serialNo.trim() || null, complaint: d.complaint.trim() || null,
        freeServiceNo: free?.use ? free.no : null,
      })
      // Parts the technician confirmed come off stock now (an item without a cost price is refused and shown).
      for (const p of parts.filter((x) => x.use && x.productId)) {
        await api(`/v1/jobs/${id}/material`, 'POST', { id: crypto.randomUUID(), productId: p.productId, quantity: p.quantity })
      }
      void queryClient.invalidateQueries({ queryKey: [shopId, 'jobs'] })
      onDone(id)
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-card bg-white p-3">
      <Field label={t('jobs.name')} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder={t(service ? 'jobs.serviceTitleHint' : tailoring ? 'alter.titleHint' : 'jobs.titleHint')} />
      {service && (
        <div className="flex flex-col gap-2 rounded-xl bg-brand-soft p-2">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder={t('jobs.notePlaceholder')} aria-label={t('jobs.note')} className="rounded-xl border border-line p-2 text-sm" />
          <div className="flex gap-2">
            <Button tone="plain" className="flex-1" disabled={listening} onClick={listen}>🎤 {t(listening ? 'jobs.listening' : 'jobs.speak')}</Button>
            <Button tone="plain" className="flex-1" disabled={note.trim().length < 3} onClick={() => void fill()}>✨ {t('jobs.fillFromNote')}</Button>
          </div>
          {parts.map((p, i) => (
            <label key={i} className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" checked={p.use} disabled={!p.productId} onChange={(e) => setParts(parts.map((x, j) => (j === i ? { ...x, use: e.target.checked } : x)))} className="h-5 w-5" />
              {p.productName ?? p.name} × {p.quantity}{!p.productId && ` (${t('jobs.partNotInStock')})`}
            </label>
          ))}
        </div>
      )}
      {service && (
        <>
          <Field label={t('jobs.serial')} value={d.serialNo} onChange={(e) => setD({ ...d, serialNo: e.target.value })} onBlur={(e) => void findFree(e.target.value)} placeholder={t('jobs.serialHint')} />
          {free && (
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand">
              <input type="checkbox" className="h-5 w-5" checked={free.use} onChange={(e) => setFree({ ...free, use: e.target.checked })} />
              {t('serials.freeJob', { no: free.no })} · {t('serials.freeJobHint')}
            </label>
          )}
          <Field label={t('jobs.complaint')} value={d.complaint} onChange={(e) => setD({ ...d, complaint: e.target.value })} placeholder={t('jobs.complaintHint')} />
        </>
      )}
      <PickCustomer shopId={shopId} value={d.customerId} onChange={(customerId) => setD({ ...d, customerId })} />
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('jobs.price')} value={d.price} onChange={(e) => setD({ ...d, price: e.target.value })} inputMode="decimal" />
        <Field label={t('jobs.estimate')} value={d.cost} onChange={(e) => setD({ ...d, cost: e.target.value })} inputMode="decimal" />
      </div>
      <Field label={t('jobs.dueOn')} type="date" value={d.dueOn} onChange={(e) => setD({ ...d, dueOn: e.target.value })} />
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={d.quote} onChange={(e) => setD({ ...d, quote: e.target.checked })} className="h-5 w-5" />{t('jobs.onlyQuote')}</label>
      {message && <p className="text-sm text-due">{message}</p>}
      <div className="flex gap-2">
        <Button tone="plain" className="flex-1" onClick={() => onDone()}>{t('cancel')}</Button>
        <Button className="flex-1" disabled={d.title.trim().length < 2} onClick={() => void save()}>{t('save')}</Button>
      </div>
    </div>
  )
}

/** One job's page. <paramref>embedded</paramref>: shown inside a hall booking, which has its own back, stages, final bill and cancel. */
export function JobPage({ shopId, id, onBack, embedded = false }: { shopId: string; id: string; onBack?: () => void; embedded?: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const detail = useQuery({ queryKey: [shopId, 'job', id], queryFn: () => api<{ job: Job; entries: Entry[]; overhead: number }>(`/v1/jobs/${id}`) })
  // A shop that repairs machines (pumps, motors): every job can be a rewinding.
  const service = servesUnits(shopTypes(useShopSettings(shopId).data))
  const { products } = useProducts(shopId)
  const [form, setForm] = useState<'advance' | 'material' | 'labour' | 'other' | 'deliver' | null>(null)
  // Technicians' bags: a part used on the job can come out of one (it then holds that much less).
  const bags = useQuery({ queryKey: [shopId, 'godowns'], queryFn: () => api<{ id: string; name: string; isActive: boolean; technicianUserId: string | null }[]>('/v1/godowns'), retry: false }).data?.filter((g) => g.isActive && g.technicianUserId) ?? []
  const [f, setF] = useState({ amount: '', text: '', productId: '', qty: '', mode: 'cash', bagId: '', newSerial: '', oldSerial: '', partWarranty: '', returnOld: false })
  const [message, setMessage] = useState('')
  const job = detail.data?.job
  if (!job) return <p className="p-4 text-muted">…</p>

  const open = job.status !== 'delivered' && job.status !== 'cancelled'
  async function run(path: string, body: unknown) {
    setMessage('')
    try {
      await api(`/v1/jobs/${id}${path}`, path === '/status' ? 'PUT' : 'POST', body)
      setForm(null)
      setF({ amount: '', text: '', productId: '', qty: '', mode: 'cash', bagId: '', newSerial: '', oldSerial: '', partWarranty: '', returnOld: false })
      void queryClient.invalidateQueries({ queryKey: [shopId] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  const submit = () => {
    const key = crypto.randomUUID()
    if (form === 'advance') return run('/advance', { id: key, amount: Number(f.amount), mode: f.mode })
    if (form === 'material') return run('/material', { id: key, productId: f.productId, quantity: Number(f.qty), bagId: f.bagId || null, newPartSerial: f.newSerial || null, oldPartSerial: f.oldSerial || null, partWarrantyMonths: Number(f.partWarranty) || null, returnOldPart: f.returnOld })
    if (form === 'labour' || form === 'other') return run(`/${form}`, { id: key, description: f.text.trim(), amount: Number(f.amount), mode: f.mode })
    if (form === 'deliver') return run('/deliver', { billId: key, paidAmount: Number(f.amount) || 0, mode: f.mode })
  }
  const due = Math.max(0, job.price - job.advance)
  const line = (label: string, value: number, strong = false) => (
    <div className={`flex justify-between ${strong ? 'font-bold' : ''}`}><span>{label}</span><span>{formatRupees(value)}</span></div>
  )
  const modes = (
    <select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} aria-label={t('jobs.mode')} className="h-12 rounded-xl border border-line bg-white px-3">
      <option value="cash">{t('cash')}</option><option value="upi">UPI</option>
    </select>
  )

  return (
    <div className={embedded ? "flex flex-col gap-3" : "flex flex-col gap-3 p-4 pb-28"}>
      {!embedded && <button onClick={onBack} className="min-h-11 self-start font-semibold text-brand">← {t('jobs.all')}</button>}
      <div className="rounded-card bg-white p-4">
        <h2 className="text-lg font-bold">#{job.number} {job.title}</h2>
        <p className="text-sm text-muted">{t(`jobs.status.${job.status}`)}{job.customerName ? ` · ${job.customerName}` : ''}{job.dueOn ? ` · ${t('jobs.due', { date: job.dueOn })}` : ''}</p>
        {/* Who is doing it: the owner gives it to a technician, who then sees it in their own job list. */}
        <AssignTechnician shopId={shopId} job={job} onSaved={() => void detail.refetch()} />
        {job.serialNo && (
          <p className="mt-1 text-sm">S/N <b>{job.serialNo}</b> · <span className={job.inWarranty ? 'font-semibold text-brand' : 'text-due'}>{t(job.inWarranty ? 'jobs.inWarranty' : 'jobs.outWarranty')}</span></p>
        )}
        {job.freeServiceNo ? <p className="mt-1 text-sm font-semibold text-brand">{t('serials.freeJob', { no: job.freeServiceNo })} · {t('serials.freeJobHint')}</p> : null}
        {job.complaint && <p className="mt-1 text-sm">{t('jobs.complaint')}: {job.complaint}</p>}
        {/* Back soon after the shop repaired it: often the labour is free the second time (the shop decides). */}
        {job.backAfterNumber ? <p className="mt-1 text-sm font-semibold text-due">{t('rewind.backAfter', { count: job.backAfterDays ?? 0, number: job.backAfterNumber })} · {t('rewind.backHint')}</p> : null}
        {job.customerPhone && (
          <a href={whatsAppLink(job.customerPhone, t('jobs.statusMessage', { name: job.customerName ?? '', number: job.number, title: job.title, status: t(`jobs.status.${job.status}`), due: formatRupees(Math.max(0, job.price - job.advance)) }))}
            target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand">💬 {t('jobs.sendStatus')}</a>
        )}
        <div className="mt-3 flex flex-col gap-1 text-sm">
          {line(t('jobs.price'), job.price, true)}
          {line(t('jobs.materialCost'), job.material)}
          {line(t('jobs.labourCost'), job.labour)}
          {line(t('jobs.otherCost'), job.other)}
          {line(t('jobs.totalCost'), job.cost, true)}
          {job.estimatedCost != null && line(t('jobs.estimate'), job.estimatedCost)}
          <div className={`flex justify-between text-base font-bold ${job.profit < 0 ? 'text-due' : 'text-brand'}`}><span>{t('jobs.profit')}</span><span>{formatRupees(job.profit)}</span></div>
          {(detail.data?.overhead ?? 0) > 0 && (
            <>
              {line(t('jobs.overhead'), detail.data!.overhead)}
              {line(t('jobs.profitAfter'), job.profit - detail.data!.overhead, true)}
            </>
          )}
          {line(t('jobs.advance'), job.advance)}
        </div>
        <p className="mt-2 text-xs text-muted">{t((detail.data?.overhead ?? 0) > 0 ? 'jobs.overheadHint' : 'jobs.costHint')}</p>
      </div>

      {open && (
        <div className="grid grid-cols-2 gap-2">
          {job.customerId && <Button tone="payment" onClick={() => setForm('advance')}>{t('jobs.takeAdvance')}</Button>}
          <Button tone="plain" onClick={() => setForm('material')}>{t('jobs.useMaterial')}</Button>
          <Button tone="plain" onClick={() => setForm('labour')}>{t('jobs.payKarigar')}</Button>
          <Button tone="plain" onClick={() => setForm('other')}>{t('jobs.otherSpend')}</Button>
          {!embedded && NEXT[job.status] && <Button tone="plain" onClick={() => void run('/status', { status: NEXT[job.status] })}>{t('jobs.moveTo', { status: t(`jobs.status.${NEXT[job.status]}`) })}</Button>}
          {!embedded && <Button onClick={() => { setForm('deliver'); setF({ ...f, amount: String(job.customerId ? 0 : job.price) }) }}>{t('jobs.deliver')}</Button>}
        </div>
      )}

      {/* The customer confirms they got the machine back: their code (OTP) or signature. */}
      {!embedded && job.status !== 'cancelled' && (job.status === 'ready' || job.status === 'delivered') && (
        <HandoverProof kind="job" id={job.id} phone={job.customerPhone} />
      )}
      {/* A motor for rewinding: its HP, wire and copper, and what the shop charged for the same HP before. */}
      {!embedded && (job.serialNo || job.rewindHp != null || service) && job.status !== 'cancelled' && <Rewinding job={job} open={open} onSaved={() => void detail.refetch()} />}
      {/* A machine in for repair: the warranty checks and decision before work starts. */}
      {job.serialNo && !embedded && job.status !== 'cancelled' && <WarrantyIntake jobId={job.id} onDecided={() => void detail.refetch()} />}

      {form && (
        <div className="flex flex-col gap-2 rounded-card bg-white p-3">
          <h3 className="font-bold">{t(`jobs.form.${form}`)}</h3>
          {form === 'material' && (
            <>
              <select value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })} aria-label={t('jobs.item')} className="h-12 rounded-xl border border-line bg-white px-3">
                <option value="">{t('jobs.item')}</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({t(`units.${p.unit}`)}{p.costPrice != null ? `, ${formatRupees(p.costPrice)}` : ''})</option>)}
              </select>
              <Field label={t('jobs.qty')} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} inputMode="decimal" />
              {bags.length > 0 && (
                <select value={f.bagId} onChange={(e) => setF({ ...f, bagId: e.target.value })} aria-label={t('techBag.takenFrom')} className="h-12 rounded-xl border border-line bg-white px-3">
                  <option value="">{t('techBag.fromShop')}</option>
                  {bags.map((b) => <option key={b.id} value={b.id}>🎒 {b.name}</option>)}
                </select>
              )}
              {/* A part fitted on a repair: its serial, the old part's, the shop's warranty on it, and whether the company wants the old one back. */}
              {job.serialNo && (
                <>
                  <Field label={t('parts.newSerial')} value={f.newSerial} onChange={(e) => setF({ ...f, newSerial: e.target.value })} autoCapitalize="characters" />
                  <Field label={t('parts.oldSerial')} value={f.oldSerial} onChange={(e) => setF({ ...f, oldSerial: e.target.value })} autoCapitalize="characters" />
                  <Field label={t('parts.warrantyMonths')} value={f.partWarranty} onChange={(e) => setF({ ...f, partWarranty: e.target.value })} inputMode="numeric" />
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.returnOld} onChange={(e) => setF({ ...f, returnOld: e.target.checked })} className="h-5 w-5" /> {t('parts.returnOld')}</label>
                </>
              )}
            </>
          )}
          {(form === 'labour' || form === 'other') && (
            <Field label={t(form === 'labour' ? 'jobs.karigar' : 'jobs.what')} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder={form === 'labour' ? t('jobs.karigarHint') : ''} />
          )}
          {form === 'deliver' && <p className="text-sm text-muted">{t('jobs.deliverHint', { price: formatRupees(job.price), due: formatRupees(due) })}</p>}
          {form !== 'material' && (
            <div className="grid grid-cols-2 gap-2">
              <Field label={t(form === 'deliver' ? 'jobs.paidNow' : 'jobs.amount')} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} inputMode="decimal" />
              {modes}
            </div>
          )}
          {message && <p className="text-sm text-due">{message}</p>}
          <div className="flex gap-2">
            <Button tone="plain" className="flex-1" onClick={() => setForm(null)}>{t('cancel')}</Button>
            <Button className="flex-1" onClick={() => void submit()}>{t('save')}</Button>
          </div>
        </div>
      )}
      {!form && message && <p className="text-sm text-due">{message}</p>}

      <ul className="flex flex-col gap-1 rounded-card bg-white p-2">
        {detail.data?.entries.map((e) => (
          <li key={e.id} className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 px-2 text-sm">
            <span>{t(`jobs.kind.${e.kind}`)} · {e.description}{e.quantity != null ? ` × ${e.quantity}` : ''}</span>
            <span className={e.kind === 'advance' ? 'font-semibold text-brand' : ''}>{formatRupees(e.amount)}</span>
            {(e.newPartSerial || e.oldPartSerial || e.partWarrantyUntil) && (
              <span className="flex w-full flex-wrap items-center gap-2 text-xs text-muted">
                {e.newPartSerial && <span>{t('parts.newShort', { serial: e.newPartSerial })}</span>}
                {e.oldPartSerial && <span>{t('parts.oldShort', { serial: e.oldPartSerial })}</span>}
                {e.partWarrantyUntil && <span>{t('parts.warrantyTill', { date: e.partWarrantyUntil })}</span>}
                <OldPartControl jobId={job.id} entryId={e.id} status={e.oldPartStatus ?? 'none'} onChanged={() => void detail.refetch()} />
              </span>
            )}
          </li>
        ))}
      </ul>
      {open && !embedded && <button onClick={async () => { if ((await confirmAsk(t('jobs.cancelConfirm')))) void run('/status', { status: 'cancelled' }) }} className={`min-h-11 text-sm ${btn.dangerOutline}`}>{t('jobs.cancelJob')}</button>}
    </div>
  )
}

/** The technician doing the job; the owner can give it to someone in the shop (a technician sees only their own jobs). */
function Rewinding({ job, open, onSaved }: { job: Job; open: boolean; onSaved: () => void }) {
  const { t } = useTranslation()
  const [d, setD] = useState({ hp: job.rewindHp?.toString() ?? '', gauge: job.wireGauge ?? '', kg: job.copperKg?.toString() ?? '' })
  const [error, setError] = useState('')
  const hp = Number(job.rewindHp ?? d.hp) || 0
  const past = useQuery({ queryKey: ['rewind-rates', hp], queryFn: () => api<{ number: number; title: string; price: number; wireGauge: string | null; copperKg: number | null; on: string }[]>(`/v1/jobs/rewinding-rates?hp=${hp}`), enabled: hp > 0 }).data ?? []
  const save = () => api(`/v1/jobs/${job.id}/rewinding`, 'PUT', { hp: Number(d.hp) || null, wireGauge: d.gauge.trim() || null, copperKg: Number(d.kg) || null })
    .then(() => { setError(''); onSaved() }, (e) => setError(shownError(e)))
  const changed = d.hp !== (job.rewindHp?.toString() ?? '') || d.gauge !== (job.wireGauge ?? '') || d.kg !== (job.copperKg?.toString() ?? '')
  return (
    <div className="flex flex-col gap-2 rounded-card bg-white p-3">
      <h3 className="font-bold">{t('rewind.title')}</h3>
      {open ? (
        <div className="grid grid-cols-3 gap-2">
          <Field label="HP" value={d.hp} onChange={(e) => setD({ ...d, hp: e.target.value })} inputMode="decimal" placeholder="5" />
          <Field label={t('rewind.gauge')} value={d.gauge} onChange={(e) => setD({ ...d, gauge: e.target.value })} placeholder="22 SWG" maxLength={20} />
          <Field label={t('rewind.copper')} value={d.kg} onChange={(e) => setD({ ...d, kg: e.target.value })} inputMode="decimal" placeholder="2.4" />
        </div>
      ) : (
        <p className="m-0 text-sm">{t('rewind.done', { hp: job.rewindHp ?? '—', gauge: job.wireGauge ?? '—', kg: job.copperKg ?? '—' })}</p>
      )}
      {open && changed && <Button tone="plain" onClick={() => void save()}>{t('rewind.save')}</Button>}
      {error && <p className="m-0 text-sm text-due">{error}</p>}
      {hp > 0 && (
        past.filter((p) => p.number !== job.number).length > 0 ? (
          <ul className="m-0 flex flex-col gap-1 p-0 text-sm">
            <li className="list-none text-xs text-muted">{t('rewind.lastFor', { hp })}</li>
            {past.filter((p) => p.number !== job.number).map((p) => (
              <li key={p.number} className="list-none">#{p.number} · <b>{formatRupees(p.price)}</b>{p.copperKg ? ` · ${t('rewind.kg', { kg: p.copperKg })}` : ''}{p.wireGauge ? ` · ${p.wireGauge}` : ''} · {p.on}</li>
            ))}
          </ul>
        ) : <p className="m-0 text-xs text-muted">{t('rewind.noPast', { hp })}</p>
      )}
    </div>
  )
}

function AssignTechnician({ shopId, job, onSaved }: { shopId: string; job: Job; onSaved: () => void }) {
  const { t } = useTranslation()
  const owner = getSession()?.role === 'owner'
  const staff = useQuery({ queryKey: [shopId, 'staff'], queryFn: () => api<{ userId: string; name: string; isActive: boolean }[]>('/v1/shop/staff'), enabled: owner, retry: false }).data ?? []
  if (!owner) return job.assignedToName ? <p className="mt-1 text-sm">{t('jobs.assignedTo', { name: job.assignedToName })}</p> : null
  return (
    <label className="mt-1 flex items-center gap-2 text-sm">
      <span>{t('jobs.technician')}</span>
      <select value={job.assignedToUserId ?? ''} onChange={(e) => void api(`/v1/jobs/${job.id}/assign`, 'PUT', { userId: e.target.value || null }).then(onSaved, notify.error)}
        className="h-10 rounded-lg border border-line bg-white px-2">
        <option value="">{t('jobs.nobody')}</option>
        {staff.filter((x) => x.isActive).map((x) => <option key={x.userId} value={x.userId}>{x.name}</option>)}
      </select>
    </label>
  )
}
