/** Shared by the owner's access page and the notices bar (kept small so the bar doesn't load the page). */

/** What an admin route did, in the shop owner's words ("PUT /shops/{id:guid}/note" → "Wrote a support note"). */
export function what(action: string, outcome: string | null): string {
  if (action === 'OWNER support on') return 'supportOn'
  if (action === 'OWNER support off') return 'supportOff'
  if (/reveal$/.test(action) || action === 'SEARCH by phone') return 'revealed'
  if (outcome === 'viewed') return /support-view/.test(action) ? 'viewedData' : /billing/.test(action) ? 'viewedBilling' : 'viewed'
  if (/message$/.test(action)) return 'message'
  if (/note$/.test(action)) return 'note'
  if (/unblock$/.test(action)) return 'unblock'
  if (/block$/.test(action)) return 'block'
  if (/approve$/.test(action)) return 'approve'
  if (/people/.test(action)) return 'people'
  if (/farmer-areas$/.test(action)) return 'farmers'
  if (/trades$/.test(action)) return 'trades'
  if (/payments|plan|complimentary|hold|release|refund|claims/.test(action)) return 'money'
  return 'change'
}
