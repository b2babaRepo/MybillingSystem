// Kept out of the first load: only owners downloading a report need it.

/** Downloads an owner-only CSV with the signed-in token (a plain link would have none). */
export async function downloadCsv(path: string, fileName: string) {
  const { request } = await import('./api')
  const response = await request(path)
  if (!response.ok) throw new Error(`Download failed (${response.status})`)
  // A CSV from the server is handed over as an Excel workbook (numbers as numbers), so the shop and its CA open it straight in Excel.
  const type = response.headers.get('content-type') ?? ''
  if (type.includes('csv')) {
    const { parseCsv, csvValue, saveXlsx } = await import('./xlsx')
    const rows = parseCsv(await response.text()).map((r, i) => (i === 0 ? r : r.map(csvValue)))
    saveXlsx(fileName.replace(/\.csv$/, ''), [{ name: fileName.replace(/\.csv$/, '').slice(0, 31), rows }])
    return
  }
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
