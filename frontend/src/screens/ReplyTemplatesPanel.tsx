import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { notify } from '../lib/notify'

export interface ReplyTemplate { id: string; title: string; en: string; hi: string | null; gu: string | null; whatsAppApproved: boolean }

export const useTemplates = () => useQuery({ queryKey: ['platform', 'templates'], queryFn: () => api<ReplyTemplate[]>('/v1/platform/templates'), staleTime: 60_000 })

/** The words of a template in a language, falling back to English. */
export const templateText = (t: ReplyTemplate, lang: 'en' | 'hi' | 'gu') => (lang === 'hi' ? t.hi : lang === 'gu' ? t.gu : null) ?? t.en

/** A one-tap template picker: fills the text box in the chosen language (report C5). */
export function TemplatePicker({ onPick }: { onPick: (text: string) => void }) {
  const { t } = useTranslation()
  const templates = useTemplates().data ?? []
  const [lang, setLang] = useState<'en' | 'hi' | 'gu'>('hi')
  if (templates.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs">
      <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'hi' | 'gu')} aria-label={t('templates.language')} className="h-8 rounded-lg border border-line px-1">
        <option value="hi">हिंदी</option><option value="en">English</option><option value="gu">ગુજરાતી</option>
      </select>
      {templates.map((x) => (
        <button key={x.id} type="button" onClick={() => onPick(templateText(x, lang))} className="min-h-8 rounded-full border border-line px-2 font-semibold">
          {x.title}{x.whatsAppApproved ? ' ✅' : ''}
        </button>
      ))}
    </div>
  )
}

/** The team's reply templates, kept in English, Hindi and Gujarati. ✅ marks one approved as a WhatsApp utility template. */
export function ReplyTemplatesPanel() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const templates = useTemplates().data ?? []
  const blank = { title: '', en: '', hi: '', gu: '', whatsAppApproved: false }
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState<string | null>(null)

  async function save() {
    try {
      await api(editing ? `/v1/platform/templates/${editing}` : '/v1/platform/templates', editing ? 'PUT' : 'POST', form)
      setForm(blank); setEditing(null)
      notify.success(t('templates.saved'))
      await queryClient.invalidateQueries({ queryKey: ['platform', 'templates'] })
    } catch (e) { notify.error(e) }
  }

  async function remove(id: string) {
    try { await api(`/v1/platform/templates/${id}`, 'DELETE'); await queryClient.invalidateQueries({ queryKey: ['platform', 'templates'] }) } catch (e) { notify.error(e) }
  }

  const box = 'w-full rounded-xl border border-line p-2 text-sm'
  return (
    <section className="flex flex-col gap-2 rounded-2xl bg-white p-4">
      <h2 className="text-lg font-bold">💬 {t('templates.title')}</h2>
      <p className="text-sm text-muted">{t('templates.hint')}</p>
      <ul className="flex flex-col divide-y divide-[#edf2f1] text-sm">
        {templates.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="min-w-0 flex-1"><b>{x.title}</b>{x.whatsAppApproved ? ' ✅' : ''}<br /><span className="text-xs text-muted">{x.hi ?? x.en}</span></span>
            <button onClick={() => { setEditing(x.id); setForm({ title: x.title, en: x.en, hi: x.hi ?? '', gu: x.gu ?? '', whatsAppApproved: x.whatsAppApproved }) }} className="min-h-9 rounded-lg border border-line px-2 text-xs font-semibold">{t('templates.edit')}</button>
            <button onClick={() => void remove(x.id)} className="min-h-9 rounded-lg border border-line px-2 text-xs text-due">×</button>
          </li>
        ))}
      </ul>
      <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t('templates.name')} className={box} />
      <textarea value={form.en} onChange={(e) => setForm({ ...form, en: e.target.value })} placeholder="English" rows={2} className={box} />
      <textarea value={form.hi} onChange={(e) => setForm({ ...form, hi: e.target.value })} placeholder="हिंदी" rows={2} className={box} />
      <textarea value={form.gu} onChange={(e) => setForm({ ...form, gu: e.target.value })} placeholder="ગુજરાતી" rows={2} className={box} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.whatsAppApproved} onChange={(e) => setForm({ ...form, whatsAppApproved: e.target.checked })} className="h-5 w-5" />{t('templates.whatsApp')}</label>
      <button disabled={form.title.trim().length < 2 || form.en.trim().length < 2} onClick={() => void save()} className="min-h-11 self-start rounded-xl bg-brand px-4 font-semibold text-white disabled:opacity-50">{editing ? t('templates.update') : t('templates.add')}</button>
    </section>
  )
}
