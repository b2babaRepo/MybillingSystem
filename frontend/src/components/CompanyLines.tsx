import type { Company } from '../lib/company'
import { detailLines } from '../lib/itemDetails'
import type { BillView } from '../lib/types'

/** The bill's own language can differ from the app's, so the one drawing the paper hands its texts in. */
type T = (key: string) => string

/** Under the shop's name on every paper: address, contact number, email, GSTIN, PAN and licences. What is not set isn't there. */
export function CompanyLines({ company: c, t, className = 'text-sm' }: { company: Company; t: T; className?: string }) {
  return (
    <div className={className}>
      {c.address && <p className="whitespace-pre-line">{c.address}</p>}
      {c.phone && <p>{t('billFormat.contact')}: {c.phone}</p>}
      {c.email && <p className="break-words">{t('billFormat.email')}: {c.email}</p>}
      {c.gstin && <p>GSTIN: <b>{c.gstin}</b></p>}
      {c.ids.length > 0 && <p>{c.ids.join(' · ')}</p>}
      {c.drugLicence && <p>{c.drugLicence}</p>}
    </div>
  )
}

/** The details under an item's name: engine and chassis number, IMEI, colour. */
export function LineDetails({ text, t }: { text: string | null | undefined; t: T }) {
  const lines = detailLines(text, t)
  return lines.length > 0 ? <span className="block text-xs font-normal text-gray-700">{lines.map((x, i) => <span key={i} className="block break-words">{x}</span>)}</span> : null
}

/** The comment written at the counter. One kept for the shop is not drawn here: see the shop-only panel under the bill. */
export function BillCommentLine({ bill, t, className }: { bill: Pick<BillView['bill'], 'comment' | 'commentPrivate'>; t: T; className?: string }) {
  if (!bill.comment || bill.commentPrivate) return null
  return <div className={className}><b>{t('billNote.printed')}:</b> <span className="whitespace-pre-line break-words">{bill.comment}</span></div>
}
