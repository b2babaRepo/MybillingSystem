import type { AdminReason } from './ask'

export const readReason = (text: string): AdminReason => { try { return JSON.parse(text) as AdminReason } catch { return { reason: '', note: '' } } }
export const reasonReady = (text: string) => { const r = readReason(text); return !!r.reason && (r.reason !== 'other' || r.note.trim().length >= 3) }
