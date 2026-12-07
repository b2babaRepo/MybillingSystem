/** Why goods came back; the server keeps expired and damaged goods off the shelf. */
export const RETURN_REASONS = ['wrong_item', 'not_needed', 'doctor_changed', 'expired', 'damaged', 'other'] as const
export type ReturnReasonKind = (typeof RETURN_REASONS)[number]

/** Where a screen leaves the distributor for the Expiry returns screen to open with. */
export const RETURN_SUPPLIER_KEY = 'returns.supplier'
