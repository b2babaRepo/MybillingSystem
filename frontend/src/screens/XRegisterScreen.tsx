import { shownLocale } from '../i18n'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui'
import { api } from '../lib/api'

interface Row {
  at: string; kind: string; in: number; out: number; balance: number; ref: string | null; supplier: string | null; supplierLicence: string | null
  doctor: string | null; doctorAddress: string | null; doctorRegNo: string | null; patient: string | null; patientAddress: string | null; prescribedOn: string | null; batch: string | null; note: string | null
}
interface Page { productId: string; medicine: string; stock: number; rows: Row[] }

const day = (iso: string) => new Date(iso).toLocaleDateString(shownLocale())

/** The Schedule X register: a separate page for each drug (Rule 65), every in and out with the running balance. Prints one drug per page. */
export function XRegisterScreen({ shopId, shopName, ndps = false }: { shopId: string; shopName: string; ndps?: boolean }) {
  // ndps: the NDPS register (narcotic and psychotropic items), kept the same way.
  const { t } = useTranslation()
  const kind = ndps ? 'ndps-register' : 'x-register'
  const pages = useQuery({ queryKey: [shopId, kind], queryFn: () => api<Page[]>(`/v1/pharmacy/${kind}`) }).data ?? []
  return (
    <div className="flex flex-col gap-3 p-4 pb-28 lg:mx-auto lg:w-full lg:max-w-none print:max-w-none print:p-0">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <h2 className="text-lg font-bold">{ndps ? t('ndps.title') : t('xRegister.title')}</h2>
        <Button tone="plain" className="h-11 px-3" onClick={() => window.print()}>{t('rx.printRegister')}</Button>
      </div>
      <p className="text-sm text-muted print:hidden">{ndps ? t('ndps.hint') : t('xRegister.hint')}</p>
      {pages.length === 0 && <p className="text-sm text-muted">{ndps ? t('ndps.none') : t('xRegister.none')}</p>}
      {pages.map((p) => (
        <section key={p.productId} className="overflow-x-auto rounded-card bg-white p-3 shadow-sm print:break-after-page print:shadow-none">
          <p className="hidden text-xs print:block">{shopName}</p>
          <h3 className="font-bold">{p.medicine} <span className="text-sm font-normal text-muted">· {t('xRegister.inStock', { qty: p.stock })}</span></h3>
          {p.rows.length === 0 ? <p className="text-sm text-muted">{t('xRegister.noMoves')}</p> : (
            <>
            {/* On a phone each entry is a card: in the table, what went in and out and the balance were off the screen. */}
            <ul className="mt-2 divide-y divide-line lg:hidden print:hidden">
              {p.rows.map((r, i) => (
                <li key={i} className="flex justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <b>{day(r.at)}</b> · {r.ref ?? t(`xRegister.kind.${r.kind}`, { defaultValue: r.kind })}
                    {(r.supplier || r.patient) && <span className="block">{r.supplier ?? r.patient}<span className="text-xs text-muted">{r.supplier ? r.supplierLicence && ` · DL ${r.supplierLicence}` : r.patientAddress && ` · ${r.patientAddress}`}</span></span>}
                    {r.doctor && <span className="block">{t('xRegister.doctor')}: {r.doctor}{r.doctorRegNo && ` (${r.doctorRegNo})`}<span className="block text-xs text-muted">{[r.doctorAddress, r.prescribedOn && t('xRegister.rxDate', { date: day(r.prescribedOn) })].filter(Boolean).join(' · ')}</span></span>}
                    {r.note && !r.supplier && !r.patient && <span className="block text-muted">{r.note}</span>}
                    {r.batch && <span className="block font-mono text-xs text-muted">{t('batches.batchNo')} {r.batch}</span>}
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    {r.in > 0 && <span className="block font-semibold text-brand-deep">{t('xRegister.in')} {r.in}</span>}
                    {r.out > 0 && <span className="block font-semibold text-due">{t('xRegister.out')} {r.out}</span>}
                    <span className="block">{t('xRegister.balance')} <b>{r.balance}</b></span>
                  </div>
                </li>
              ))}
            </ul>
            <table className="mt-2 hidden w-full min-w-[900px] lg:table print:table print:min-w-0 border-collapse text-sm print:text-[10px]">
              <thead className="bg-brand-soft text-left text-xs uppercase print:bg-white">
                <tr>
                  <th className="px-2 py-1">{t('cashTable.date')}</th><th className="px-2 py-1">{t('xRegister.ref')}</th><th className="px-2 py-1">{t('xRegister.party')}</th>
                  <th className="px-2 py-1">{t('xRegister.doctor')}</th><th className="px-2 py-1">{t('batches.batchNo')}</th>
                  <th className="px-2 py-1 text-right">{t('xRegister.in')}</th><th className="px-2 py-1 text-right">{t('xRegister.out')}</th><th className="px-2 py-1 text-right">{t('xRegister.balance')}</th>
                </tr>
              </thead>
              <tbody>
                {p.rows.map((r, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <td className="px-2 py-1 whitespace-nowrap">{day(r.at)}</td>
                    <td className="px-2 py-1">{r.ref ?? t(`xRegister.kind.${r.kind}`, { defaultValue: r.kind })}</td>
                    <td className="px-2 py-1">
                      {r.supplier && <>{r.supplier}{r.supplierLicence && <span className="block text-xs text-muted">DL {r.supplierLicence}</span>}</>}
                      {r.patient && <>{r.patient}{r.patientAddress && <span className="block text-xs text-muted">{r.patientAddress}</span>}</>}
                      {!r.supplier && !r.patient && <span className="text-muted">{r.note}</span>}
                    </td>
                    <td className="px-2 py-1">{r.doctor && <>{r.doctor}{r.doctorRegNo && ` (${r.doctorRegNo})`}<span className="block text-xs text-muted">{[r.doctorAddress, r.prescribedOn && t('xRegister.rxDate', { date: day(r.prescribedOn) })].filter(Boolean).join(' · ')}</span></>}</td>
                    <td className="px-2 py-1 font-mono text-xs">{r.batch}</td>
                    <td className="px-2 py-1 text-right tabular-nums">{r.in || ''}</td>
                    <td className="px-2 py-1 text-right tabular-nums">{r.out || ''}</td>
                    <td className="px-2 py-1 text-right font-semibold tabular-nums">{r.balance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </>
          )}
        </section>
      ))}
    </div>
  )
}
