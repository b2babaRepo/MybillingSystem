import { shopTypes, useShopSettings } from '../lib/reports'
import { ItemDetails } from '../components/ItemDetails'
import { shownLocale } from '../i18n'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getSession } from '../lib/session'
import { Button, Field, Sheet } from '../components/ui'
import { api } from '../lib/api'
import { useProducts } from '../lib/products'
import { deliveryChecks, giveJobSerial, serialRange, type Serial, type SerialSearch } from '../lib/serials'
import { saveCsv } from '../lib/csv'
import { formatRupees, whatsAppLink } from '../lib/format'
import { navigate } from '../router'
import { shownError, shownDone } from '../lib/notify'
import { MachineHistory } from '../components/MachineRecords'

const shortDay = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })
const day = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short', year: 'numeric' })

/** On a sales & service shop's home. */
export function ServiceHomeCard({ isOwner, subsidies = false }: { isOwner: boolean; subsidies?: boolean }) {
  const { t } = useTranslation()
  const link = (path: string, label: string) => (
    <button onClick={() => navigate(path)} className="mx-4 mt-3 flex min-h-12 w-[calc(100%-2rem)] items-center justify-between rounded-card bg-white px-4 text-left font-semibold">
      <span>{label}</span><span aria-hidden="true">→</span>
    </button>
  )
  return <>{link('/serials', `🔌 ${t('serials.link')}`)}{link('/trips', `🚐 ${t('trips.link')}`)}{link('/amc', `📅 ${t('amc.link')}`)}{link('/leads', `📞 ${t('leads.link')}`)}{subsidies && link('/subsidies', `🌾 ${t('subsidy.link')}`)}{isOwner && link('/claims', `🧾 ${t('claims.link')}`)}{isOwner && link('/service-desk', `🔎 ${t('desk.link')}`)}</>
}

/** Serial numbers: note them when units come in, and look any unit up (who bought it, warranty till when). */
interface PhoneWarranty { serialId: string; serialNo: string; productName: string; customerName: string; soldOn: string | null; warrantyUntil: string | null; inWarranty: boolean; billNo: string | null }
interface ServiceReport {
  from: string; to: string
  split: { kind: 'machines' | 'parts' | 'service' | 'amc'; sales: number; cost: number; profit: number; bills: number }[]
  technicians: { userId: string | null; name: string | null; delivered: number; averageDays: number; longestDays: number; open: number; openOverWeek: number; cameBack?: number }[]
  amc?: { due: number; done: number; overdue: { amcId: string; number: number; title: string; customerName: string; serialNo: string | null; dueOn: string; visit: number; visits: number }[] } | null
}

/**
 * The owner's view of a sales and service business this month: machines, parts, service and AMC with their profit, and
 * each technician's turnaround (days from opening a job to delivering it, and jobs open over a week).
 */
