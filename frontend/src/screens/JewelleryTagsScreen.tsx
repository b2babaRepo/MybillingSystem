import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { JewelleryTag, TagPages } from '../components/JewelleryTag'
import { PaperStep, Step, TagKinds } from '../components/TagSteps'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { choice } from '../lib/choice'
import { karat, type JewelleryPiece } from '../lib/jewellery'
import { getTagSheet, pieceFor, setTagSheet, tagBar, TAG_DESIGNS, TAG_SHEETS, TAG_TICKS, type TagDesign, type TagFields, type TagLook } from '../lib/jewelleryTag'
import { labelPageRule, pages, rollWidth, THIN_BAR, type LabelSheet } from '../lib/labels'
import { navigate } from '../router'

const DESIGN_KEY = 'gk-jwl-design', FIELDS_KEY = 'gk-jwl-fields'
const kept = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value) } catch { /* private window */ } }
const ALL: TagFields = { shop: true, gross: true, net: true, huid: true, qr: true, price: true }
const keptFields = (): TagFields => { try { return { ...ALL, ...(JSON.parse(kept(FIELDS_KEY) ?? '{}') as Partial<TagFields>) } } catch { return ALL } }

/** A made-up piece for the pictures of each design. */
const SAMPLE = { id: 'sample', tagNo: 101, name: 'Gold chain', category: null, metal: 'gold', purity: 916, gross: 8.25, stone: 0, net: 8.25, huid: 'AB12CD', fixedPrice: null } as unknown as JewelleryPiece
const PX = 96 / 25.4

/** A tag drawn to fit `width` pixels, whatever its real size. */
function Scaled({ p, look, width }: { p: JewelleryPiece; look: TagLook; width: number }) {
  const k = Math.min(width / (look.sheet.w * PX), 3)
  return (
    <span data-light className="block overflow-hidden rounded border border-line" style={{ width: look.sheet.w * PX * k, height: look.sheet.h * PX * k }}>
      <span className="block origin-top-left text-left font-normal" style={{ transform: `scale(${k})`, width: `${look.sheet.w}mm` }}><JewelleryTag p={p} look={look} /></span>
    </span>
  )
}

/**
 * A jeweller's tags, made in the same four steps as every shop's: the pieces (each has its own tag), how the tag looks,
 * the sticker paper, then check the big tag and print. Printed pieces are marked, so what still needs a tag is one tap away.
 */
