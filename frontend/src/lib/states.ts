/** GST state codes (the first two digits of a GSTIN) and their names, as on a tax invoice's place of supply. */
export const GST_STATES: Record<string, string> = {
  '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand',
  '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim',
  '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya',
  '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
  '24': 'Gujarat', '26': 'Dadra and Nagar Haveli and Daman and Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa',
  '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh',
}

/** The state a GSTIN belongs to; null when it is not a whole GSTIN. */
export const stateOfGstin = (g?: string | null) => (g && g.length === 15 && GST_STATES[g.slice(0, 2)] ? g.slice(0, 2) : null)

/** Where a sale's goods go: the state picked on the bill, else the buyer's GSTIN state, else their own state, else the shop's. */
export const supplyState = (picked: string, buyer: { gstin?: string | null; state?: string | null } | null | undefined, shopState: string | null) =>
  picked || (stateOfGstin(buyer?.gstin) ?? (buyer?.state && GST_STATES[buyer.state] ? buyer.state : null) ?? shopState)

export const stateLabel = (code: string | null | undefined) => (code && GST_STATES[code] ? `${GST_STATES[code]} (${code})` : null)

/** A GSTIN carries its holder's PAN in letters 3 to 12 (27AAACS1234F1Z5 → AAACS1234F). */
export const panFromGstin = (gstin: string | null | undefined) =>
  gstin && /^\d{2}[A-Z]{5}\d{4}[A-Z]/.test(gstin) ? gstin.slice(2, 12) : null
