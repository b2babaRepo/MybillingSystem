import { lazy } from 'react'

const PricingPage = lazy(() => import('../screens/PricingPage').then((module) => ({ default: module.PricingPage })))
const PhoneUploadPage = lazy(() => import('../screens/PurchaseUploadsScreen').then((module) => ({ default: module.PhoneUploadPage })))
const OfferStopPage = lazy(() => import('../screens/OfferStopPage').then((module) => ({ default: module.OfferStopPage })))
const BillLinkPage = lazy(() => import('../screens/PrintScreen').then((module) => ({ default: module.BillLinkPage })))
const PayPage = lazy(() => import('../screens/PayPage').then((module) => ({ default: module.PayPage })))
const KhataLinkPage = lazy(() => import('../screens/khata/KhataViews').then((module) => ({ default: module.KhataLinkPage })))
const TeamViewPage = lazy(() => import('../screens/TeamViewPage').then((module) => ({ default: module.TeamViewPage })))
const PlanBillPage = lazy(() => import('../screens/PlanBillPage').then((module) => ({ default: module.PlanBillPage })))

/** Pages opened from a link, by anyone, with no account: kept out of the app's first download. App shows it for these addresses only. */
export function PublicPages({ path }: { path: string }) {
  if (path === '/pricing') return <PricingPage />
  // A supplier's bill photo from the shop's phone, through the QR on Uploaded bills.
  if (path.startsWith('/up/')) return <PhoneUploadPage path={path} />
  // The unsubscribe link in an offer email.
  if (path.startsWith('/stop/')) return <OfferStopPage path={path} />
  // A bill sent to a customer.
  if (path.startsWith('/b/')) return <BillLinkPage path={path} />
  // A customer's private khata link: read-only.
  if (path.startsWith('/k/')) return <KhataLinkPage path={path} />
  // A team's view link, for people without the app: the token is the key.
  if (path.startsWith('/tv/')) return <TeamViewPage path={path} />
  // A plan bill opened from WhatsApp: the token in the link is the key.
  if (path.startsWith('/bill/plan/')) return <PlanBillPage path={path} />
  // The pay page from a dues reminder: the shop's UPI ID and the amount. Early reminders linked #/p/{shop}/{amount}; an
  // item's own page is #/p/{id} (one part), so only the two-part form is the pay page.
  return <PayPage path={path} />
}
