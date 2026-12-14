import { GST_STATES } from './states'
import type { XlsxCell, XlsxSheet } from './xlsx'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** dd-MM-yyyy (portal JSON) → dd-Mmm-yyyy, the date style of the GSTN Excel template. */
const day = (d: string) => { const [dd, mm, yyyy] = d.split('-'); return `${dd}-${MON[Number(mm) - 1]}-${yyyy}` }
/** "09" → "09-Uttar Pradesh", as the template's Place Of Supply list writes it. */
const pos = (code: string) => `${code}-${GST_STATES[code] ?? ''}`
const tax = (i: Json) => i.itm_det

/** A sheet laid out like the official template: summary on rows 1–3, the column heads on row 4, data from row 5. */
function sheet(name: string, title: string, heads: string[], rows: XlsxCell[][], summary: XlsxCell[] = []): XlsxSheet {
  return { name, headerRow: 3, rows: [[title], [], summary, heads, ...rows] }
}

/**
 * GSTR-1 on the GSTN Excel template (sheets b2b, b2cl, b2cs, cdnr, cdnur, hsn(b2b), hsn(b2c), docs), built from the same
 * data as the portal JSON. CAs work in this workbook; the offline tool imports it sheet by sheet.
 */
export function gstr1Sheets(file: Json): XlsxSheet[] {
  const b2b = (file.b2b ?? []).flatMap((p: Json) => p.inv.flatMap((inv: Json) => inv.itms.map((i: Json) => [
    p.ctin, '', inv.inum, day(inv.idt), inv.val, pos(inv.pos), inv.rchrg, '', 'Regular B2B', '', tax(i).rt, tax(i).txval, tax(i).csamt ?? 0,
  ])))
  const b2cl = (file.b2cl ?? []).flatMap((g: Json) => g.inv.flatMap((inv: Json) => inv.itms.map((i: Json) => [
    inv.inum, day(inv.idt), inv.val, pos(g.pos), '', tax(i).rt, tax(i).txval, tax(i).csamt ?? 0, '',
  ])))
  const b2cs = (file.b2cs ?? []).map((r: Json) => ['OE', pos(r.pos), '', r.rt, r.txval, r.csamt ?? 0, ''])
  const cdnr = (file.cdnr ?? []).flatMap((p: Json) => p.nt.flatMap((n: Json) => n.itms.map((i: Json) => [
    p.ctin, '', n.nt_num, day(n.nt_dt), n.ntty, pos(n.pos), n.rchrg, 'Regular B2B', n.val, '', tax(i).rt, tax(i).txval, tax(i).csamt ?? 0,
  ])))
  const cdnur = (file.cdnur ?? []).flatMap((n: Json) => n.itms.map((i: Json) => [
    n.typ, n.nt_num, day(n.nt_dt), n.ntty, pos(n.pos), n.val, '', tax(i).rt, tax(i).txval, tax(i).csamt ?? 0,
  ]))
  const hsnHeads = ['HSN', 'Description', 'UQC', 'Total Quantity', 'Total Value', 'Rate', 'Taxable Value', 'Integrated Tax Amount', 'Central Tax Amount', 'State/UT Tax Amount', 'Cess Amount']
  const hsn = (rows: Json[] = []) => rows.map((h) => [h.hsn_sc, '', h.uqc, h.qty, +(h.txval + h.iamt + h.camt + h.samt).toFixed(2), h.rt, h.txval, h.iamt, h.camt, h.samt, h.csamt ?? 0])
  const docName: Record<number, string> = { 1: 'Invoices for outward supply', 5: 'Credit Note' }
  const docs = (file.doc_issue?.doc_det ?? []).flatMap((d: Json) => d.docs.map((x: Json) => [docName[d.doc_num] ?? String(d.doc_num), x.from, x.to, x.totnum, x.cancel]))
  const sum = (rows: XlsxCell[][], col: number) => +rows.reduce((a, r) => a + (Number(r[col]) || 0), 0).toFixed(2)

  return [
    sheet('b2b', 'Summary For B2B(4)', ['GSTIN/UIN of Recipient', 'Receiver Name', 'Invoice Number', 'Invoice date', 'Invoice Value', 'Place Of Supply', 'Reverse Charge', 'Applicable % of Tax Rate', 'Invoice Type', 'E-Commerce GSTIN', 'Rate', 'Taxable Value', 'Cess Amount'], b2b,
      ['Recipients', new Set(b2b.map((r: XlsxCell[]) => r[0])).size, 'Invoices', new Set(b2b.map((r: XlsxCell[]) => r[2])).size, 'Taxable Value', sum(b2b, 11)]),
    sheet('b2cl', 'Summary For B2CL(5)', ['Invoice Number', 'Invoice date', 'Invoice Value', 'Place Of Supply', 'Applicable % of Tax Rate', 'Rate', 'Taxable Value', 'Cess Amount', 'E-Commerce GSTIN'], b2cl,
      ['Invoices', new Set(b2cl.map((r: XlsxCell[]) => r[0])).size, 'Taxable Value', sum(b2cl, 6)]),
    sheet('b2cs', 'Summary For B2CS(7)', ['Type', 'Place Of Supply', 'Applicable % of Tax Rate', 'Rate', 'Taxable Value', 'Cess Amount', 'E-Commerce GSTIN'], b2cs, ['Taxable Value', sum(b2cs, 4)]),
    sheet('cdnr', 'Summary For CDNR(9B)', ['GSTIN/UIN of Recipient', 'Receiver Name', 'Note Number', 'Note Date', 'Note Type', 'Place Of Supply', 'Reverse Charge', 'Note Supply Type', 'Note Value', 'Applicable % of Tax Rate', 'Rate', 'Taxable Value', 'Cess Amount'], cdnr,
      ['Notes', new Set(cdnr.map((r: XlsxCell[]) => r[2])).size, 'Taxable Value', sum(cdnr, 11)]),
    sheet('cdnur', 'Summary For CDNUR(9B)', ['UR Type', 'Note Number', 'Note Date', 'Note Type', 'Place Of Supply', 'Note Value', 'Applicable % of Tax Rate', 'Rate', 'Taxable Value', 'Cess Amount'], cdnur, ['Taxable Value', sum(cdnur, 8)]),
    sheet('hsn(b2b)', 'Summary For HSN(12) B2B', hsnHeads, hsn(file.hsn?.hsn_b2b)),
    sheet('hsn(b2c)', 'Summary For HSN(12) B2C', hsnHeads, hsn(file.hsn?.hsn_b2c)),
    sheet('docs', 'Summary of documents issued during the tax period (13)', ['Nature of Document', 'Sr. No. From', 'Sr. No. To', 'Total Number', 'Cancelled'], docs),
  ]
}
