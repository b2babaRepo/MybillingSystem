import { btn } from '../lib/buttonStyles'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ADMIN_REASONS, setAskHost, type AdminReason, type Question } from '../lib/ask'

const readReason = (text: string): AdminReason => { try { return JSON.parse(text) as AdminReason } catch { return { reason: '', note: '' } } }
const reasonReady = (text: string) => { const r = readReason(text); return !!r.reason && (r.reason !== 'other' || r.note.trim().length >= 3) }

/** An admin's reason: a tap on one of the reasons, and a note (needed for "other"). Kept as JSON in the box's text. */
function ReasonPicker({ text, setText }: { text: string; setText: (value: string) => void }) {
  const { t } = useTranslation()
  const r = readReason(text)
  const set = (next: Partial<AdminReason>) => setText(JSON.stringify({ ...r, ...next }))
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {ADMIN_REASONS.map((x) => (
          <button key={x} type="button" aria-pressed={r.reason === x} onClick={() => set({ reason: x })}
            className={`min-h-10 rounded-full border px-3 text-sm font-semibold ${r.reason === x ? 'border-brand bg-brand text-white' : 'border-line'}`}>{t(`reason.${x}`)}</button>
        ))}
      </div>
      <input value={r.caseRef ?? ''} onChange={(e) => set({ caseRef: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16) })} placeholder={t('reason.caseRef')}
        className="h-12 w-full rounded-xl border border-line px-3 font-mono text-[16px] outline-none focus:border-brand-line" />
      <input value={r.note} onChange={(e) => set({ note: e.target.value.slice(0, 300) })} placeholder={t(r.reason === 'other' ? 'reason.noteNeeded' : 'reason.note')}
        className="h-12 w-full rounded-xl border border-line px-3 text-[16px] outline-none focus:border-brand-line" />
    </div>
  )
}

/** Shows the questions from lib/ask (ask, confirmAsk, askSecret, tell). One at the root of the page. */
export function AskHost() {
  const { t } = useTranslation()
  const [question, setQuestion] = useState<Question | null>(null)
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setAskHost((q) => { setText(q.value ?? ''); setQuestion(q) })
    return () => setAskHost(null)
  }, [])
  useEffect(() => { if (question?.kind === 'text' || question?.kind === 'secret') input.current?.focus() }, [question])

  if (!question) return null
  const finish = (answer: string | null) => { question.done(answer); setQuestion(null) }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => finish(null)}>
      <form role="dialog" aria-modal="true" aria-label={question.message} onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); finish(question.kind === 'confirm' ? 'yes' : text) }}
        className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl">
        <p className="whitespace-pre-line text-[17px] font-semibold leading-snug">{question.message}</p>
        {question.kind === 'text' && (
          <input ref={input} value={text} onChange={(e) => setText(e.target.value)} className="mt-3 h-12 w-full rounded-xl border border-line px-3 text-[17px] outline-none focus:border-brand-line" />
        )}
        {question.kind === 'reason' && <ReasonPicker text={text} setText={setText} />}
        {question.kind === 'secret' && (
          <input ref={input} type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={text} aria-label={question.message}
            onChange={(e) => setText(e.target.value.replace(/\D/g, ''))} className="mt-3 h-14 w-full rounded-xl border border-line px-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-brand-line" />
        )}
        <div className={`mt-4 grid gap-2 ${question.kind === 'tell' ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {question.kind !== 'tell' && <button type="button" onClick={() => finish(null)} className="h-12 rounded-xl border border-line font-semibold">{t('cancel')}</button>}
          <button type="submit" disabled={question.kind === 'reason' && !reasonReady(text)} className={`h-12 rounded-xl disabled:opacity-50 ${btn.solid}`}>{question.kind === 'confirm' ? t('ask.yes') : t('ask.ok')}</button>
        </div>
      </form>
    </div>
  )
}
