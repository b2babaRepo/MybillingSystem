import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import { panFromGstin } from './states'
import type { BillPrint, BillView } from './types'

/** Who the shop is, as its papers say it: the parts it chose to leave off are already gone. */
export interface Company { address?: string | null; phone?: string | null; email?: string | null; gstin?: string | null; ids: string[]; drugLicence?: string | null }

function company(look: BillPrint | null | undefined, address: string | null | undefined, gstin: string | null | undefined, drugLicence?: string | null): Company {
  const shows = (part: 'address' | 'contact' | 'ids') => !look?.hide?.includes(part)
  const pan = look?.pan ?? panFromGstin(gstin)
  return {
    address: shows('address') ? address : null,
    phone: shows('contact') ? look?.phone : null,
    email: shows('contact') ? look?.email : null,
    gstin, drugLicence,
    ids: shows('ids') ? [pan && `PAN: ${pan}`, look?.bisNo && `BIS: ${look.bisNo}`, look?.fssaiNo && `FSSAI: ${look.fssaiNo}`].filter((x): x is string => !!x) : [],
  }
}

export const companyOf = (bill: BillView['bill']) => company(bill.print, bill.shopAddress, bill.gstin, bill.drugLicence)
export const companyOfLook = (look: BillPrint | undefined) => company(look, look?.address, look?.gstin)

/** The shop's logo and details for a paper that isn't a bill: an estimate, a statement. */
export function useCompany() {
  const look = useQuery({ queryKey: ['print-look'], queryFn: () => api<BillPrint>('/v1/shop/print'), staleTime: 300_000, retry: false }).data
  return { look, logo: look?.hide?.includes('logo') ? null : look?.logo, company: companyOfLook(look) }
}
