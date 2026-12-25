import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import './EntryGrid.css'
import { sameItemCode } from '../lib/barcode'
import { rankItems } from '../lib/counterSearch'
import { readFind } from '../lib/findBox'
import { formatRupees } from '../lib/format'
import { formatStripQty } from '../lib/stripQty'
import type { Customer, Product } from '../lib/types'
import { UnderBox } from './UnderBox'

/**
 * The counter's search box over the entry grid: a scan, a name, a short code, "/category", "@customer" or "3*name".
 * What it finds goes on the grid as a row, and the cursor stays here for the next item.
 */
export function EntryFind({ products, customers, onAdd, onCode, onCustomer, onLoose }: {
  products: Product[]; customers: Customer[]
  onAdd: (item: Product, quantity: number | null) => void
  /** A scanned or typed code: true when it was an item. */ onCode: (code: string, quantity: number | null) => boolean | Promise<boolean>
  onCustomer: (id: string) => void; onLoose: (name: string) => void
}) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const categories = useMemo(() => [...new Set(products.map((p) => p.category).filter(Boolean) as string[])].sort(), [products])
  const find = readFind(text, categories)
  const { mode, quantity, category, query } = find

  const clear = () => { setText(''); setActive(0); setOpen(false) }
  const hits: { key: string; title: string; under: string; low?: boolean; end: string; pick: () => void }[] = !open || !text.trim() ? []
    : mode === 'customer' ? customers.filter((c) => !query || c.name.toLowerCase().includes(query.toLowerCase()) || (c.phone ?? '').includes(query)).slice(0, 8)
      .map((c) => ({ key: c.id, title: c.name, under: c.phone ?? '', end: '', pick: () => { onCustomer(c.id); clear() } }))
    : mode === 'category' ? categories.filter((c) => c.toLowerCase().includes(query)).slice(0, 24)
      .map((c) => ({ key: c, title: c, under: '', end: '›', pick: () => { setText(`/${c} `); setActive(0) } }))
    : rankItems(products, query, category).map((p) => ({
        key: p.id, title: p.name, low: !p.uncounted && !p.isService && p.stock <= 0,
        under: p.isService ? '' : p.uncounted ? t('stock.notCounted') : t('entryGrid.stock', { n: formatStripQty(p.stock, p.unitsPerPack), unit: t(`units.${p.unit}`) }),
        end: p.sellingPrice > 0 ? formatRupees(p.sellingPrice) : t('stock.noPrice'), pick: () => { onAdd(p, quantity); clear() },
      }))
  const at = Math.min(active, Math.max(0, hits.length - 1))
  useEffect(() => { if (hits.length > 0) document.getElementById(`ef-hit-${at}`)?.scrollIntoView({ block: 'nearest' }) }, [at, hits.length])

  // Opened at a computer: ready to scan or type, no click first.
  useEffect(() => { if (window.matchMedia?.('(min-width: 1024px) and (pointer: fine)').matches) document.getElementById('eg-search')?.focus() }, [])

  async function enter() {
    if (!text.trim()) return
    if (mode === 'item' && query) {
      const short = /^\d{1,6}$/.test(query) ? products.find((x) => sameItemCode(x.barcode, query)) : undefined
      if (short) { onAdd(short, quantity); clear(); return }
      // A code is exact, a name match is a guess. A name with a number in it ("Sugar 5 kg") is no code.
      const name = hits.length > 0 && /\s/.test(query)
      if (!name && /\d/.test(query)) {
        // Emptied first: the next scan can follow before the server has answered about this one.
        const typed = text
        clear()
        if (await onCode(query, quantity)) return
        if (/^\d{8,14}$/.test(query)) return
        if (hits.length === 0) { setText((now) => now || typed); setOpen(true); return }
      }
    }
    hits[at]?.pick()
  }

  const none = open && text.trim() !== '' && hits.length === 0 && (query !== '' || category !== null)
  return (
    <div id="eg-search-box" className="relative flex h-14 min-w-0 flex-1 basis-full items-center gap-3 rounded-2xl border border-line bg-white pl-4 pr-3 shadow-sm transition focus-within:border-brand-line focus-within:ring-4 focus-within:ring-brand-line/10 lg:basis-64">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-brand"><path d="M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5" /></svg>
      <span className="flex min-w-0 flex-1 flex-col">
        <input id="eg-search" value={text} placeholder={t('counterBox.placeholder')} aria-label={t('counterBox.placeholder')} aria-describedby="eg-search-hint" autoComplete="off" autoCapitalize="off" spellCheck={false}
          role="combobox" aria-expanded={hits.length > 0} aria-controls="ef-hits" aria-autocomplete="list" aria-activedescendant={hits.length > 0 ? `ef-hit-${at}` : undefined}
          onChange={(e) => { setText(e.target.value); setOpen(true); setActive(0) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return
            if (e.key === 'Enter') { e.preventDefault(); void enter() }
            else if (e.key === 'Escape') clear()
            else if (e.key === 'ArrowDown') { e.preventDefault(); if (hits.length > 0) setActive((at + 1) % hits.length); else if (!text) document.getElementById('eg-new')?.focus() }
            else if (e.key === 'ArrowUp' && hits.length > 0) { e.preventDefault(); setActive((at + hits.length - 1) % hits.length) }
          }}
          className="h-7 w-full min-w-0 bg-transparent text-[17px] font-medium outline-none placeholder:font-normal placeholder:text-muted" />
        <span id="eg-search-hint" title={t('counterBox.hint')} className="truncate text-xs text-muted max-lg:hidden">{t('counterBox.hint')}</span>
      </span>
      {open && text.trim() !== '' && (hits.length > 0 || none) && (
        <UnderBox anchor="eg-search-box" width={440}><ul id="ef-hits" role="listbox" aria-label={t('counterBox.placeholder')}>
          {hits.map((h, k) => (
            <li key={h.key} id={`ef-hit-${k}`} role="option" aria-selected={k === at} onMouseDown={(e) => { e.preventDefault(); h.pick() }}>
              <span className="min-w-0 flex-1"><b className="block break-words">{h.title}</b>{h.under && <span className={`block text-sm ${h.low ? 'font-semibold text-due' : 'text-muted'}`}>{h.under}</span>}</span>
              <b className="shrink-0">{h.end}</b>
            </li>
          ))}
          {none && <>
            <p className="px-3 py-3 text-sm text-muted">{t(mode === 'item' ? 'entryGrid.none' : 'entryGrid.nothing', { text: query || category! })}</p>
            {mode === 'item' && query && !/^\d+$/.test(query) && <li role="option" aria-selected={false} className="font-semibold text-brand" onMouseDown={(e) => { e.preventDefault(); onLoose(query); clear() }}>+ {t('entryGrid.loose', { text: query })}</li>}
          </>}
        </ul></UnderBox>
      )}
    </div>
  )
}
