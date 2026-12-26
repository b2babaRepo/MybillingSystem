import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { formatRupees, whatsAppLink } from '../lib/format'

export interface RunItem { customerId: string; name: string; phone: string | null; balance: number; oldestDays: number }

/**
 * Today's reminders one after another, from the shopkeeper's own WhatsApp: open, press Send there, come back, and the next
 * customer is ready. The app can't see whether Send was pressed, so it says "opened", never "sent".
 */
export function RemindersRun({ items, messageFor, onOpened, onClose }: { items: RunItem[]; messageFor: (i: RunItem) => string; onOpened: (i: RunItem) => void; onClose: () => void }) {
  const { t } = useTranslation()
  // The list as it was at the start: the page's own list gets shorter as each one is marked.
  const [list] = useState(items)
  const [at, setAt] = useState(0)
  const [opened, setOpened] = useState(0)
  const [last, setLast] = useState<RunItem | null>(null)
  const now = list[at]
  const green = 'flex min-h-13 items-center justify-center rounded-xl bg-[#15803d] px-4 text-lg font-bold text-white'
  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-3" aria-label={t('waFree.run')}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{t('waFree.run')}</h2>
        <button type="button" onClick={onClose} className={`min-h-11 ${btn.link}`}>{t('waFree.close')}</button>
      </div>
      <p className="text-sm text-muted" aria-live="polite">{t('waFree.progress', { at: Math.min(at + 1, list.length), total: list.length })}</p>
      <div role="progressbar" aria-label={t('waFree.run')} aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={at} className="h-2 overflow-hidden rounded-full bg-line">
        <div className="h-full bg-[#15803d]" style={{ width: `${(at / list.length) * 100}%` }} />
      </div>
      {last && (
        <p role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-soft p-3 text-sm text-brand-deep">{t('waFree.openedFor', { name: last.name })}
          <a href={whatsAppLink(last.phone, messageFor(last))} target="_blank" rel="noreferrer" className="flex min-h-11 items-center font-semibold underline">{t('waFree.again')}</a></p>
      )}
      {now ? (
        <>
          <div className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
            <h3 className="text-lg font-bold">{now.name}</h3>
            <p className="flex items-baseline justify-between gap-3"><b className="text-2xl text-due">{formatRupees(now.balance)}</b><span className="text-sm text-muted">{t('supTable.days', { count: now.oldestDays })}</span></p>
            <p className="whitespace-pre-line break-words">{messageFor(now)}</p>
            <a href={whatsAppLink(now.phone, messageFor(now))} target="_blank" rel="noreferrer" className={green}
              onClick={() => { onOpened(now); setLast(now); setOpened(opened + 1); setAt(at + 1) }}>{t('waFree.open')}</a>
            <button type="button" onClick={() => { setLast(null); setAt(at + 1) }} className={`min-h-12 rounded-xl ${btn.outline}`}>{t('waFree.skip')}</button>
          </div>
          {list.length > at + 1 && (
            <div className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
              <b>{t('waFree.next')}</b>
              {list.slice(at + 1, at + 6).map((i) => <p key={i.customerId} className="flex justify-between gap-3"><span className="min-w-0 truncate">{i.name}</span><span>{formatRupees(i.balance)}</span></p>)}
              {list.length > at + 6 && <p className="text-sm text-muted">{t('waFree.moreLeft', { count: list.length - at - 6 })}</p>}
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
          <h3 className="text-lg font-bold">{t('waFree.allDone')}</h3>
          <p>{t('waFree.result', { opened, skipped: list.length - opened })}</p>
          <button type="button" onClick={onClose} className={`min-h-12 rounded-xl ${btn.outline}`}>{t('waFree.back')}</button>
        </div>
      )}
    </section>
  )
}
