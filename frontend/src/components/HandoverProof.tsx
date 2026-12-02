import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'

interface Proof {
  proof: 'otp' | 'signature' | null; provedAt: string | null; signedBy: string | null; codeSentTo: string | null; codeExpiresAt: string | null; signatureDataUrl: string | null
}

/**
 * The customer confirms they got the goods (a bill or challan) or their repaired machine (a job): a 6-digit code sent to
 * their phone that they read back, or their signature on the screen with their name. Confirming a bill or challan
 * marks its delivery delivered. Once confirmed it shows how and when, and the signature prints on the bill.
 */
export function HandoverProof({ kind, id, phone, onConfirmed }: { kind: 'bill' | 'challan' | 'job'; id: string; phone?: string | null; onConfirmed?: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = ['handover', kind, id]
  const saved = useQuery({ queryKey: key, queryFn: () => api<Proof>(`/v1/handover/${kind}/${id}`), retry: false }).data
  const [way, setWay] = useState<'otp' | 'signature' | null>(null)
  const [number, setNumber] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  if (!saved) return null

  async function done(next: Proof) {
    queryClient.setQueryData(key, next)
    await queryClient.invalidateQueries({ queryKey: ['dispatch', kind, id] })
    onConfirmed?.()
  }

  async function send() {
    setBusy(true)
    try {
      queryClient.setQueryData(key, await api<Proof>(`/v1/handover/${kind}/${id}/code`, 'POST', { phone: number.trim() || null }))
      notify.success(t('handover.codeSent'))
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  async function confirm(body: { code?: string; signatureDataUrl?: string; signedBy?: string }) {
    setBusy(true)
    try {
      await done(await api<Proof>(`/v1/handover/${kind}/${id}/confirm`, 'POST', body))
      notify.success(t('handover.confirmed'))
      setWay(null)
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  if (saved.proof) {
    return (
      <div className="flex flex-col gap-1 rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-strong">
        <span className="font-semibold">✅ {t(saved.proof === 'otp' ? 'handover.byOtp' : 'handover.bySignature', { name: saved.signedBy ?? '', time: formatDateTime(saved.provedAt!) })}</span>
        {saved.signatureDataUrl && <img src={saved.signatureDataUrl} alt={t('handover.signatureOf', { name: saved.signedBy ?? '' })} className="h-16 w-fit rounded bg-white" />}
      </div>
    )
  }

  const input = 'h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[15px]'
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-dashed border-brand-line p-3 print:hidden">
      <span className="text-sm font-semibold">{t('handover.title')}</span>
      <span className="text-xs text-muted">{t('handover.hint')}</span>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setWay('otp')} aria-pressed={way === 'otp'} className={`h-10 rounded-full px-3.5 text-sm font-semibold ${way === 'otp' ? 'bg-brand text-white' : 'border border-line bg-white'}`}>📱 {t('handover.otp')}</button>
        <button onClick={() => setWay('signature')} aria-pressed={way === 'signature'} className={`h-10 rounded-full px-3.5 text-sm font-semibold ${way === 'signature' ? 'bg-brand text-white' : 'border border-line bg-white'}`}>✍️ {t('handover.signature')}</button>
      </div>

      {way === 'otp' && (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input className={input} inputMode="tel" value={number} onChange={(e) => setNumber(e.target.value)} placeholder={phone ? t('handover.sameNumber', { phone }) : t('handover.number')} aria-label={t('handover.number')} />
            <button disabled={busy} onClick={() => void send()} className="h-11 shrink-0 rounded-xl border border-brand px-3 font-semibold text-brand-strong">{t(saved.codeSentTo ? 'handover.resend' : 'handover.send')}</button>
          </div>
          {saved.codeSentTo && (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void confirm({ code }) }}>
              <input className={`${input} tracking-[0.3em]`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder={t('handover.codeFrom', { phone: saved.codeSentTo })} aria-label={t('handover.code')} />
              <button disabled={busy || code.length !== 6} className="h-11 shrink-0 rounded-xl bg-brand px-4 font-semibold text-white disabled:opacity-50">{t('handover.confirm')}</button>
            </form>
          )}
        </div>
      )}

      {way === 'signature' && <SignaturePad busy={busy} name={name} setName={setName} onDone={(dataUrl) => void confirm({ signatureDataUrl: dataUrl, signedBy: name.trim() })} />}
    </div>
  )
}

/** A box to sign in with a finger or mouse; hands back a small PNG. */
function SignaturePad({ busy, name, setName, onDone }: { busy: boolean; name: string; setName: (v: string) => void; onDone: (dataUrl: string) => void }) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [drawn, setDrawn] = useState(false)

  useEffect(() => {
    const c = canvas.current!
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#111827'
  }, [])

  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * e.currentTarget.width, ((e.clientY - r.top) / r.height) * e.currentTarget.height] as const
  }
  const clear = () => {
    const c = canvas.current!
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
    setDrawn(false)
  }

  return (
    <div className="flex flex-col gap-2">
      <canvas ref={canvas} width={480} height={160} aria-label={t('handover.signHere')} className="w-full max-w-[480px] touch-none rounded-xl border border-line bg-white"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const [x, y] = at(e); const ctx = e.currentTarget.getContext('2d')!; ctx.beginPath(); ctx.moveTo(x, y) }}
        onPointerMove={(e) => { if (!drawing.current) return; const [x, y] = at(e); const ctx = e.currentTarget.getContext('2d')!; ctx.lineTo(x, y); ctx.stroke(); setDrawn(true) }}
        onPointerUp={() => { drawing.current = false }} />
      <div className="flex flex-wrap gap-2">
        <input className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[15px]" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('handover.signerName')} aria-label={t('handover.signerName')} />
        <button onClick={clear} className="h-11 rounded-xl border border-line px-3 text-sm">{t('handover.clear')}</button>
        <button disabled={busy || !drawn || !name.trim()} onClick={() => onDone(canvas.current!.toDataURL('image/png'))} className="h-11 rounded-xl bg-brand px-4 font-semibold text-white disabled:opacity-50">{t('handover.confirm')}</button>
      </div>
    </div>
  )
}
