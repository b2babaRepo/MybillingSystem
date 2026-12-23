import { useProducts } from '../lib/products'
import { pathOf, suggestGroup, useCategories } from '../lib/categories'
import { navigate } from '../router'
import { STARTER_TYPES, useShopSettings, type ShopType } from '../lib/reports'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui'
import { api } from '../lib/api'
import { STARTER_CATALOGUE, type ImportRow } from '../lib/catalogue'
import { checkRows, IMPORT_FIELDS, readGrid, type ImportField, type ItemRow, type Mapping } from '../lib/itemImport'
import { shownError } from '../lib/notify'

/**
 * Loading a shop's items fast (the plan's target: about 300 in under an hour). Paste from Excel, pick a CSV,
 * or start from the common kirana list. Names the shop already has are skipped, so importing twice is safe.
 */
const PLACEHOLDER: Partial<Record<ShopType, string>> = {
  building_materials: 'Cement OPC 53 (50 kg), bag, 385, 360, Cement, 100, 20\nसरिया 12 mm, किलो, 62',
  paint: 'Wall Emulsion 20 L, piece, 4200, 3900, Paint, 5, 2\nप्राइमर 4 L, piece, 650',
  hardware: 'Door hinge 4 inch, pair, 45, 35, Hinges, 50, 10\nपेंच 1 इंच, piece, 2',
  woodwork: 'Plywood 18 mm 8x4, piece, 2400, 2000, Plywood, 20, 5\nबीडिंग पट्टी, running_ft, 12',
  electrical: 'LED bulb 9 W, piece, 120, 90, Lights, 50, 10\nतार 1.5 sq mm, metre, 18',
  medical: 'Paracetamol 650 mg (strip of 15), piece, 32, 24, Fever & pain, 40, 10\nखांसी की सिरप 100 ml, piece, 95',
  beauty: 'Shampoo 180 ml, piece, 199, 150, Products, 12, 3\nहेयर ऑयल 100 ml, piece, 120',
  sweets: 'Kaju katli, kg, 900, 650, Mithai, 5, 1\nनमकीन भुजिया, kg, 280',
  toys: 'Remote car, piece, 650, 480, Cars, 6, 2\nगुड़िया, piece, 250',
  clothes: 'Cotton shirt (M), piece, 699, 450, Shirts, 10, 3\nसूती साड़ी, piece, 1200',
  water_supply: 'Water jar 20 L (refill), jar, 30, 18, Water, 50, 10\nपानी की बोतल 1 L, piece, 20',
  banquet: 'Stage decoration, piece, 15000, 9000, Decor\nजनरेटर (प्रति घंटा), piece, 1200',
  restaurant: 'Paneer butter masala, piece, 260, 120, Main course\nतंदूरी रोटी, piece, 20',
  lodge: 'Extra bed, piece, 500, 0, Room extras\nनाश्ता, piece, 150',
  sales_service: 'Submersible pump 1 HP, piece, 14500, 12000, Pumps, 4, 1\nकैपेसिटर 36 mfd, piece, 180',
  agri_equipment: 'Rotavator 6 ft, piece, 98000, 86000, Rotavators, 2, 1\nरोटावेटर ब्लेड L, piece, 120',
  hygiene: 'Floor cleaner 5 L, piece, 950, 760, Floor care, 20, 5\nटॉयलेट क्लीनर 5 L, piece, 650',
  dairy: 'Cattle feed 50 kg, bag, 1450, 1300, Feed, 20, 5\nमिनरल मिक्सचर 1 kg, packet, 180',
  other: 'Item name, piece, 100, 80, Category, 10, 2',
}

