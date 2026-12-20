import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { adminReason, api } from '../lib/api'
import { shownError } from '../lib/notify'
import { ListError, parseList, readListFile, textCells, type ParsedList } from '../lib/subsidyList'
import { Button, Drawer, Input } from './ui'

interface Loaded extends ParsedList { key: string; file: string }
interface Result { created: number; updated: number; newlySelected: number; erased: number; problems: string[]; shops?: { id: string; name: string; created: number; updated: number }[] }
const PART = 500
const AREA = ['district', 'block', 'panchayat'] as const

/**
 * Adds the lists the owner downloaded from the government portal: several panchayats at once, counted by machine before
 * anything is saved. Uses the text of SubsidyFarmersScreen ("sf."), which opens it.
 * `platform`: the platform team adds it once and each shop gets its own area (one reason for the whole upload).
 */
export function FarmerListUpload({ shopId, platform, onClose }: { shopId: string; platform?: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [lists, setLists] = useState<Loaded[]>([])
  const [bad, setBad] = useState<string[]>([])
  const [paste, setPaste] = useState('')
  const [onlySelected, setOnlySelected] = useState(false)
  const [skip, setSkip] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  // Kept until the whole upload is in: a try after a dropped connection is still the same upload.
  const importId = useRef(crypto.randomUUID())

  const why = (e: unknown) => t(`sf.bad_${e instanceof ListError ? e.problem : 'notList'}`)
  const keep = (file: string, list: ParsedList): Loaded => ({ ...list, file, key: crypto.randomUUID() })

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    const good: Loaded[] = []
    const problems: string[] = []
    for (const file of files) {
      if (file.size > 10_000_000) { problems.push(`${file.name}: ${t('sf.bad_notList')}`); continue }
      try { good.push(keep(file.name, await readListFile(file))) } catch (x) { problems.push(`${file.name}: ${why(x)}`) }
    }
    setLists((old) => [...old, ...good])
    setBad(problems)
    setResult(null)
  }

  function addPaste() {
    try {
      const list = keep(t('sf.pasted'), parseList(textCells(paste)))
      setLists((old) => [...old, list])
      setPaste('')
      setBad([])
      setResult(null)
    } catch (x) { setBad([why(x)]) }
  }

  const everyone = lists.flatMap((l) => l.rows)
  const wanted = (r: { scheme: string | null; implement: string }) => (!onlySelected || r.scheme !== null) && !skip.includes(r.implement)
  const rows = lists.flatMap((l) => l.rows.filter(wanted).map((r) => ({ ...r, district: r.district ?? l.area.district.trim(), block: r.block ?? l.area.block.trim(), panchayat: r.panchayat ?? l.area.panchayat.trim() })))
  const machines = [...everyone.reduce((m, r) => {
    const at = m.get(r.implement) ?? { selected: 0, total: 0 }
    return m.set(r.implement, { selected: at.selected + (r.scheme ? 1 : 0), total: at.total + 1 })
  }, new Map<string, { selected: number; total: number }>())].sort((a, b) => b[1].selected - a[1].selected || b[1].total - a[1].total)
  const unfinished = lists.reduce((n, l) => n + l.unfinished, 0)
  const damaged = lists.reduce((n, l) => n + l.damaged, 0)
  const noPlace = rows.some((r) => !r.district || !r.block || !r.panchayat)

  async function save() {
    setBusy(true)
    setError('')
    const sum: Result = { created: 0, updated: 0, newlySelected: 0, erased: 0, problems: [] }
    try {
      const why = platform ? await adminReason() : undefined
      for (let i = 0; i < rows.length; i += PART) {
        const part = await api<Result>(platform ? '/v1/platform/subsidy-list' : '/v1/subsidy-farmers/import', 'POST', { importId: importId.current, rows: rows.slice(i, i + PART) }, why)
        sum.created += part.created
        sum.updated += part.updated
        sum.newlySelected += part.newlySelected
        sum.erased += part.erased
        sum.problems.push(...part.problems)
        for (const s of part.shops ?? []) {
          const at = (sum.shops ??= []).find((x) => x.id === s.id)
          if (at) { at.created += s.created; at.updated += s.updated } else sum.shops.push({ ...s })
        }
      }
      importId.current = crypto.randomUUID()
      setResult(sum)
      setLists([])
      setSkip([])
    } catch (e) {
      setError(shownError(e))
    } finally {
      setBusy(false)
      void queryClient.invalidateQueries({ queryKey: platform ? ['platform'] : [shopId, 'subsidy-farmers'] })
    }
  }

  return (
    <Drawer title={t('sf.add')} onClose={onClose} wide>
      <div className="flex flex-col gap-3 text-sm">
        {result ? (
          <section className="flex flex-col gap-1 rounded-card bg-brand-soft p-4">
            <b className="text-base">{t('sf.done')}</b>
            <span>{t('sf.doneCounts', { created: result.created, updated: result.updated })}</span>
            {result.newlySelected > 0 && <b className="text-blue-700">{t('sf.doneNew', { count: result.newlySelected })}</b>}
            {result.erased > 0 && <span>{t('sf.doneErased', { count: result.erased })}</span>}
            {result.problems.slice(0, 10).map((p) => <span key={p} className="text-due">{p}</span>)}
            {platform && (result.shops?.length
              ? result.shops.map((s) => <span key={s.id}><b>{s.name}</b>: {t('sf.doneCounts', { created: s.created, updated: s.updated })}</span>)
              : <span className="font-semibold text-due">{t('sf.noShopGot')}</span>)}
            <Button className="mt-2" onClick={onClose}>{platform ? t('a11y.close') : t('sf.seeFarmers')}</Button>
          </section>
        ) : (
          <ol className="list-decimal rounded-card bg-white py-3 pr-3 pl-8 text-muted">
            <li>{t('sf.how1')} <a href="https://farmech.bihar.gov.in/Citizen/progressDist.aspx" target="_blank" rel="noreferrer" className="font-semibold text-brand underline">farmech.bihar.gov.in</a></li>
            <li>{t('sf.how2')}</li>
            <li>{t('sf.how3')}</li>
          </ol>
        )}
        <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-brand-line bg-white font-bold text-brand">
          {t('sf.chooseFiles')}
          <input type="file" multiple accept=".xls,.xlsx,.csv,.html,.htm,.txt" className="sr-only" onChange={(e) => void pick(e)} />
        </label>
        <details>
          <summary className="min-h-10 cursor-pointer content-center font-semibold text-brand">{t('sf.orPaste')}</summary>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} aria-label={t('sf.orPaste')} placeholder={t('sf.pasteHint')} className="w-full rounded-xl border border-line bg-white p-3" />
          <Button tone="plain" className="w-full" disabled={!paste.trim()} onClick={addPaste}>{t('sf.readPaste')}</Button>
        </details>
        {bad.map((b) => <p key={b} className="rounded-xl bg-due-soft p-3 font-semibold text-due">{b}</p>)}

        {lists.map((l) => (
          <section key={l.key} className="flex flex-col gap-2 rounded-card bg-white p-3">
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0"><b className="block truncate">{l.file}</b>{t('sf.inFile', { count: l.rows.length, selected: l.rows.filter((r) => r.scheme).length })}</span>
              <button type="button" onClick={() => setLists(lists.filter((x) => x.key !== l.key))} className="min-h-10 shrink-0 font-semibold text-due underline">{t('sf.removeFile')}</button>
            </div>
            {l.rows.some((r) => !r.panchayat) && (
              <div className="grid grid-cols-3 gap-2">
                {AREA.map((a) => (
                  <label key={a} className="flex min-w-0 flex-col gap-0.5 text-xs text-muted">{t(`sf.${a}`)}
                    <Input small value={l.area[a]} maxLength={80} onChange={(e) => setLists(lists.map((x) => (x.key === l.key ? { ...x, area: { ...x.area, [a]: e.target.value } } : x)))} className={`w-full ${l.area[a].trim() ? '' : 'border-due'}`} />
                  </label>
                ))}
              </div>
            )}
          </section>
        ))}

        {lists.length > 0 && (
          <section className="flex flex-col gap-2 rounded-card bg-white p-3">
            {/* The platform keeps the whole list: what one shop sells says nothing about the others. */}
            {!platform && <>
              <label className="flex min-h-10 items-center gap-2 font-semibold"><input type="checkbox" checked={onlySelected} onChange={(e) => setOnlySelected(e.target.checked)} className="h-5 w-5" />{t('sf.onlySelected')}</label>
              <b>{t('sf.whichMachines')}</b>
              <ul className="divide-y divide-line">
                {machines.map(([name, n]) => (
                  <li key={name}><label className="flex min-h-10 items-center gap-2">
                    <input type="checkbox" checked={!skip.includes(name)} onChange={(e) => setSkip(e.target.checked ? skip.filter((s) => s !== name) : [...skip, name])} className="h-5 w-5 shrink-0" />
                    <span className="flex-1">{name}</span><span className="shrink-0 text-muted">{t('sf.machineCount', { selected: n.selected, total: n.total })}</span>
                  </label></li>
                ))}
              </ul>
            </>}
            {unfinished > 0 && <p className="text-muted">{t('sf.unfinished', { count: unfinished })}</p>}
            {damaged > 0 && <p className="font-semibold text-due">{t('sf.damaged', { count: damaged })}</p>}
            {noPlace && <p className="font-semibold text-due">{t('sf.fillPlace')}</p>}
            {error && <p className="font-semibold text-due">{error}</p>}
            <Button busy={busy} disabled={rows.length === 0 || noPlace} onClick={() => void save()}>{t('sf.addNow', { count: rows.length })}</Button>
            <p className="text-xs text-muted">{t('sf.noCaste')}</p>
          </section>
        )}
      </div>
    </Drawer>
  )
}
