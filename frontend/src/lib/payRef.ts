/** The ways of paying that leave a number behind: UPI and bank transfers a UTR, a card its slip number, a cheque its number. */
export type RefWay = 'upi' | 'card' | 'bank' | 'cheque'
export type BankWay = 'NEFT' | 'RTGS' | 'IMPS'
export const BANK_WAYS: BankWay[] = ['NEFT', 'RTGS', 'IMPS']

/** What is typed in the reference box. `kind`: how a bank transfer went; `bank` and `date` are a cheque's. */
export interface PayRef { no: string; kind: BankWay; bank: string; date: string }
export const emptyRef = (): PayRef => ({ no: '', kind: 'NEFT', bank: '', date: '' })

export const isRefWay = (way: string): way is RefWay => way === 'upi' || way === 'card' || way === 'bank' || way === 'cheque'

/** The number as typed, kept to what each kind may hold: a cheque digits, a UTR letters and digits. */
export function cleanRefNo(way: RefWay, raw: string): string {
  if (way === 'cheque') return raw.replace(/\D/g, '').slice(0, 12)
  if (way === 'card') return raw.replace(/[^0-9a-zA-Z\-/. ]/g, '').toUpperCase().slice(0, 30)
  return raw.replace(/[^0-9a-zA-Z]/g, '').toUpperCase().slice(0, 30)
}

/**
 * What is wrong with the number, if anything. It is optional (the bill can't wait for a UTR), but a typed one must be
 * whole; a customer's cheque needs its number, which is how it is found again when the bank clears it.
 */
export function refProblem(way: RefWay, ref: PayRef, chequeNeedsNo = false): 'short' | 'cheque' | null {
  const no = ref.no.trim()
  if (way === 'cheque') return no === '' ? (chequeNeedsNo ? 'cheque' : null) : no.length < 4 ? 'cheque' : null
  if (no === '') return null
  return no.length < (way === 'card' ? 4 : 6) ? 'short' : null
}

/** The reference as it is stored: "RTGS SBINR5202612", "Cheque SBI 004471", the bare UTR for UPI. The number comes last, so a bank statement line can be matched on it. */
export function refText(way: string, ref: PayRef): string | null {
  const no = ref.no.trim()
  if (!isRefWay(way) || !no) return null
  if (way === 'bank') return `${ref.kind} ${no}`
  if (way === 'cheque') return ['Cheque', ref.bank.trim().slice(0, 18), no].filter(Boolean).join(' ')
  return no
}