export function ImportScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  // Columns matched by their headers (Vyapar, VedBill, Tally, Marg or a hand-made sheet); the shop can change any match.
  const grid = readGrid(text)
  const [override, setOverride] = useState<{ text: string; mapping: Mapping } | null>(null)
  const mapping = override?.text === text ? override.mapping : grid.mapping
  const checked = checkRows(grid, mapping)
  const good = checked.flatMap((c) => (c.row ? [c.row] : []))
  const bad = checked.filter((c) => !c.row)
  const setColumn = (i: number, field: ImportField | null) =>
    setOverride({ text, mapping: mapping.map((f, k) => (k === i ? field : f === field && field ? null : f)) })
  // Rows with no group take the group of the shop's look-alike items, when the shop has groups (it can switch this off).
  const groupRows = (useCategories(shopId).data ?? []).filter((g) => g.isActive)
  const shopItems = useProducts(shopId).products
  const [fillGroups, setFillGroups] = useState(true)
  const guessed = new Map<number, string>()
  if (groupRows.length > 0) good.forEach((r, i) => {
    if (r.category?.trim()) return
    const id = suggestGroup(r.name, shopItems)
    if (id && groupRows.some((g) => g.id === id)) guessed.set(i, pathOf(groupRows, id))
  })
  const ready = fillGroups ? good.map((r, i) => (guessed.has(i) ? { ...r, category: guessed.get(i)! } : r)) : good
  const toServer = (r: ItemRow) => ({ ...r })
  const type = useShopSettings(shopId).data?.type ?? 'kirana'
  const hasTradeList = type !== 'kirana' && STARTER_TYPES.includes(type)

  async function upload(rows: (ImportRow | ReturnType<typeof toServer>)[]) {
    setBusy(true)
    setMessage('')
    try {
      const result = await api<{ created: number; skipped: number }>('/v1/products/import', 'POST', { rows })
      setMessage(t('stock.imported', result))
      setText('')
      void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
    } catch (err) {
      setMessage(shownError(err))
    } finally {
      setBusy(false)
    }
  }

  // A trade's own starter list, with GST and HSN, comes from the server.
  async function addTradeList() {
    setBusy(true)
    setMessage('')
    try {
      const result = await api<{ created: number; skipped: number }>('/v1/products/starter', 'POST', {})
      setMessage(t('stock.imported', result))
      void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
    } catch (err) {
      setMessage(shownError(err))
    } finally {
      setBusy(false)
    }
  }

  async function readFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setText(await file.text())
  }

  return (
    <div className="flex flex-col gap-3 p-4">
      {message && <p className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">{message}</p>}
      <Button onClick={() => navigate('/items/pick')}>{t('pick.title')}</Button>

      {type === 'kirana' && (
      <section className="flex flex-col gap-2 rounded-card bg-white p-4">
        <h2 className="text-base font-bold">{t('stock.starter')}</h2>
        <p className="text-sm text-muted">{t('stock.starterHint', { count: STARTER_CATALOGUE.length })}</p>
        <Button disabled={busy} onClick={() => upload(STARTER_CATALOGUE)}>{t('stock.starter')}</Button>
      </section>
      )}
      {hasTradeList && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4">
          <h2 className="text-base font-bold">{t(`stock.tradeStarter.${type}`)}</h2>
          <p className="text-sm text-muted">{t('stock.tradeStarterHint')}</p>
          <Button disabled={busy} onClick={() => void addTradeList()}>{t(`stock.tradeStarter.${type}`)}</Button>
        </section>
      )}

      <section className="flex flex-col gap-2 rounded-card bg-white p-4">
        <h2 className="text-base font-bold">{t('stock.import')}</h2>
        <p className="text-sm text-muted">{t('stock.importHint')}</p>
        <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-line font-semibold text-brand">
          {t('stock.chooseFile')}
          <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" onChange={readFile} className="sr-only" />
        </label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          aria-label={t('stock.import')}
          placeholder={PLACEHOLDER[type] ?? 'Aashirvaad Atta 5kg, pkt, 245, 230, Atta & rice, 12, 4\nचीनी, किलो, 48'}
          className="rounded-[14px] border border-line p-3 font-mono text-sm"
        />
        {grid.cells.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold">{grid.hasHeader ? t('itemImport.matched') : t('itemImport.noHeader')}</p>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="bg-brand-soft">
                    {(grid.cells[0] ?? []).map((head, i) => (
                      <th key={i} className="p-1 text-left align-top">
                        {grid.hasHeader && <span className="block truncate font-normal text-muted">{head}</span>}
                        <select value={mapping[i] ?? ''} onChange={(e) => setColumn(i, (e.target.value || null) as ImportField | null)} aria-label={t('itemImport.columnOf', { n: i + 1 })} className="h-9 rounded-lg border border-line bg-white px-1 text-xs font-semibold">
                          <option value="">{t('itemImport.skip')}</option>
                          {IMPORT_FIELDS.map((f) => <option key={f} value={f}>{t(`itemImport.field.${f}`)}</option>)}
                        </select>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {grid.cells.slice(grid.hasHeader ? 1 : 0, (grid.hasHeader ? 1 : 0) + 6).map((row, r) => (
                    <tr key={r} className="border-t border-line">{row.map((c, k) => <td key={k} className={`p-1 ${mapping[k] ? '' : 'text-muted line-through'}`}>{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!mapping.includes('name') && <p className="text-sm text-due">{t('itemImport.needName')}</p>}
            {bad.length > 0 && (
              <div role="alert" className="rounded-xl bg-red-50 p-2 text-sm text-due">
                <p className="font-semibold">{t('itemImport.badRows', { count: bad.length })}</p>
                <ul className="list-disc pl-5">
                  {bad.slice(0, 15).map((b) => (
                    <li key={b.line}>{t('itemImport.row', { n: b.line })}: {b.problems.map((p) => t(`itemImport.problem.${p.problem}`, { value: p.value ?? '' })).join('; ')}</li>
                  ))}
                </ul>
                {bad.length > 15 && <p>{t('itemImport.more', { count: bad.length - 15 })}</p>}
              </div>
            )}
            {good.length > 0 && <p className="text-sm font-semibold">{t('stock.rowsReady', { count: good.length })}</p>}
            {guessed.size > 0 && (
              <div className="rounded-xl bg-brand-soft p-2 text-sm">
                <label className="flex min-h-10 items-center gap-2 font-semibold">
                  <input type="checkbox" checked={fillGroups} onChange={(e) => setFillGroups(e.target.checked)} className="h-5 w-5" />
                  {t('itemImport.fillGroups', { count: guessed.size })}
                </label>
                <ul className="pl-7 text-xs text-muted">
                  {[...guessed].slice(0, 4).map(([i, path]) => <li key={i}>{good[i].name} → {path}</li>)}
                  {guessed.size > 4 && <li>{t('itemImport.more', { count: guessed.size - 4 })}</li>}
                </ul>
              </div>
            )}
          </div>
        )}
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          {/* Leave without importing: back to the items list, nothing saved. */}
          <Button tone="plain" disabled={busy} onClick={() => navigate('/items')}>{t('cancel')}</Button>
          <Button disabled={busy || good.length === 0 || !mapping.includes('name')} onClick={() => upload(ready.map(toServer))}>
            {t('stock.importNow', { count: good.length })}
          </Button>
        </div>
      </section>
    </div>
  )
}