export function ServiceReportCard() {
  const { t } = useTranslation()
  const report = useQuery({ queryKey: ['service-report'], queryFn: () => api<ServiceReport>('/v1/reports/service'), retry: false }).data
  if (!report) return null
  const total = report.split.reduce((sum, p) => sum + p.sales, 0)
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-3" aria-label={t('serviceReport.title')}>
      <h3 className="font-bold">📊 {t('serviceReport.title')}</h3>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-muted"><th></th><th className="text-right">{t('serviceReport.sales')}</th><th className="text-right">{t('serviceReport.profit')}</th><th className="text-right">%</th></tr></thead>
        <tbody>
          {report.split.map((p) => (
            <tr key={p.kind} className="border-t border-line">
              <td className="py-1.5">{t(`serviceReport.kind.${p.kind}`)}</td>
              <td className="text-right">{formatRupees(p.sales)}</td>
              <td className={`text-right ${p.profit < 0 ? 'text-due' : ''}`}>{formatRupees(p.profit)}</td>
              <td className="text-right text-muted">{total > 0 ? Math.round((p.sales / total) * 100) : 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {report.technicians.length > 0 && (
        <>
          <h4 className="m-0 mt-1 text-sm font-bold">{t('serviceReport.turnaround')}</h4>
          <ul className="flex flex-col gap-1 text-sm">
            {report.technicians.map((x) => (
              <li key={x.userId ?? 'none'} className="flex flex-wrap justify-between gap-x-2 border-t border-line pt-1">
                <b>{x.name ?? t('serviceReport.unassigned')}</b>
                <span>{t('serviceReport.techLine', { done: x.delivered, avg: x.averageDays, open: x.open })}{x.openOverWeek > 0 ? <span className="font-semibold text-due"> · {t('serviceReport.overWeek', { count: x.openOverWeek })}</span> : null}{x.cameBack ? <span className="font-semibold text-due"> · {t('serviceReport.cameBack', { count: x.cameBack })}</span> : null}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* Contract visits across all AMCs: what fell due this month, what was done, and every visit running late. */}
      {report.amc && (
        <>
          <h4 className="m-0 mt-1 text-sm font-bold">{t('serviceReport.amcVisits')}</h4>
          <p className="m-0 text-sm">{t('serviceReport.amcLine', { due: report.amc.due, done: report.amc.done })}</p>
          {report.amc.overdue.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">
              {report.amc.overdue.map((v) => (
                <li key={v.amcId} className="border-t border-line pt-1">
                  <button onClick={() => navigate('/amc')} className="w-full text-left">
                    <b>{v.customerName}</b> · AMC #{v.number}{v.serialNo ? ` · ${v.serialNo}` : ''}
                    <span className="block font-semibold text-due">{t('serviceReport.lateVisit', { visit: v.visit, visits: v.visits, date: new Date(v.dueOn).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' }) })}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

/** The engine and chassis number, colour of one machine in stock: its bill prints them by themselves. */
function UnitDetails({ unit, hsnCode, types, onSave }: { unit: Serial; hsnCode?: string | null; types: readonly string[]; onSave: (details: string) => Promise<void> }) {
  const [text, setText] = useState(unit.details ?? '')
  return <ItemDetails item={{ name: unit.productName, hsnCode }} types={types} value={text} onChange={setText} onDone={() => { if (text !== (unit.details ?? '')) void onSave(text) }} />
}

export function SerialsScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const types = shopTypes(useShopSettings(shopId).data)
  const queryClient = useQueryClient()
  const units = useProducts(shopId).products.filter((p) => p.tracksSerials)
  const [productId, setProductId] = useState('')
  const [text, setText] = useState('')
  const [rangeStart, setRangeStart] = useState('')
  const [rangeCount, setRangeCount] = useState('')
  const [message, setMessage] = useState('')
  const [find, setFind] = useState('')
  const [found, setFound] = useState<SerialSearch | null>(null)
  const [byPhone, setByPhone] = useState<PhoneWarranty[] | null>(null)
  const [handover, setHandover] = useState<{ unit: Serial; checks: string[]; note: string } | null>(null)
  const list = useQuery({ queryKey: [shopId, 'serials', productId], enabled: !!productId, queryFn: () => api<Serial[]>(`/v1/serials?productId=${productId}`) }).data ?? []
  const serials = text.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean)

  async function run(work: () => Promise<unknown>, done: string) {
    setMessage('')
    try {
      await work()
      setMessage(done)
      void queryClient.invalidateQueries({ queryKey: [shopId, 'serials'] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  async function lookup(serial = find) {
    if (!serial.trim()) return
    setMessage('')
    // A 10-digit mobile number: the customer's machines and their warranty, found by their phone.
    const digits = serial.replace(/\D/g, '')
    if (/^[+\d\s-]+$/.test(serial.trim()) && (digits.length === 10 || (digits.length === 12 && digits.startsWith('91')))) {
      try {
        setByPhone(await api<PhoneWarranty[]>(`/v1/serials/by-phone?phone=${encodeURIComponent(serial.trim())}`))
        setFound(null)
      } catch (e) { setMessage(shownError(e)) }
      return
    }
    setByPhone(null)
    try {
      setFound(await api<SerialSearch>(`/v1/serials/lookup?serial=${encodeURIComponent(serial.trim())}&search=true`))
    } catch (e) {
      setFound({ exact: false, items: [] })
      setMessage(shownError(e))
    }
  }
  // Not found: start noting it as received, with the number typed in.
  function addToStock() {
    const serial = find.trim().toUpperCase()
    setText((x) => (x.trim() ? [x.trim(), serial].join('\n') : serial))
    document.getElementById('serials-receive')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const quick = 'inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-semibold'
  const actions = (s: Serial) => (
    <div className="flex flex-wrap gap-2">
      {s.billId && <button type="button" className={quick} onClick={() => navigate(`/print/bill/${s.billId}`)}>🧾 {t('serials.openBill')}</button>}
      <button type="button" className={quick} onClick={() => { giveJobSerial(s.serialNo); navigate('/jobs') }}>🛠 {t('serials.newJob')}</button>
      {s.customerPhone && <a className={quick} href={`tel:${s.customerPhone}`}>📞 {t('serials.call')}</a>}
      {s.customerPhone && <a className={quick} href={whatsAppLink(s.customerPhone, t('serials.waText', { item: s.productName, serial: s.serialNo }))} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
    </div>
  )

  const [historyOf, setHistoryOf] = useState<string | null>(null)
  const row = (s: Serial) => (
    <div key={s.id} className="flex flex-col gap-1 border-b border-line py-2 text-sm">
      <p className="flex justify-between gap-2"><b>{s.serialNo}</b><span>{s.productName}</span></p>
      {s.status === 'in_stock'
        ? <p className="text-brand-strong">{t('serials.inStock', { date: day(s.receivedOn) })}</p>
        : <p>{t('serials.sold', { date: s.soldOn ? day(s.soldOn) : '', bill: s.billNo ?? '', customer: s.customerName ?? t('walkIn') })}</p>}
      {s.status === 'in_stock' && <UnitDetails unit={s} hsnCode={units.find((p) => p.id === s.productId)?.hsnCode} types={types} onSave={(details) => run(() => api(`/v1/serials/${s.id}/details`, 'POST', { details }), t('saved'))} />}
      {s.supplierName && <p className="text-muted">{t('purchaseSerials.boughtFrom', { supplier: s.supplierName, bill: s.purchaseBillNo ?? '—', date: day(s.receivedOn) })}</p>}
      {s.warrantyUntil && <p className={s.inWarranty ? 'text-brand-strong' : 'text-due'}>{t(s.inWarranty ? 'serials.warrantyTill' : 'serials.warrantyOver', { date: day(s.warrantyUntil) })}</p>}
      {s.status === 'sold' && (s.warrantyRegistered
        ? <p className="text-xs text-brand-strong">✓ {t('serials.registered')}</p>
        : <Button tone="plain" className="h-9 self-start px-3 text-xs" onClick={() => void run(() => api(`/v1/serials/${s.id}/registered`, 'POST', {}), t('saved'))}>{t('serials.markRegistered')}</Button>)}
      {s.status === 'sold' && (
        <div className="flex flex-wrap items-center gap-2">
          {s.deliveredOn
            ? <span className="text-xs text-brand-strong">✓ {t('serials.delivered', { date: day(s.deliveredOn), count: s.deliveryChecks?.length ?? 0, total: deliveryChecks.length })}</span>
            : <span className="text-xs text-due">{t('serials.notDelivered')}</span>}
          <Button tone="plain" className="h-9 px-3 text-xs" onClick={() => setHandover({ unit: s, checks: s.deliveryChecks ?? [], note: s.deliveryNote ?? '' })}>{t('serials.deliveryCheck')}</Button>
        </div>
      )}
      {s.freeServices ? (
        <p className="text-xs">{t('serials.freeDone', { done: s.freeServicesDone ?? 0, total: s.freeServices })}
          {s.nextFreeServiceDue ? ` · ${t('serials.freeNext', { date: shortDay(s.nextFreeServiceDue) })}` : ''}</p>
      ) : null}
      {s.status !== 'in_stock' && s.status !== 'sold' && <p className="text-xs font-semibold text-due">{t(`machine.status.${s.status}`)}</p>}
      {s.installedOn && <p className="text-xs">{t('machine.installed', { date: day(s.installedOn) })}</p>}
      {/* The machine's whole story, and its status and installation. */}
      <button onClick={() => setHistoryOf(historyOf === s.id ? null : s.id)} aria-expanded={historyOf === s.id} className="min-h-9 self-start text-xs font-semibold text-brand">
        {historyOf === s.id ? '▾' : '▸'} {t('machine.history')}
      </button>
      {historyOf === s.id && <MachineHistory unitId={s.id} status={s.status} soldOn={s.soldOn} onChanged={() => void queryClient.invalidateQueries()} />}
    </div>
  )

  return (
    <div className="flex flex-col gap-3 p-4 pb-28">
      {getSession()?.role === 'owner' && <ServiceReportCard />}
      <section className="flex flex-col gap-2 rounded-card bg-white p-3">
        <h3 className="font-bold" id="serials-find-title">{t('serials.lookupTitle')}</h3>
        {/* A real search form: Enter, and a barcode scanner's Enter, find the unit. */}
        <form role="search" aria-labelledby="serials-find-title" className="grid grid-cols-[1fr_auto] items-end gap-2" onSubmit={(e) => { e.preventDefault(); void lookup() }}>
          <Field label={t('serials.serial')} value={find} onChange={(e) => setFind(e.target.value)} type="search" name="serial" enterKeyHint="search"
            autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" />
          <Button type="submit" className="h-12 px-4" disabled={!find.trim()}>{t('serials.find')}</Button>
        </form>
        <p role="status" aria-live="polite" className="sr-only">{found ? t('serials.resultCount', { count: found.items.length }) : ''}</p>
        {byPhone && (
          <div className="flex flex-col gap-1 text-sm">
            {byPhone.length === 0 && <p className="text-muted">{t('serviceReport.noneByPhone')}</p>}
            {byPhone.map((u) => (
              <p key={u.serialId} className="flex flex-col border-b border-line py-1.5">
                <span><b>{u.serialNo}</b> · {u.productName} · {u.customerName}</span>
                <span className={u.inWarranty ? 'text-brand-strong' : 'text-due'}>
                  {u.soldOn ? t('serviceReport.soldOn', { date: u.soldOn, bill: u.billNo ?? '' }) : ''}{u.warrantyUntil ? ` · ${t(u.inWarranty ? 'serials.warrantyTill' : 'serials.warrantyOver', { date: u.warrantyUntil })}` : ''}
                </span>
              </p>
            ))}
          </div>
        )}
        {found && found.items.length === 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-due">{t('serials.notFoundAdd')}</p>
            <Button type="button" tone="plain" className="h-11 self-start px-3 text-sm" onClick={addToStock}>{t('serials.addToStock')}</Button>
          </div>
        )}
        {found && found.items.length > 0 && (found.exact || found.items.length === 1
          ? <>{!found.exact && <p className="text-xs text-muted">{t('serials.closest')}</p>}{found.items.map((s) => <div key={s.id}>{row(s)}{actions(s)}</div>)}</>
          : (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold">{t('serials.didYouMean')}</p>
              {found.items.map((s) => (
                <button key={s.id} type="button" className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-left text-sm"
                  onClick={() => { setFind(s.serialNo); void lookup(s.serialNo) }}>
                  <b className="font-mono">{s.serialNo}</b><span className="text-muted">{s.productName}</span>
                </button>
              ))}
            </div>
          ))}
      </section>

      <section id="serials-receive" className="flex flex-col gap-2 rounded-card bg-white p-3">
        <h3 className="font-bold">{t('serials.receiveTitle')}</h3>
        <p className="text-xs text-muted">{t('serials.receiveHint')}</p>
        <select value={productId} onChange={(e) => setProductId(e.target.value)} aria-label={t('serials.item')} className="h-12 w-full rounded-xl border border-line bg-white px-3">
          <option value="">{t('serials.chooseItem')}</option>{units.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {units.length === 0 && <p className="text-xs text-muted">{t('serials.noUnits')}</p>}
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={t('serials.placeholder')} className="rounded-xl border border-line p-2 font-mono text-sm" />
        <div className="flex flex-wrap items-end gap-2 text-sm">
          <label className="flex flex-col text-xs text-muted">{t('serials.rangeStart')}<input value={rangeStart} onChange={(e) => setRangeStart(e.target.value)} className="h-11 w-40 rounded-xl border border-line px-2 font-mono text-sm text-ink" /></label>
          <label className="flex flex-col text-xs text-muted">{t('serials.rangeCount')}<input inputMode="numeric" value={rangeCount} onChange={(e) => setRangeCount(e.target.value)} className="h-11 w-20 rounded-xl border border-line px-2 text-sm text-ink" /></label>
          <button type="button" disabled={serialRange(rangeStart, Number(rangeCount)).length === 0} onClick={() => {
            const run = serialRange(rangeStart, Number(rangeCount))
            setText((x) => [x.trim(), ...run].filter(Boolean).join('\n'))
            setRangeStart(''); setRangeCount('')
          }} className="h-11 rounded-xl border border-line px-3 font-semibold disabled:opacity-40">{t('serials.fill', { count: serialRange(rangeStart, Number(rangeCount)).length })}</button>
        </div>
        <Button disabled={!productId || serials.length === 0} onClick={() => void run(async () => {
          const r = await api<{ added: number; skipped: number }>('/v1/serials/receive', 'POST', { productId, serials })
          setText('')
          setMessage(shownDone(t('serials.added', { added: r.added, skipped: r.skipped })))
        }, '')}>{t('serials.save', { count: serials.length })}</Button>
        {message && <p className="text-sm font-semibold text-brand-deep">{message}</p>}
        {productId && list.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(['in_stock', 'sold', 'defective', 'returned_to_supplier', 'replaced', 'scrapped'] as const).map((st) => {
              const n = list.filter((x) => x.status === st).length
              return n > 0 ? <span key={st} className="rounded-full bg-[#edf2f1] px-2.5 py-1 font-semibold">{st === 'in_stock' ? t('serials.inStockCount', { count: n }) : st === 'sold' ? t('serials.soldCount', { count: n }) : `${t(`machine.status.${st}`)} · ${n}`}</span> : null
            })}
          </div>
        )}
        <button type="button" onClick={() => void run(async () => {
          // Serial-wise stock (BUSY's serial-wise report): every serial of every item, where it stands.
          const all = await api<Serial[]>('/v1/serials')
          saveCsv('serial-stock.csv', [[t('serials.item'), 'Serial', t('serials.statusCol'), t('serials.receivedCol'), t('serials.customerCol'), t('serials.soldCol'), t('serials.billCol'), t('serials.warrantyCol')],
            ...all.map((x) => [x.productName, x.serialNo, x.status === 'in_stock' ? t('serials.inStock', { defaultValue: 'In stock' }) : t(`machine.status.${x.status}`, { defaultValue: x.status }), x.receivedOn, x.customerName ?? '', x.soldOn ?? '', x.billNo ?? '', x.warrantyUntil ?? ''])])
        }, '')} className="h-11 w-fit rounded-xl border border-line px-3 text-sm font-semibold">⬇ {t('serials.stockCsv')}</button>
        {productId && list.map(row)}
      </section>
      {handover && (
        <Sheet title={t('serials.deliveryTitle', { serial: handover.unit.serialNo })} onClose={() => setHandover(null)}>
          <div className="flex flex-col gap-2">
            {deliveryChecks.map((k) => (
              <label key={k} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={handover.checks.includes(k)}
                  onChange={(e) => setHandover({ ...handover, checks: e.target.checked ? [...handover.checks, k] : handover.checks.filter((c) => c !== k) })} />
                {t(`serials.check.${k}`)}
              </label>
            ))}
            <Field label={t('serials.deliveryNote')} value={handover.note} maxLength={300} onChange={(e) => setHandover({ ...handover, note: e.target.value })} />
            <Button onClick={() => void run(async () => {
              await api(`/v1/serials/${handover.unit.id}/delivery`, 'POST', { checks: handover.checks, note: handover.note.trim() || null })
              setFound(null)
              setHandover(null)
            }, t('saved'))}>{t('serials.deliverySave', { count: handover.checks.length, total: deliveryChecks.length })}</Button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
