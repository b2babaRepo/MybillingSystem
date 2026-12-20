import { describe, expect, it } from 'vitest'
import { listDate, ListError, parseList, readListFile, textCells } from './subsidyList'
import { zip } from './xlsx'

const HEAD = ['Sl No', 'ReferenceNo', 'RegistrationID', 'Application Date', 'Farmer Name', 'Village', 'Scheme', 'Category', 'Implement', 'Make', 'Status']
const A = ['1', '001703202600000001', '2321000000001', '07/11/2026', 'SAMPLE  ONE', 'Rampur', 'SMAM', 'General', 'Cultivator(T/D)', '', 'VerifyByDDAE']
const B = ['2', '001703202600000002', '2321000000002', '12/11/2026', 'SAMPLE TWO', 'Rampur', '', 'SC', 'Thresher, 35 BHP', '', 'VerifyByDDAE']
const C = ['3', '001703202600000003', '2321000000003', '13/11/2026', 'SAMPLE THREE', 'Rampur', '', 'General', 'Rotavator', '', 'Not Finalize']
const html = (rows: string[][]) => `<style>td{}</style><div><span>District :</span></div><div><span>Buxar</span></div><div>Block : BRAHMPUR</div><div>Panchayat:</div>
 <div>BRAHMPUR</div><div>Financial Year :</div><div>2026-2027</div><table><tr>${HEAD.map((h) => `<th scope="col">${h}</th>`).join('')}</tr>
 ${rows.map((r) => `<tr>${r.map((c) => `<td>\n <a href="x">${c || '&nbsp;'}</a></td>`).join('')}</tr>`).join('')}</table>`
const enc = new TextEncoder()

it('says when a report has only totals and no farmers', () => {
  expect(() => parseList(textCells('Sl No\tDistrict Name\tTotal App.\tFinalize By Farmer\n1\tAraria\t5444\t4906'))).toThrow('totals')
})

describe('the portal list', () => {
  const check = (list: ReturnType<typeof parseList>) => {
    expect(list.rows.map((r) => [r.referenceNo, r.name, r.scheme, r.implement, r.appliedOn])).toEqual([
      ['001703202600000001', 'SAMPLE ONE', 'SMAM', 'Cultivator(T/D)', '2026-11-07'], ['001703202600000002', 'SAMPLE TWO', null, 'Thresher, 35 BHP', '2026-11-12'],
    ])
    expect(list.unfinished).toBe(1)
    expect(list.area).toEqual({ district: 'Buxar', block: 'BRAHMPUR', panchayat: 'BRAHMPUR' })
    // Caste category never leaves the reader.
    expect(JSON.stringify(list)).not.toMatch(/General|"SC"|category/i)
  }
  it('reads a web page saved as .xls', async () => check(await readListFile(new Blob([html([A, B, C])]))))
  it('reads the page pasted from the browser', () =>
    check(parseList(textCells(['District :\tBuxar', 'Block :\tBRAHMPUR', 'Panchayat:\tBRAHMPUR', ...[HEAD, A, B, C].map((r) => r.join('\t'))].join('\n')))))
  it('reads a real workbook, packed or not', async () => {
    const cell = (c: string, i: number, r: number) => (c ? `<c r="${String.fromCharCode(65 + i)}${r}" t="inlineStr"><is><t>${c}</t></is></c>` : '')
    const sheet = [['District :', 'Buxar'], ['Block :', 'BRAHMPUR'], ['Panchayat :', 'BRAHMPUR'], HEAD, A, B, C].map((r, i) => `<row r="${i + 1}">${r.map((c, k) => cell(c, k, i + 1)).join('')}</row>`).join('')
    check(await readListFile(new Blob([zip([{ name: 'xl/worksheets/sheet1.xml', data: enc.encode(`<sheetData>${sheet}</sheetData>`) }]) as BlobPart])))
  })
  it('leaves out application numbers Excel has rounded', () => {
    const list = parseList([HEAD, A, B.with(1, '1.7032E+15'), C.with(1, '1703202611986730')])
    expect([list.rows.length, list.damaged]).toEqual([1, 2])
  })
  it('says what is wrong with another file', async () => {
    const problem = async (blob: Blob) => readListFile(blob).then(() => null, (e: ListError) => e.problem)
    expect(await problem(new Blob(['Name,Phone\nRam,98']))).toBe('notList')
    expect(await problem(new Blob(['Sl No\tFarmer Name\tImplement\n1\tSample\tRotavator']))).toBe('noNumbers')
    expect(await problem(new Blob([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])]))).toBe('oldExcel')
  })
  it('reads dates day first', () => {
    expect([listDate('07/11/2026'), listDate('31/02/2026'), listDate('46333'), listDate(null)]).toEqual(['2026-11-07', null, '2026-11-07', null])
  })
})
