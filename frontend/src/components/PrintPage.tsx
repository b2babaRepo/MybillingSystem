import { btn } from '../lib/buttonStyles'
import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { whatsAppLink } from '../lib/format'
import { useAutoWhatsApp } from '../lib/autoWhatsApp'
import { getPaper, pageRule, setPaper, type Paper } from '../lib/paper'
import type { ReceiptRow } from '../lib/escpos'
import { shownError, shownDone } from '../lib/notify'
import './PhoneBill.css'

export interface DoneBill { title: string; line: string; onNew: () => void; /** The ordinary page: returns, delivery, cancelling. */ onMore: () => void }

/** A print page: back, print, WhatsApp and the paper choice (A4, 80 mm, 58 mm roll), then the shop's header and the content. */
export function Page({ title, subtitle, shareText, phone, children, receipt, pdfName, logo, theme, corner, tools, bare, opensDrawer, noHead, rollRows, after, accent, customer, details, done, waBill, waReady = false }: {
  title: string; subtitle: string; shareText: string; phone: string | null; children: ReactNode; receipt?: () => ReceiptRow[]; pdfName?: string
  /** The shop's logo (a data URL), beside its name. */
  logo?: string | null
  /** The bill's print style: classic (plain), modern (coloured band) or compact (small type, more on a page). */
  theme?: string | null
  /** Top right of the header: "Original for recipient" and the like. */
  corner?: ReactNode
  /** Extra controls in the toolbar (not printed). */
  tools?: ReactNode
  /** Just the page, as a preview inside another screen: no toolbar, no full-screen height, A4 layout. */
  bare?: boolean
  /** Asked when printing to a Bluetooth printer: open the cash drawer after it (a cash bill just made). */
  opensDrawer?: () => boolean
  /** The content draws its own header (the boxed GST invoice): no shop header on top. */
  noHead?: boolean
  /** On a roll (80 / 58 mm), draw these receipt rows instead of the page: a till receipt, not a squeezed A4 bill. */
  rollRows?: () => ReceiptRow[]
  /** Shop-only panels under the bill, on every paper. */
  after?: ReactNode
  /** The shop's bill colour (#RRGGBB): headings and bands. */
  accent?: string | null
  /** Opened by the customer from a link: only print and save, none of the shop's printer and layout controls. */
  customer?: boolean
  /** Under the shop's name: its address, contact, GSTIN. What this paper is then goes to the right. */
  details?: ReactNode
  /** A bill saved a moment ago on a phone: what came in on top, and what to do next under the thumb. */
  done?: DoneBill | null
  /** The bill this page shows: after "Pay & WhatsApp" it opens WhatsApp once. */
  waBill?: string
  /** The message is complete (its link has come), so WhatsApp needn't wait. */
  waReady?: boolean
}) {
  const { t } = useTranslation()
  const wa = useAutoWhatsApp(bare || customer ? undefined : waBill, shareText, waReady)
  const [btState, setBtState] = useState<string | null>(null)
  const [pdfState, setPdfState] = useState<'busy' | 'saved' | 'failed' | null>(null)
  /** The bill as a PDF file, straight into WhatsApp (phone share sheet), or saved where the browser can't share files. */
  async function pdfShare() {
    setPdfState('busy')
    try {
      const { receiptPdf, sharePdf } = await import('../lib/billPdf')
      const file = await receiptPdf(receipt!(), pdfName ?? title)
      const how = await sharePdf(file, shareText)
      setPdfState(how === 'saved' ? 'saved' : null)
    } catch {
      setPdfState('failed')
    }
  }
  // Straight to a Bluetooth thermal printer, where the browser can (Chrome on Android and computers; not iPhone).
  const bt = !customer && !!receipt && typeof navigator !== 'undefined' && 'bluetooth' in navigator
  async function btPrint(choose: boolean) {
    setBtState(t('btPrint.sending'))
    try {
      const { bluetoothPrint, drawerOnCashBill } = await import('../lib/btPrinter')
      const name = await bluetoothPrint(receipt!(), paper === '58' ? '58' : '80', choose, drawerOnCashBill() && !!opensDrawer?.())
      setBtState(shownDone(t('btPrint.done', { name })))
    } catch (e) {
      // Closing the printer list isn't a problem worth showing.
      setBtState(e instanceof Error && e.name === 'NotFoundError' ? null : t('btPrint.failed', { error: shownError(e) }))
    }
  }
  const [paper, choosePaper] = useState<Paper>(getPaper)
  // How long the printed part is: the shop-only buttons below it don't print, so they don't count.
  const roll = useRef<HTMLDivElement>(null)
  const [lengthMm, setLengthMm] = useState(297)
  useEffect(() => {
    const box = roll.current
    if (!box || paper === 'a4' || paper === 'a5') return
    const measure = () => {
      const printed = [...box.children].filter((c) => !c.classList.contains('print:hidden'))
      const bottom = Math.max(...printed.map((c) => c.getBoundingClientRect().bottom))
      setLengthMm(((bottom - box.getBoundingClientRect().top) / 96) * 25.4 + 8)
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    return () => watch.disconnect()
  }, [paper])
  const rule = pageRule(paper, lengthMm)
  // Opened with "Print" from the bill screen: show the print dialog straight away, once.
  useEffect(() => {
    let auto = false
    // A preview inside the bill screen never prints by itself, nor uses up a print asked of the real bill page.
    if (bare) return
    try { auto = sessionStorage.getItem('gk-autoprint') === '1'; sessionStorage.removeItem('gk-autoprint') } catch { /* no storage */ }
    if (auto && !bare) setTimeout(() => window.print(), 300)
  }, [bare])
  const toolbar = (
    <div className="sticky top-0 z-10 -mx-6 -mt-6 mb-4 flex flex-wrap gap-2 border-b border-line bg-white/95 px-6 py-3 backdrop-blur max-sm:static max-sm:grid max-sm:grid-cols-2 max-sm:[&>*]:w-full max-sm:[&>*]:min-w-0 max-sm:[&>*]:justify-center max-sm:[&>*]:px-2 max-sm:[&>*]:text-sm print:hidden">
      {!customer && <button onClick={() => history.back()} className="h-11 rounded-xl border border-line px-4 font-semibold transition hover:bg-[#f6faf9]" aria-label={t('a11y.back')}>←</button>}
      <button onClick={() => window.print()} className={`flex h-11 items-center gap-1.5 px-4 rounded-xl ${btn.solid}`}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V3h12v6M3 9h18v8H3zM6 14h12v7H6z" /></svg>{t('print.printPdf')}</button>
      {!customer && <a href={whatsAppLink(phone, shareText)} target="_blank" rel="noreferrer" className="flex h-11 items-center gap-1.5 rounded-xl bg-[#15803d] px-4 font-semibold text-white shadow-sm hover:bg-green-800"><span aria-hidden>💬</span>{t('print.share')}</a>}
      {receipt && <button disabled={pdfState === 'busy'} onClick={() => void pdfShare()} className="flex h-11 items-center gap-1.5 rounded-xl border-2 border-[#15803d] bg-white px-4 font-semibold text-[#15803d] shadow-sm hover:bg-green-50 disabled:opacity-50"><span aria-hidden>📄</span>{t('print.pdfShare')}</button>}
      {bt && <button onClick={() => void btPrint(false)} className="flex h-11 items-center gap-1.5 rounded-xl bg-slate-800 px-4 font-semibold text-white shadow-sm hover:bg-slate-900"><span aria-hidden>🧾</span>{t('btPrint.button')}</button>}
      {!customer && <select aria-label={t('paper.label')} value={paper} onChange={(e) => { const next = e.target.value as Paper; setPaper(next); choosePaper(next) }} className="h-11 rounded-xl border border-line bg-white px-2 font-semibold transition hover:bg-[#f6faf9]">
        <option value="a4">{t('paper.a4')}</option>
        <option value="a5">{t('paper.a5')}</option>
        <option value="80">{t('paper.r80')}</option>
        <option value="58">{t('paper.r58')}</option>
      </select>}
      {!customer && tools}
    </div>
  )
  return (
    <div data-light style={accent ? { ['--bill-accent' as string]: accent } : undefined} className={bare ? 'bg-white p-5 text-black' : 'mx-auto min-h-dvh max-w-2xl bg-white p-6 text-black print:m-0 print:min-h-0 print:max-w-none print:p-0' + (done ? ' pd-page' : '')}>
      {rule && !bare && <style>{rule}</style>}
      {!bare && <>
      {done ? <>
        <div className="pd-top print:hidden" role="status"><span aria-hidden>✓</span><p><b>{done.title}</b>{done.line}</p></div>
        <details className="pd-more print:hidden"><summary>{t('phoneBill.printSettings')}</summary>{toolbar}</details>
      </> : toolbar}
      {wa && (
        <p role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900 print:hidden">{t(wa.opened ? 'waFree.opened' : 'waFree.notOpened')}
          <a href={whatsAppLink(wa.phone, shareText)} target="_blank" rel="noreferrer" className={wa.opened ? 'flex min-h-11 items-center underline' : 'flex min-h-12 items-center rounded-xl bg-[#15803d] px-4 text-base font-bold text-white'}>{t(wa.opened ? 'waFree.again' : 'waFree.open')}</a></p>
      )}
      {pdfState === 'saved' && (
        <p role="status" className="mb-3 flex flex-wrap items-center gap-3 text-sm print:hidden">{t('print.pdfSaved')}
          <a href={whatsAppLink(phone, shareText)} target="_blank" rel="noreferrer" className="font-semibold text-[#15803d] underline">{t('print.pdfOpenWa')}</a></p>
      )}
      {pdfState === 'failed' && <p role="status" className="mb-3 text-sm text-due print:hidden">{t('print.pdfFailed')}</p>}
      {bt && btState && (
        <p role="status" className="mb-3 flex flex-wrap items-center gap-3 text-sm print:hidden">{btState}
          <button onClick={() => void btPrint(true)} className="font-semibold text-brand underline">{t('btPrint.change')}</button></p>
      )}
      </>}
      {rollRows && !bare && (paper === '80' || paper === '58') ? <div ref={roll} className={`receipt receipt-${paper}`}><ReceiptView rows={rollRows()} /></div> : <div ref={roll} className={`${paper === 'a4' || paper === 'a5' || bare ? '' : `receipt receipt-${paper}`} print-theme-${theme ?? 'classic'}`}>
        {!noHead && <header className="print-head mb-4 flex items-start gap-3 border-b-2 border-black pb-3">
          {logo && <img src={logo} alt="" className="print-logo h-16 w-16 shrink-0 object-contain" />}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold">{title}</h1>
            {details ?? <p className="text-base">{subtitle}</p>}
          </div>
          {(corner || details) && <div className="max-w-[45%] shrink-0 text-right">
            {details && <p className="text-base font-bold">{subtitle}</p>}
            {corner && <p className="text-xs font-bold uppercase">{corner}</p>}
          </div>}
        </header>}
        {children}
      </div>}
      {!done && after}
      {done && !bare && (
        <div className="pd-foot print:hidden">
          <div>
            <button type="button" onClick={() => window.print()}>{t('phoneBill.printAgain')}</button>
            <a href={whatsAppLink(phone, shareText)} target="_blank" rel="noreferrer">WhatsApp</a>
            {receipt && <button type="button" disabled={pdfState === 'busy'} onClick={() => void pdfShare()}>PDF</button>}
            <button type="button" onClick={done.onMore}>{t('phoneBill.more')}</button>
          </div>
          <button type="button" id="phone-new-bill" onClick={done.onNew}>+ {t('phoneBill.newBill')}</button>
        </div>
      )}
    </div>
  )
}

/** Receipt rows as a till receipt: centred head, dashed rules, label on the left and figure on the right. */
/** A QR on the roll preview, drawn square by square like the printer will. */
function ReceiptQr({ text }: { text: string }) {
  const m = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules
  const cells: string[] = []
  for (let r = 0; r < m.size; r++) for (let k = 0; k < m.size; k++) if (m.get(r, k)) cells.push(`M${k + 1} ${r + 1}h1v1h-1z`)
  return <svg viewBox={`0 0 ${m.size + 2} ${m.size + 2}`} className="mx-auto my-2 w-3/5" shapeRendering="crispEdges"><path d={cells.join('')} fill="#000" /></svg>
}

export function ReceiptView({ rows }: { rows: ReceiptRow[] }) {
  return (
    <div className="roll-receipt font-mono">
      {rows.map((r, i) => {
        if ('rule' in r) return <hr key={i} className="my-1 border-0 border-t border-dashed border-black" />
        if ('gap' in r) return <div key={i} className="h-3" />
        if ('qr' in r) return <ReceiptQr key={i} text={r.qr} />
        if ('stamp' in r) return <p key={i} className="roll-stamp mx-auto my-2 w-fit border-4 border-black px-4 py-1 text-center font-black uppercase tracking-[0.2em]">{r.stamp}</p>
        const size = r.big ? 'roll-big font-extrabold' : r.bold ? 'font-bold' : ''
        if ('left' in r) return <p key={i} className={`flex justify-between gap-2 ${size}`}><span>{r.left}</span><span className="shrink-0 text-right">{r.right}</span></p>
        return <p key={i} className={`${size} ${r.align === 'center' ? 'text-center' : r.align === 'right' ? 'text-right' : ''}`}>{r.text}</p>
      })}
    </div>
  )
}