export function JewelleryTagsScreen({ shopId, shopName, ids, isOwner }: { shopId: string; shopName: string; ids: string[]; isOwner: boolean }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const all = useQuery({ queryKey: [shopId, 'jewellery', 'pieces', 'all-for-tags'], queryFn: () => api<JewelleryPiece[]>('/v1/jewellery/pieces') }).data
  const code = useQuery({ queryKey: [shopId, 'jewellery', 'settings'], queryFn: () => api<{ priceCode: string | null }>('/v1/jewellery/settings') }).data?.priceCode ?? null
  const [picked, setPicked] = useState<string[]>(ids)
  const [q, setQ] = useState('')
  const [design, setDesign] = useState<TagDesign>(() => TAG_DESIGNS.find((d) => d === kept(DESIGN_KEY)) ?? 'weight')
  const [fields, setFields] = useState<TagFields>(keptFields)
  const [sheet, setSheet] = useState<LabelSheet>(getTagSheet)
  const [skip, setSkip] = useState('0')
  const [viewed, setViewed] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  // What the printer gets: every tag, or one to try. `printNow` waits for the page to hold it.
  const [printing, setPrinting] = useState<'all' | 'test'>('all')
  const [printNow, setPrintNow] = useState<'all' | 'test' | null>(null)

  const pieces = useMemo(() => all ?? [], [all])
  const chosen = picked.map((id) => pieces.find((p) => p.id === id)).filter((p): p is JewelleryPiece => !!p)
  const free = pieces.filter((p) => !p.sold && !picked.includes(p.id))
  const toPrint = free.filter((p) => !p.tagPrintedAt)
  const days = [...new Set(free.map((p) => p.createdAt.slice(0, 10)))].sort().reverse()
  const find = q.trim().toLowerCase()
  const matches = find ? free.filter((p) => pieceFor([p], q) || p.name.toLowerCase().includes(find)).slice(0, 12) : (toPrint.length > 0 ? toPrint : free).slice(0, 6)
  const add = (more: JewelleryPiece[]) => { setPicked((now) => [...new Set([...now, ...more.map((p) => p.id)])]); setMessage('') }

  const look: TagLook = { design, sheet, fields, shopName, code }
  const list = pages(chosen, sheet, Number(skip) || 0)
  const shown = chosen.find((p) => p.id === viewed) ?? chosen[0] ?? SAMPLE
  const thin = tagBar(look, shown) < THIN_BAR
  const paperTitle = sheet.name ?? t(sheet.roll ? 'labels.make.rollName' : 'labels.make.a4Name')
  const purity = (p: JewelleryPiece) => (p.metal === 'gold' ? karat(p.metal, p.purity) : `S${p.purity}`)

  function print(what: 'all' | 'test') {
    window.print()
    if (what === 'test') return
    // The mark is only a reminder of what still needs a tag: they are printed either way.
    void api('/v1/jewellery/pieces/tags-printed', 'POST', { ids: chosen.map((p) => p.id) }).then(async () => {
      await qc.invalidateQueries({ queryKey: [shopId, 'jewellery', 'pieces'] })
      setMessage(t('tagPrint.marked', { count: chosen.length }))
    }).catch(() => undefined)
  }
  const start = (what: 'all' | 'test') => { setPrinting(what); setPrintNow(what) }
  useEffect(() => {
    if (!printNow) return
    const wait = setTimeout(() => { setPrintNow(null); print(printNow) }, 200)
    return () => clearTimeout(wait)
  })

  const toggle = (key: keyof TagFields) => (
    <button key={key} type="button" aria-pressed={fields[key]} onClick={() => { const next = { ...fields, [key]: !fields[key] }; setFields(next); keep(FIELDS_KEY, JSON.stringify(next)) }}
      className={`min-h-11 rounded-xl border-[1.5px] px-3 text-sm font-semibold ${fields[key] ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line text-muted'}`}>{fields[key] && '✓ '}{t(`tagPrint.field.${key}`)}</button>
  )

  return (
    <div className="mx-auto w-full max-w-6xl p-4 max-lg:pb-28">
      <style>{`${labelPageRule(sheet)} @media print { html, body { margin: 0 !important; padding: 0 !important; } body > *:not(.gk-labels) { display: none !important; } .label-page { break-after: page; break-inside: avoid; } .label-page:last-child { break-after: auto; } }`}</style>
      <h1 className="mb-3 text-xl font-bold print:hidden">{t('jwl.tagsTitle')}</h1>
      {isOwner && <TagKinds on="pieces" />}
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_380px] print:hidden">
        <div className="flex min-w-0 flex-col gap-3">
          <Step n={1} title={t('tagPrint.step1')} hint={t('tagPrint.step1Hint')}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('tagPrint.find')} aria-label={t('tagPrint.find')}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || !find) return
                e.preventDefault()
                const hit = pieceFor(pieces, q) ?? matches[0]
                if (hit) { add([hit]); setViewed(hit.id); setQ('') }
              }} className="h-12 rounded-2xl border-[1.5px] border-line px-3" />
            {!find && free.length > 0 && <div className="flex flex-wrap gap-2">
              {toPrint.length > 0 && <button type="button" onClick={() => add(toPrint)} className={`min-h-11 rounded-xl px-4 ${chosen.length > 0 ? btn.outline : btn.solid}`}>{t('tagPrint.addUnprinted', { n: toPrint.length })}</button>}
              <select value="" onChange={(e) => add(free.filter((p) => p.createdAt.startsWith(e.target.value)))} aria-label={t('tagPrint.addDay')} className="h-11 rounded-xl border-[1.5px] border-line bg-white px-3 text-sm font-semibold">
                <option value="" disabled>{t('tagPrint.addDay')}</option>
                {days.map((d) => <option key={d} value={d}>{new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {free.filter((p) => p.createdAt.startsWith(d)).length}</option>)}
              </select>
            </div>}
            {matches.length > 0 && <div className="flex flex-wrap gap-2">
              {matches.map((p) => <button key={p.id} type="button" onClick={() => { add([p]); setViewed(p.id); setQ('') }} className="min-h-11 rounded-xl border-[1.5px] border-line px-3 text-left text-sm font-semibold hover:bg-ground">+ J-{p.tagNo} {p.name}</button>)}
            </div>}
            {all && matches.length === 0 && (find || chosen.length === 0) && <p className="text-sm text-muted">{t('tagPrint.none')}</p>}
            {chosen.length > 0 && <>
              <div className="flex items-center justify-between gap-2 border-t border-line pt-2 text-sm font-semibold">{t('tagPrint.chosen', { n: chosen.length })}
                <button type="button" onClick={() => setPicked([])} className={`min-h-11 px-2 ${btn.link}`}>{t('tagPrint.unselectAll')}</button></div>
              <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto">
                {chosen.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 py-1.5">
                    <button type="button" onClick={() => setViewed(p.id)} className="min-h-11 min-w-0 flex-1 text-left">
                      <span className="block font-bold">J-{p.tagNo} · {p.name}</span>
                      <span className="block text-sm text-muted">{purity(p)} · {p.net.toFixed(3)} g{p.huid && ` · ${p.huid}`}{p.tagPrintedAt && ` · ${t('tagPrint.printedOn', { date: new Date(p.tagPrintedAt).toLocaleDateString() })}`}</span>
                    </button>
                    <button type="button" onClick={() => setPicked(picked.filter((id) => id !== p.id))} aria-label={`${t('labels.remove')}: J-${p.tagNo}`} className="h-11 w-11 shrink-0 rounded-xl border border-line">✕</button>
                  </li>
                ))}
              </ul>
            </>}
          </Step>

          <Step n={2} title={t('labels.make.step2')} hint={t('labels.make.step2Hint')}>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2" role="radiogroup" aria-label={t('labels.design')}>
              {TAG_DESIGNS.map((d) => (
                <button key={d} type="button" role="radio" aria-checked={design === d} onClick={() => { setDesign(d); keep(DESIGN_KEY, d) }} className={choice(design === d)}>
                  <span aria-hidden><Scaled width={136} p={SAMPLE} look={{ design: d, sheet: TAG_SHEETS[0], fields: { ...ALL, qr: d === 'hallmark' }, shopName, code }} /></span>
                  {t(`tagPrint.designs.${d}`)}
                </button>
              ))}
            </div>
            <p className="text-sm font-semibold">{t('labels.make.showOn')}</p>
            <div className="flex flex-wrap gap-2">{TAG_TICKS[design].map(toggle)}</div>
            <p className="text-sm text-muted">{t('tagPrint.rule')}</p>
            <button type="button" onClick={() => { navigate('/jewellery'); setTimeout(() => document.getElementById('price-code')?.scrollIntoView({ behavior: 'smooth' }), 600) }} className={`min-h-11 self-start ${btn.link}`}>{t('tagPrint.priceCodeLink')}</button>
          </Step>

          <PaperStep n={3} shopId={shopId} common={TAG_SHEETS} sheet={sheet} onSheet={(s) => { setTagSheet(s); setSheet(s) }} skip={skip} onSkip={setSkip} onError={setMessage} />
        </div>

        <Step n={4} title={t('labels.make.step4')} hint={t('labels.make.bigger', { paper: `${paperTitle}, ${Math.round(sheet.w)} × ${Math.round(sheet.h)} mm` })} className="lg:sticky lg:top-4">
          <div className="grid place-items-center overflow-hidden rounded-xl bg-ground px-2 py-5"><Scaled p={shown} look={look} width={320} /></div>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
            <dt>{t('labels.make.tags')}</dt><dd className="text-right font-bold">{chosen.length}</dd>
            <dt>{t(sheet.roll ? 'labels.make.rollPaper' : 'labels.make.sheetsNeeded')}</dt><dd className="text-right font-bold">{sheet.roll ? paperTitle : list.length}</dd>
          </dl>
          {thin && <p role="status" className="rounded-xl bg-warn-soft p-2 text-sm text-warn-ink">{t('tagPrint.thin')}</p>}
          {message && <p role="status" className="text-sm font-semibold">{message}</p>}
          <button type="button" disabled={chosen.length === 0} onClick={() => start('test')} className={`min-h-12 rounded-xl ${btn.outline} disabled:opacity-50`}>{t('labels.make.testOne')}</button>
          <div className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(68px+env(safe-area-inset-bottom))] max-lg:z-10 max-lg:border-t max-lg:border-line max-lg:bg-white max-lg:p-3">
            <button type="button" onClick={() => start('all')} disabled={chosen.length === 0} className={`h-14 w-full rounded-xl text-lg ${btn.solid}`}>{chosen.length > 0 ? t('labels.make.printAll', { count: chosen.length }) : t('tagPrint.pickFirst')}</button>
          </div>
          <details className="text-sm"><summary className="min-h-11 cursor-pointer content-center font-semibold">{t('labels.make.tips')}</summary>
            <p className="text-muted">{t(sheet.roll ? 'labels.rollTip' : 'labels.sheetTip', { w: rollWidth(sheet), h: sheet.h })}</p></details>
        </Step>
      </div>

      {list.length > 0 && (
        <details className="mt-3 rounded-card bg-white p-4 shadow-sm print:hidden"><summary className="min-h-11 cursor-pointer content-center font-semibold">{t('labels.make.seeSheets')}</summary>
          <div className="overflow-x-auto"><div className="flex w-max flex-col gap-3 p-1 [&_.label-page]:shadow [&_.label-page]:ring-1 [&_.label-page]:ring-gray-300">
            <TagPages list={list.slice(0, sheet.roll ? 12 : 3)} look={look} />
          </div></div>
          {list.length > (sheet.roll ? 12 : 3) && <p className="mt-2 text-sm text-muted">{t('labels.morePages', { count: list.length - (sheet.roll ? 12 : 3) })}</p>}
        </details>
      )}
      {createPortal(<div className="gk-labels hidden print:block"><TagPages list={printing === 'test' ? pages([shown], sheet, Number(skip) || 0) : list} look={look} /></div>, document.body)}
    </div>
  )
}
