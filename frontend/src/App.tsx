import { shopTypes, useShopSettings } from './lib/reports'
import { ListDetail } from './components/ListDetail'
import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
const AdminNotices = lazy(() => import('./components/AdminNotices').then((m) => ({ default: m.AdminNotices })))
import { useTranslation } from 'react-i18next'
// The account menu loads just after the first screen: its circle shows meanwhile.
const AccountMenu = lazy(() => import('./components/AccountMenu').then((module) => ({ default: module.AccountMenu })))
// Update and install banners: shown a moment after the first screen.
const AppBanners = lazy(() => import('./components/AppBanners').then((module) => ({ default: module.AppBanners })))
import { BackIcon, BillIcon, CheckIcon, CloudOffIcon, HomeIcon, ItemsIcon, KhataIcon, PaymentIcon } from './components/Icons'
import { request } from './lib/api'
import { useOutbox, useSession } from './lib/data'
import { useNewOrders } from './lib/orderAlerts'
import type { Order } from './lib/planner'
import { requestPersistentStorage } from './lib/db'
import { flush } from './lib/outbox'
import { getSession, setSession } from './lib/session'
import { navigate, usePath } from './router'
import { SaleFaceSwitch } from './components/SaleFaceSwitch'
import { allowedFaces, salePath } from './lib/saleFace'
import { useSubscription } from './lib/billing'
// Only on bill screens, so it loads with them rather than with the app.
const BillTabs = lazy(() => import('./components/BillTabs').then((module) => ({ default: module.BillTabs })))
// Only bill screens show it (with the GST state list): fetched with them, not on first load.
const PartyHeader = lazy(() => import('./components/PartyHeader').then((module) => ({ default: module.PartyHeader })))
const BILL_TAB_PATHS = ['/counter', '/estimates', '/sale-orders', '/challans', '/purchase', '/suppliers', '/returns/customer', '/medical/returns']
import { confirmAsk } from './lib/ask'
import { useAccountLanguage } from './i18n'
// Signed-in people (most opens) never need the sign-in screen, so it loads on demand.
const AuthScreen = lazy(() => import('./screens/AuthScreen').then((module) => ({ default: module.AuthScreen })))
const ShopPicker = lazy(() => import('./screens/AuthScreen').then((module) => ({ default: module.ShopPicker })))
const billScreen = () => import('./screens/BillScreen')
const BillScreen = lazy(() => billScreen().then((module) => ({ default: module.BillScreen })))
const CustomerScreen = lazy(() => import('./screens/CustomerScreen').then((module) => ({ default: module.CustomerScreen })))
const DisputesScreen = lazy(() => import('./screens/DisputesScreen').then((module) => ({ default: module.DisputesScreen })))
const CommonListScreen = lazy(() => import('./screens/CommonListScreen').then((module) => ({ default: module.CommonListScreen })))
const BackupScreen = lazy(() => import('./screens/BackupScreen').then((module) => ({ default: module.BackupScreen })))
const CustomerImportScreen = lazy(() => import('./screens/CustomerImportScreen').then((module) => ({ default: module.CustomerImportScreen })))
const ReceiptsScreen = lazy(() => import('./screens/ReceiptsScreen').then((module) => ({ default: module.ReceiptsScreen })))
const OfferStopPage = lazy(() => import('./screens/OfferStopPage').then((module) => ({ default: module.OfferStopPage })))
const OfferMessagesScreen = lazy(() => import('./screens/OfferMessagesScreen').then((module) => ({ default: module.OfferMessagesScreen })))
const RemindersScreen = lazy(() => import('./screens/RemindersScreen').then((module) => ({ default: module.RemindersScreen })))
const CustomersScreen = lazy(() => import('./screens/CustomersScreen').then((module) => ({ default: module.CustomersScreen })))
const HomeScreen = lazy(() => import('./screens/HomeScreen').then((module) => ({ default: module.HomeScreen })))
const ItemsScreen = lazy(() => import('./screens/ItemsScreen').then((module) => ({ default: module.ItemsScreen })))
const SyncScreen = lazy(() => import('./screens/SyncScreen').then((module) => ({ default: module.SyncScreen })))

// Billing, khata and items load with the app; screens used now and then load on first visit (and are then
// cached by the service worker, so they open offline too). Keeps the start fast on low-end phones.
const InboxScreen = lazy(() => import('./screens/InboxScreen').then((module) => ({ default: module.InboxScreen })))
const CashLedgerScreen = lazy(() => import('./screens/CashLedgerScreen').then((module) => ({ default: module.CashLedgerScreen })))
const BankBookScreen = lazy(() => import('./screens/BankBookScreen').then((module) => ({ default: module.BankBookScreen })))
const CashBookScreen = lazy(() => import('./screens/CashBookScreen').then((module) => ({ default: module.CashBookScreen })))
const ImportScreen = lazy(() => import('./screens/ImportScreen').then((module) => ({ default: module.ImportScreen })))
const PrintScreen = lazy(() => import('./screens/PrintScreen').then((module) => ({ default: module.PrintScreen })))
const OrderScreen = lazy(() => import('./screens/OrderScreen').then((module) => ({ default: module.OrderScreen })))
const ProductScreen = lazy(() => import('./screens/ProductScreen').then((module) => ({ default: module.ProductScreen })))
const GoodsToComeScreen = lazy(() => import('./screens/GoodsToComeScreen').then((module) => ({ default: module.GoodsToComeScreen })))
const DiscountsScreen = lazy(() => import('./screens/DiscountsScreen').then((module) => ({ default: module.DiscountsScreen })))
const LotsScreen = lazy(() => import('./screens/LotsScreen').then((module) => ({ default: module.LotsScreen })))
const FestivalsScreen = lazy(() => import('./screens/FestivalsScreen').then((module) => ({ default: module.FestivalsScreen })))
const BardanaScreen = lazy(() => import('./screens/BardanaScreen').then((module) => ({ default: module.BardanaScreen })))
const GodownsScreen = lazy(() => import('./screens/GodownsScreen').then((module) => ({ default: module.GodownsScreen })))
const HoldsScreen = lazy(() => import('./screens/HoldsScreen').then((module) => ({ default: module.HoldsScreen })))
const ReceivedBySupplierScreen = lazy(() => import('./screens/ReceivedBySupplierScreen').then((module) => ({ default: module.ReceivedBySupplierScreen })))
const CategoriesScreen = lazy(() => import('./screens/CategoriesScreen').then((module) => ({ default: module.CategoriesScreen })))
const GoodsInScreen = lazy(() => import('./screens/GoodsInScreen').then((module) => ({ default: module.GoodsInScreen })))
const OrdersPlacedScreen = lazy(() => import('./screens/OrdersPlacedScreen').then((module) => ({ default: module.OrdersPlacedScreen })))
const StockHealthScreen = lazy(() => import('./screens/StockHealthScreen').then((module) => ({ default: module.StockHealthScreen })))
const MakeScreen = lazy(() => import('./screens/MakeScreen').then((module) => ({ default: module.MakeScreen })))
const CriticalLevelsScreen = lazy(() => import('./screens/CriticalLevelsScreen').then((module) => ({ default: module.CriticalLevelsScreen })))
const RegistersScreen = lazy(() => import('./screens/RegistersScreen').then((module) => ({ default: module.RegistersScreen })))
const ChargesLedgerScreen = lazy(() => import('./screens/ChargesLedgerScreen').then((module) => ({ default: module.ChargesLedgerScreen })))
const StockStatementScreen = lazy(() => import('./screens/StockStatementScreen').then((module) => ({ default: module.StockStatementScreen })))
const SalesByScreen = lazy(() => import('./screens/SalesByScreen').then((module) => ({ default: module.SalesByScreen })))
const StocktakeScreen = lazy(() => import('./screens/StocktakeScreen').then((module) => ({ default: module.StocktakeScreen })))
const DuesScreen = lazy(() => import('./screens/DuesScreen').then((module) => ({ default: module.DuesScreen })))
const StaffSalesScreen = lazy(() => import('./screens/StaffSalesScreen').then((module) => ({ default: module.StaffSalesScreen })))
const CustomerReturnScreen = lazy(() => import('./screens/CustomerReturnScreen').then((module) => ({ default: module.CustomerReturnScreen })))
const XRegisterScreen = lazy(() => import('./screens/XRegisterScreen').then((module) => ({ default: module.XRegisterScreen })))
const CounterScreen = lazy(() => import('./screens/CounterScreen').then((module) => ({ default: module.CounterScreen })))
const JewelleryScreen = lazy(() => import('./screens/JewelleryScreen').then((module) => ({ default: module.JewelleryScreen })))
const JewelleryTagsScreen = lazy(() => import('./screens/JewelleryTagsScreen').then((module) => ({ default: module.JewelleryTagsScreen })))
const TagsScreen = lazy(() => import('./screens/TagsScreen').then((module) => ({ default: module.TagsScreen })))
const SizeReportScreen = lazy(() => import('./screens/SizeReportScreen').then((module) => ({ default: module.SizeReportScreen })))
const SideGroups = lazy(() => import('./components/SideGroups').then((module) => ({ default: module.SideGroups })))
const ChequesScreen = lazy(() => import('./screens/ChequesScreen').then((module) => ({ default: module.ChequesScreen })))
const CustomerDisplay = lazy(() => import('./screens/CustomerDisplay').then((module) => ({ default: module.CustomerDisplay })))
const VouchersScreen = lazy(() => import('./screens/VouchersScreen').then((module) => ({ default: module.VouchersScreen })))
const MallFeedsScreen = lazy(() => import('./screens/MallFeedsScreen').then((module) => ({ default: module.MallFeedsScreen })))
const TillsScreen = lazy(() => import('./screens/TillsScreen').then((module) => ({ default: module.TillsScreen })))
const ShiftsScreen = lazy(() => import('./screens/ShiftsScreen').then((module) => ({ default: module.ShiftsScreen })))
const DayReportScreen = lazy(() => import('./screens/DayReportScreen').then((module) => ({ default: module.DayReportScreen })))
const SalesWeekScreen = lazy(() => import('./screens/SalesInsightsScreens').then((module) => ({ default: module.SalesWeekScreen })))
const CustomerPatternsScreen = lazy(() => import('./screens/SalesInsightsScreens').then((module) => ({ default: module.CustomerPatternsScreen })))
const SupplierQuotesScreen = lazy(() => import('./screens/SupplierQuotesScreen').then((module) => ({ default: module.SupplierQuotesScreen })))
const PendingReportScreen = lazy(() => import('./screens/PendingReportScreen').then((module) => ({ default: module.PendingReportScreen })))
const ItemMarginScreen = lazy(() => import('./screens/ItemMarginScreen').then((module) => ({ default: module.ItemMarginScreen })))
const ReportsScreen = lazy(() => import('./screens/ReportsScreen').then((module) => ({ default: module.ReportsScreen })))
const OwnerSecurityScreen = lazy(() => import('./screens/OwnerSecurityScreen').then((module) => ({ default: module.OwnerSecurityScreen })))
const MyRequestsScreen = lazy(() => import('./screens/MyRequestsScreen').then((module) => ({ default: module.MyRequestsScreen })))
const AdminAccessScreen = lazy(() => import('./screens/AdminAccessScreen').then((module) => ({ default: module.AdminAccessScreen })))
const StaffScreen = lazy(() => import('./screens/StaffScreen').then((module) => ({ default: module.StaffScreen })))
const ExpensesScreen = lazy(() => import('./screens/ExpensesScreen').then((module) => ({ default: module.ExpensesScreen })))
const RatesScreen = lazy(() => import('./screens/RatesScreen').then((module) => ({ default: module.RatesScreen })))
const PaintersScreen = lazy(() => import('./screens/PaintersScreen').then((module) => ({ default: module.PaintersScreen })))
const GstExportScreen = lazy(() => import('./screens/GstExportScreen').then((module) => ({ default: module.GstExportScreen })))
const PickItemsScreen = lazy(() => import('./screens/PickItemsScreen').then((module) => ({ default: module.PickItemsScreen })))
const ProfitLossScreen = lazy(() => import('./screens/ProfitLossScreen').then((module) => ({ default: module.ProfitLossScreen })))
const WhatsAppInboxScreen = lazy(() => import('./screens/WhatsAppInboxScreen').then((module) => ({ default: module.WhatsAppInboxScreen })))
const LoansScreen = lazy(() => import('./screens/LoansScreen').then((module) => ({ default: module.LoansScreen })))
const DataCheckScreen = lazy(() => import('./screens/DataCheckScreen').then((module) => ({ default: module.DataCheckScreen })))
const TrialBalanceScreen = lazy(() => import('./screens/YearReportsScreen').then((module) => ({ default: module.TrialBalanceScreen })))
const GstAnnualScreen = lazy(() => import('./screens/YearReportsScreen').then((module) => ({ default: module.GstAnnualScreen })))
const TdsReceivedScreen = lazy(() => import('./screens/YearReportsScreen').then((module) => ({ default: module.TdsReceivedScreen })))
const ReportsCenterScreen = lazy(() => import('./screens/ReportsCenterScreen').then((module) => ({ default: module.ReportsCenterScreen })))
const BalanceSheetScreen = lazy(() => import('./screens/BalanceSheetScreen').then((module) => ({ default: module.BalanceSheetScreen })))
const ClientCardsScreen = lazy(() => import('./screens/ClientCardsScreen').then((module) => ({ default: module.ClientCardsScreen })))
const BridalScreen = lazy(() => import('./screens/BridalScreen').then((module) => ({ default: module.BridalScreen })))
const PackagesScreen = lazy(() => import('./screens/PackagesScreen').then((module) => ({ default: module.PackagesScreen })))
const StylistEarningsScreen = lazy(() => import('./screens/SalonSetupScreen').then((module) => ({ default: module.StylistEarningsScreen })))
const AppointmentsScreen = lazy(() => import('./screens/AppointmentsScreen').then((module) => ({ default: module.AppointmentsScreen })))
const ServiceDeskScreen = lazy(() => import('./screens/ServiceDeskScreen').then((module) => ({ default: module.ServiceDeskScreen })))
const SubsidiesScreen = lazy(() => import('./screens/SubsidiesScreen').then((module) => ({ default: module.SubsidiesScreen })))
const LeadsScreen = lazy(() => import('./screens/LeadsScreen').then((module) => ({ default: module.LeadsScreen })))
const AmcScreen = lazy(() => import('./screens/AmcScreen').then((module) => ({ default: module.AmcScreen })))
const TripsScreen = lazy(() => import('./screens/TripsScreen').then((module) => ({ default: module.TripsScreen })))
const CompanyClaimsScreen = lazy(() => import('./screens/CompanyClaimsScreen').then((module) => ({ default: module.CompanyClaimsScreen })))
const ClaimsScreen = lazy(() => import('./screens/ClaimsScreen').then((module) => ({ default: module.ClaimsScreen })))
const SerialsScreen = lazy(() => import('./screens/SerialsScreen').then((module) => ({ default: module.SerialsScreen })))
const DairyScreen = lazy(() => import('./screens/DairyScreen').then((module) => ({ default: module.DairyScreen })))
const RefillsScreen = lazy(() => import('./screens/PharmacyAssistScreens').then((module) => ({ default: module.RefillsScreen })))
const ReorderScreen = lazy(() => import('./screens/PharmacyAssistScreens').then((module) => ({ default: module.ReorderScreen })))
const PharmacyMonthScreen = lazy(() => import('./screens/PharmacyMonthScreen').then((module) => ({ default: module.PharmacyMonthScreen })))
const ReturnsScreen = lazy(() => import('./screens/ReturnsScreen').then((module) => ({ default: module.ReturnsScreen })))
const H1RegisterScreen = lazy(() => import('./screens/H1RegisterScreen').then((module) => ({ default: module.H1RegisterScreen })))
const MedicineStockScreen = lazy(() => import('./screens/MedicineStockScreen').then((module) => ({ default: module.MedicineStockScreen })))
const MedicalSetupScreen = lazy(() => import('./screens/MedicalScreen').then((module) => ({ default: module.MedicalSetupScreen })))
const SalonSetupScreen = lazy(() => import('./screens/SalonSetupScreen').then((module) => ({ default: module.SalonSetupScreen })))
const RoomsScreen = lazy(() => import('./screens/RoomsScreen').then((module) => ({ default: module.RoomsScreen })))
const RunningTablesScreen = lazy(() => import('./screens/RunningTablesScreen').then((module) => ({ default: module.RunningTablesScreen })))
const TableBookingsScreen = lazy(() => import('./screens/TableBookingsScreen').then((module) => ({ default: module.TableBookingsScreen })))
const BookingsScreen = lazy(() => import('./screens/BookingsScreen').then((module) => ({ default: module.BookingsScreen })))
const JobsScreen = lazy(() => import('./screens/JobsScreen').then((module) => ({ default: module.JobsScreen })))
const SaleOrdersScreen = lazy(() => import('./screens/SaleOrdersScreen').then((module) => ({ default: module.SaleOrdersScreen })))
const ExchangeSlipsScreen = lazy(() => import('./screens/ExchangeSlipsScreen').then((module) => ({ default: module.ExchangeSlipsScreen })))
const PricingPage = lazy(() => import('./screens/PricingPage').then((module) => ({ default: module.PricingPage })))
const FindBillScreen = lazy(() => import('./screens/FindBillScreen').then((module) => ({ default: module.FindBillScreen })))
const EstimatesScreen = lazy(() => import('./screens/EstimatesScreen').then((module) => ({ default: module.EstimatesScreen })))
const EstimatePrint = lazy(() => import('./screens/EstimatesScreen').then((module) => ({ default: module.EstimatePrint })))
const OffersScreen = lazy(() => import('./screens/OffersScreen').then((module) => ({ default: module.OffersScreen })))
const PurchaseUploadsScreen = lazy(() => import('./screens/PurchaseUploadsScreen').then((module) => ({ default: module.PurchaseUploadsScreen })))
const PhoneUploadPage = lazy(() => import('./screens/PurchaseUploadsScreen').then((module) => ({ default: module.PhoneUploadPage })))
const PostersScreen = lazy(() => import('./screens/PostersScreen').then((module) => ({ default: module.PostersScreen })))
const PurchaseCounterScreen = lazy(() => import('./screens/PurchaseCounterScreen').then((module) => ({ default: module.PurchaseCounterScreen })))
const SuppliersScreen = lazy(() => import('./screens/SuppliersScreen').then((module) => ({ default: module.SuppliersScreen })))
const ProfileScreen = lazy(() => import('./screens/ProfileScreen').then((module) => ({ default: module.ProfileScreen })))
const MyPlanScreen = lazy(() => import('./screens/MyPlanScreen').then((module) => ({ default: module.MyPlanScreen })))
const SettingsScreen = lazy(() => import('./screens/SettingsScreen').then((module) => ({ default: module.SettingsScreen })))
const MyStoreScreen = lazy(() => import('./screens/MyStoreScreen').then((module) => ({ default: module.MyStoreScreen })))
const StoreApp = lazy(() => import('./screens/store/StoreApp').then((module) => ({ default: module.StoreApp })))
const KhataLinkPage = lazy(() => import('./screens/khata/KhataViews').then((module) => ({ default: module.KhataLinkPage })))
const AgentScreen = lazy(() => import('./screens/AgentScreen').then((module) => ({ default: module.AgentScreen })))
const PlanBillPage = lazy(() => import('./screens/PlanBillPage').then((module) => ({ default: module.PlanBillPage })))
const KharchaPrint = lazy(() => import('./screens/KharchaMonth').then((module) => ({ default: module.KharchaPrint })))
const TeamScreen = lazy(() => import('./screens/TeamScreen').then((module) => ({ default: module.TeamScreen })))
const TeamViewPage = lazy(() => import('./screens/TeamViewPage').then((module) => ({ default: module.TeamViewPage })))
const PlatformScreen = lazy(() => import('./screens/PlatformScreen').then((module) => ({ default: module.PlatformScreen })))
const BillLinkPage = lazy(() => import('./screens/PrintScreen').then((module) => ({ default: module.BillLinkPage })))
const PayPage = lazy(() => import('./screens/PayPage').then((module) => ({ default: module.PayPage })))
const PlannerApp = lazy(() => import('./screens/planner/PlannerApp').then((module) => ({ default: module.PlannerApp })))

export default function App() {
  const session = useSession()
  // Signed in: the app opens in the language saved on the account.
  useAccountLanguage(session?.user.preferredLanguage, session?.user.id)
  const path = usePath()
  // A shopkeeper can also plan their own home's lists; everyone without a shop only sees the planner.
  const [household, setHousehold] = useState(false)
  // The public online store: open to anyone. A signed-in customer (no shop of their own) sees it inside their app, with its tabs.
  if (path.startsWith('/s/') && !(session && session.memberships.length === 0)) {
    return (
      <Suspense fallback={<Loading />}>
        <StoreApp path={path} />
      </Suspense>
    )
  }
  // The public price page: open to anyone.
  if (path === '/pricing') {
    return (
      <Suspense fallback={<Loading />}>
        <PricingPage />
      </Suspense>
    )
  }
  // A supplier's bill photo from the shop's phone, through the QR on Uploaded bills: no sign-in.
  // A phone photo upload, or the unsubscribe link in an offer email: no sign-in.
  if (path.startsWith('/up/') || path.startsWith('/stop/')) {
    return (
      <Suspense fallback={<Loading />}>
        {path[1] === 'u' ? <PhoneUploadPage path={path} /> : <OfferStopPage path={path} />}
      </Suspense>
    )
  }
  // A bill sent to a customer: open to anyone holding the link.
  if (path.startsWith('/b/')) {
    return (
      <Suspense fallback={<Loading />}>
        <BillLinkPage path={path} />
      </Suspense>
    )
  }
  // The pay page from a dues reminder: the shop's UPI ID and the amount, no account needed. Early reminders linked
  // #/p/{shop}/{amount}; an item's own page is #/p/{id} (one part), so only the two-part form is the pay page.
  if (path.startsWith('/pay/') || /^\/p\/[^/]+\/[^/]+$/.test(path)) {
    return (
      <Suspense fallback={<Loading />}>
        <PayPage path={path} />
      </Suspense>
    )
  }
  // A customer's private khata link: read-only, no account needed.
  if (path.startsWith('/k/')) {
    return (
      <Suspense fallback={<Loading />}>
        <KhataLinkPage path={path} />
      </Suspense>
    )
  }
  // A team's view link, for people without the app: the token is the key.
  if (path.startsWith('/tv/')) {
    return (
      <Suspense fallback={<Loading />}>
        <TeamViewPage path={path} />
      </Suspense>
    )
  }
  // A plan bill opened from WhatsApp: the token in the link is the key, no account needed.
  if (path.startsWith('/bill/plan/')) {
    return (
      <Suspense fallback={<Loading />}>
        <PlanBillPage path={path} />
      </Suspense>
    )
  }
  if (!session) return <Suspense fallback={<Loading />}><AuthScreen /></Suspense>
  // The customer-facing screen: full screen, no menus, fed by this computer's till.
  if (path === '/display' && session.shopId) {
    return (
      <Suspense fallback={<Loading />}>
        <CustomerDisplay shopId={session.shopId} />
      </Suspense>
    )
  }
  // Team kharcha: any account (shop or household), any plan.
  if (path === '/team' || path.startsWith('/team/')) {
    return (
      <Suspense fallback={<Loading />}>
        <TeamScreen path={path} userName={session.user.fullName} />
      </Suspense>
    )
  }
  // Applying to be a field agent, and the agent's code once approved: any account.
  if (path === '/agent') {
    return (
      <Suspense fallback={<Loading />}>
        <AgentScreen userName={session.user.fullName} />
      </Suspense>
    )
  }
  // A platform admin with no shop of their own opens straight into platform control (not the household shopping app).
  if (session.user.isPlatformAdmin && (path === '/platform' || session.memberships.length === 0)) {
    return (
      <Suspense fallback={<Loading />}>
        <PlatformScreen />
      </Suspense>
    )
  }
  const switchTo = (toHousehold: boolean) => {
    navigate('/')
    setHousehold(toHousehold)
  }
  const hasShops = session.memberships.length > 0
  if (!hasShops || household) {
    return (
      <Suspense fallback={<Loading />}>
        <PlannerApp userId={session.user.id} userName={session.user.fullName} onSwitchToShop={hasShops ? () => switchTo(false) : undefined} />
      </Suspense>
    )
  }
  if (!session.shopId) return <Suspense fallback={<Loading />}><ShopPicker session={session} onHousehold={() => switchTo(true)} /></Suspense>
  const shop = session.memberships.find((m) => m.shopId === session.shopId)
  return (
    <Shop shopId={session.shopId} shopName={shop?.shopName ?? ''} shopSlug={shop?.shopSlug ?? ''} userName={session.user.fullName}
      isOwner={session.role === 'owner' || session.role === 'accountant'} readOnly={session.role === 'accountant'} onHousehold={() => switchTo(true)} />
  )
}

/** `readOnly`: the shop's accountant (CA). They see the owner's screens; the server refuses any change they send. */
function Shop({ shopId, shopName, shopSlug, userName, isOwner, readOnly = false, onHousehold }: { shopId: string; shopName: string; shopSlug: string; userName: string; isOwner: boolean; readOnly?: boolean; onHousehold: () => void }) {
  const { t } = useTranslation()
  const path = usePath()
  const { pending, failed, state } = useOutbox(shopId)
  const notifyText = useCallback((order: Order) => t('myStore.newOrder', { name: order.customerName }), [t])
  const newOrders = useNewOrders(shopId, notifyText)
  const [persistent, setPersistent] = useState(true)
  // Large screens: the side menu stays out of the way until asked for, and the page keeps its full width.
  // Laptop side menu: open (icons and names) or narrow (icons only), toggled by the panel button and remembered.
  const [menuOpen, setMenuOpenState] = useState(() => { try { return localStorage.getItem('gk-menu') !== 'narrow' } catch { return true } })
  const setMenuOpen = (open: boolean) => { setMenuOpenState(open); try { localStorage.setItem('gk-menu', open ? 'open' : 'narrow') } catch { /* not remembered */ } }

  useEffect(() => {
    void requestPersistentStorage().then(setPersistent)
    // Sync now, whenever the connection comes back, and every 30 seconds as a fallback.
    const sync = () => void flush(shopId)
    sync()
    window.addEventListener('online', sync)
    const timer = setInterval(sync, 30_000)
    return () => {
      window.removeEventListener('online', sync)
      clearInterval(timer)
    }
  }, [shopId])

  useEffect(() => {
    // Closing the tab with unsynced entries gets a warning.
    const warn = (e: BeforeUnloadEvent) => {
      if (pending > 0) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending])

  async function signOut() {
    if (pending + failed > 0 && !(await confirmAsk(t('unsyncedSignOut', { count: pending + failed })))) return
    void request('/v1/auth/sign-out', 'POST', { refreshToken: getSession()?.refreshToken }).catch(() => {})
    setSession(null)
  }

  const customerMatch = path.match(/^\/c\/([0-9a-f-]+)(?:\?e=([0-9a-f-]+))?$/)
  const orderMatch = path.match(/^\/o\/([0-9a-f-]+)$/)
  const productMatch = path.match(/^\/p\/([0-9a-f-]+)$/)
  const tagsMatch = path.match(/^\/tags\/([0-9a-f,-]+)$/)
  const jwlTagsMatch = path.match(/^\/jewellery\/tags(?:\/([0-9a-f,-]+))?$/)
  const printMatch = path.match(/^\/print\/(statement|bill|supplier|slip)\/([0-9a-f-]+)(?:\/(\d{4}-\d{2}))?$/)
  const isItemsPage = !!productMatch || path === '/items/pick' || path === '/stocktake' || path === '/stock-statement' || path === '/stock-health' || path === '/categories' || path === '/import' || path === '/items/common'
  const tabs: { path: string; label: string; icon: ReactNode; badge?: number }[] = [
    { path: '/', label: t('home'), icon: <HomeIcon size={22} /> },
    { path: '/khata', label: t('khata'), icon: <KhataIcon size={22} /> },
    { path: '/bill', label: t('bill'), icon: <BillIcon size={22} /> },
    { path: '/inbox', label: t('orders'), icon: <PaymentIcon size={22} />, badge: newOrders },
    { path: '/items', label: t('items'), icon: <ItemsIcon size={22} /> },
  ]
  const isTab = tabs.some((tab) => tab.path === path)
  // Desktop only: the pages a phone reaches from Home, grouped by the job (sell, people, buy, money, stock, reports).
  // Each group folds, and its + starts the group's most common job.
  // The shop's trades decide the trade-only pages: batches and the H1 register for a medical shop, empty bags for grocery.
  const trades = shopTypes(useShopSettings(shopId).data)
  // The sale screens this shop's plan opens (platform admin): both with a switch, or just one.
  const planFeatures = useSubscription(shopId).data?.features
  const faces = allowedFaces(planFeatures)
  const bothFaces = faces.length === 2 && trades.some((x) => x !== 'jewellery')
  useEffect(() => {
    if (!planFeatures) return
    if (path === '/bill' && !faces.includes('menu')) navigate('/counter')
    else if (path === '/counter' && !faces.includes('counter')) navigate('/bill')
  }, [path, planFeatures]) // eslint-disable-line react-hooks/exhaustive-deps
  const medical = trades.includes('medical')
  const sideGroups: { key: string; title: string; add?: { path: string; label: string }; links: { path: string; label: string }[] }[] = [
    { key: 'sell', title: t('menu.sell'), add: { path: salePath(trades, planFeatures), label: t('menu.addBill') }, links: [
      ...(trades.includes('jewellery') ? [{ path: '/jewellery', label: t('jwl.title') }] : []),
      // Every trade but jewellery (its own counter weighs and rates each piece): keyboard billing.
      ...(trades.some((x) => x !== 'jewellery') ? [{ path: '/counter', label: t('billCounter.title') }, { path: '/returns/customer', label: t('custReturn.title') }] : []),
      { path: '/find-bill', label: t('billList.title') },
      { path: '/exchange-slips', label: t('slip.register') },
      { path: '/vouchers', label: t('gift.link') },
      { path: '/estimates', label: t('estimate.link') },
      { path: '/sale-orders', label: t('saleOrder.link') },
      { path: '/holds', label: t('holds.link') },
      { path: '/shifts', label: t('shift.link') },
      ...(isOwner ? [{ path: '/tills', label: t('tills.link') }, { path: '/mall-feeds', label: t('mall.link') }] : []),
      { path: '/reports/day', label: t('menu.dayBook') },
      ...(isOwner ? [{ path: '/offers', label: t('offers.link') }] : []),
      ...(isOwner ? [{ path: '/posters', label: t('posters.link') }] : []),
    ] },
    { key: 'people', title: t('menu.people'), add: { path: '/khata', label: t('menu.addCustomer') }, links: [
      { path: '/dues', label: t('side.dues') },
      { path: '/receipts', label: t('side.receipts') },
      { path: '/reminders', label: t('menu.reminders') },
      ...(isOwner ? [{ path: '/offer-messages', label: t('offerMsg.menu') }] : []),
      { path: '/wa-inbox', label: t('waInbox.link') },
      { path: '/disputes', label: t('menu.disputes') },
    ] },
    ...(isOwner ? [{ key: 'buy', title: t('menu.buy'), add: { path: '/purchase', label: t('menu.addPurchase') }, links: [
      { path: '/suppliers', label: t('side.suppliers') },
      { path: '/supplier-quotes', label: t('supplierQuote.title') },
      { path: '/purchase-uploads', label: t('upload.link') },
      { path: '/reorder', label: t('reorder.link') },
      { path: '/orders-placed', label: t('po.link') },
      { path: '/goods-to-come', label: t('gtc.link') },
      { path: '/goods-in', label: t('gi.link') },
      { path: '/godowns', label: t('godown.title') },
      ...(trades.includes('kirana') ? [{ path: '/bardana', label: t('bardana.title') }] : []),
      { path: '/festivals', label: t('fest.title') },
      ...(isOwner ? [{ path: '/lots', label: t('landed.compareTitle') }] : []),
      { path: '/received-by-supplier', label: t('rs.link') },
    ] }] : []),
    { key: 'money', title: t('menu.money'), add: { path: '/expenses', label: t('menu.addExpense') }, links: [
      { path: '/cashbook', label: t('side.cashbook') },
      ...(isOwner ? [{ path: '/cashledger', label: t('cashLedger.title') }] : []),
      ...(isOwner ? [{ path: '/bankbook', label: t('bankBook.title') }] : []),
      ...(isOwner ? [{ path: '/loans', label: t('loans.link') }] : []),
      { path: '/cheques', label: t('cheques.link') },
      { path: '/expenses', label: t('side.expenses') },
      ...(isOwner ? [{ path: '/charges-ledger', label: t('chargesLedger.title') }, { path: '/registers', label: t('reg.title') }] : []),
    ] },
    { key: 'stock', title: t('menu.stock'), add: { path: '/stocktake', label: t('menu.addCount') }, links: [
      { path: '/stocktake', label: t('side.stocktake') },
      { path: '/stock-statement', label: t('sl.statement') },
      { path: '/stock-health', label: t('sh.title') },
      { path: '/critical-levels', label: t('levels.report') },
      ...(isOwner ? [{ path: '/make', label: t('make.title') }] : []),
      ...(medical ? [{ path: '/medical/stock', label: t('batches.link') }, { path: '/medical/h1', label: t('rx.register') }, { path: '/medical/x', label: t('xRegister.title') }, { path: '/medical/ndps', label: t('ndps.title') }, { path: '/medical/refills', label: t('refills.link') }] : []),
      ...(medical && isOwner ? [{ path: '/medical/returns', label: t('returns.link') }, { path: '/medical/month', label: t('pmonth.link') }] : []),
      ...(isOwner ? [{ path: '/categories', label: t('cat.title') }, { path: '/rates', label: t('bulk.menu') }] : []),
    ] },
    { key: 'reports', title: t('menu.reports'), links: [
      { path: '/reports/all', label: t('rc.link') },
      { path: '/reports', label: t('side.reports') },
      { path: '/sales-by', label: t('sl.salesByShort') },
      ...(isOwner ? [{ path: '/pnl', label: t('side.pnl') }, { path: '/balance-sheet', label: t('rv.balance') }, { path: '/trial-balance', label: t('yearRep.tbLink') }, { path: '/gst', label: 'GST' }, { path: '/gst-annual', label: t('yearRep.gstLink') }, { path: '/tds-received', label: t('tdsIn.link') }, { path: '/verify-data', label: t('dataCheck.link') }, { path: '/discounts', label: t('disc.title') }] : []),
    ] },
    { key: 'more', title: t('menu.more'), links: [
      ...(isOwner ? [{ path: '/store', label: t('menu.store') }] : []),
      { path: '/sync', label: t('menu.sync') },
      ...(isOwner ? [{ path: '/backup', label: t('backup.title') }] : []),
      ...(isOwner ? [{ path: '/settings', label: t('side.settings') }] : []),
    ] },
  ]
  const sideLink = sideGroups.flatMap((g) => g.links).filter((l) => path === l.path || path.startsWith(l.path + '/')).sort((a, b) => b.path.length - a.path.length)[0]
  const pageTitle = tabs.find((tab) => tab.path === path)?.label ?? sideLink?.label
  const unsynced = pending + failed

  const estimatePrint = path.match(/^\/print\/estimate\/([0-9a-f-]+)$/)
  if (estimatePrint) {
    return (
      <Suspense fallback={<Loading />}>
        <EstimatePrint shopId={shopId} shopName={shopName} id={estimatePrint[1]} />
      </Suspense>
    )
  }
  const kharchaPrint = path.match(/^\/print\/kharcha\/(\d{4}-\d{2})$/)
  if (kharchaPrint) {
    return (
      <Suspense fallback={<Loading />}>
        <KharchaPrint shopId={shopId} shopName={shopName} month={kharchaPrint[1]} />
      </Suspense>
    )
  }
  if (printMatch) {
    return (
      <Suspense fallback={<Loading />}>
        <PrintScreen shopId={shopId} shopName={shopName} kind={printMatch[1] as 'statement' | 'bill' | 'supplier' | 'slip'} id={printMatch[2]} month={printMatch[3]} />
      </Suspense>
    )
  }

  return (
    <div className={`mx-auto min-h-dvh pb-20 lg:max-w-none lg:pb-6 ${path === '/bill' ? 'max-w-none' : 'max-w-xl'}`}>
      <header className="sticky top-0 z-10 flex items-center gap-2 bg-brand px-4 py-3 text-white lg:h-16 lg:py-0 print:hidden">
        <img src="/favicon.svg" alt="" className="hidden h-9 w-9 lg:block" />
        {!isTab && (
          <button onClick={() => navigate(customerMatch ? '/khata' : orderMatch ? '/inbox' : isItemsPage ? '/items' : path === '/settings/staff' || path === '/settings/admin-access' || path === '/settings/requests' || path === '/settings/security' ? '/settings' : '/')} className={`-ml-2 flex h-11 w-11 items-center justify-center ${sideLink || orderMatch ? 'lg:hidden' : ''}`} aria-label={t('a11y.back')}>
            <BackIcon />
          </button>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Which app this is, always in sight: a shopkeeper and a customer sign in at the same place. */}
          <span className="truncate text-sm opacity-85">{path === '/' ? `${t('greeting', { name: userName.split(' ')[0] })} · ` : ''}🏪 {t('mode.shop')}</span>
          <h1 className="truncate text-xl font-bold">{shopName}{pageTitle && <span className="hidden font-semibold opacity-85 lg:inline"> · {pageTitle}</span>}</h1>
        </div>
        <button
          onClick={() => navigate('/sync')}
          className={`flex h-11 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold ${
            failed > 0 ? 'bg-red-600 text-white' : unsynced > 0 || state === 'offline' ? 'bg-amber-400 text-amber-950' : 'bg-white/20 text-white'
          }`}
        >
          {state === 'offline' ? <CloudOffIcon size={16} /> : unsynced === 0 ? <CheckIcon size={16} /> : null}
          {/* Refused by the server (needs the shopkeeper) is told apart from just waiting for the internet. */}
          {failed > 0 ? `❗ ${t('outboxNotice.failedCount', { count: failed })}` : pending > 0 ? `🕐 ${t('waiting', { count: pending })}` : state === 'offline' ? t('pwa.offline') : t('synced')}
        </button>
        <Suspense fallback={<span className="h-11 w-11 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />}><AccountMenu
          name={userName}
          role={t(isOwner ? 'account.ownerAt' : 'account.helperAt', { shop: shopName })}
          unsynced={unsynced}
          onSignOut={signOut}
          actions={[
            ...(isOwner ? [{ label: t('settings.link'), onClick: () => navigate('/settings') }] : []),
            ...(isOwner ? [{ label: t('suppliers.title'), onClick: () => navigate('/suppliers') }] : []),
            { label: t('profile.title'), onClick: () => navigate('/profile') },
            { label: `🔑 ${t('forgot.change')}`, onClick: () => { navigate('/profile'); setTimeout(() => document.getElementById('password')?.scrollIntoView({ block: 'center' }), 400) } },
            ...(isOwner ? [{ label: t('plan2.myPlan'), onClick: () => navigate('/plan') }] : []),
            { label: t('teamLink'), onClick: () => navigate('/team') },
            { label: t('mode.toCustomer'), onClick: onHousehold },
            { label: t('account.syncStatus'), onClick: () => navigate('/sync') },
          ]}
        /></Suspense>
      </header>

      {/* Desktop width: billing and the item list use the room; the other pages stay a readable width. */}
      <main className={`${menuOpen ? 'lg:ml-60' : 'lg:ml-16'} lg:max-w-none`}>
        {isOwner && !readOnly && <Suspense fallback={null}><AdminNotices /></Suspense>}
        {readOnly && <p role="status" className="sticky top-14 z-20 mx-4 mt-3 rounded-xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-900 ring-1 ring-blue-200">🔒 {t('caAccess.banner', { shop: shopName })}</p>}
        {BILL_TAB_PATHS.includes(path) && trades.some((x) => x !== 'jewellery') && <Suspense fallback={null}><BillTabs path={path} isOwner={isOwner} medical={medical} challans={trades.some((x) => x !== 'kirana')} /><PartyHeader shopId={shopId} path={path} isOwner={isOwner} /></Suspense>}
        {/* Keyed by screen: a page change shows the loading state at once, never the previous screen lingering. */}
        <Suspense key={customerMatch ? '/khata' : orderMatch ? '/inbox' : path} fallback={<Loading />}>
        {customerMatch ? (
          <CustomerScreen shopId={shopId} shopName={shopName} customerId={customerMatch[1]} focusEntryId={customerMatch[2]} isOwner={isOwner} userName={userName} />
        ) : path === '/dues' ? (
          <DuesScreen shopId={shopId} shopName={shopName} />
        ) : path === '/reports' ? (
          <ReportsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/settings/security' && isOwner ? (
          <OwnerSecurityScreen />
        ) : path === '/settings/requests' && isOwner ? (
          <MyRequestsScreen />
        ) : path === '/settings/admin-access' && isOwner ? (
          <AdminAccessScreen />
        ) : path === '/settings/staff' ? (
          <StaffScreen />
        ) : path === '/settings' ? (
          <SettingsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/store' ? (
          <MyStoreScreen shopName={shopName} slug={shopSlug} />
        ) : path === '/cashbook' ? (
          <CashBookScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/cashledger' && isOwner ? (
          <CashLedgerScreen shopId={shopId} />
        ) : path === '/bankbook' && isOwner ? (
          <BankBookScreen shopId={shopId} />
        ) : path === '/expenses' ? (
          <ExpensesScreen shopId={shopId} shopName={shopName} isOwner={isOwner} />
        ) : path === '/expenses/month' ? (
          <ExpensesScreen shopId={shopId} shopName={shopName} isOwner={isOwner} month />
        ) : path === '/items/pick' ? (
          <PickItemsScreen shopId={shopId} />
        ) : path === '/gst' && isOwner ? (
          <GstExportScreen />
        ) : path === '/reports/staff' && isOwner ? (
          <StaffSalesScreen shopId={shopId} />
        ) : path === '/reports/sizes' && isOwner ? (
          <SizeReportScreen shopId={shopId} />
        ) : path === '/cheques' ? (
          <ChequesScreen isOwner={isOwner} />
        ) : path === '/vouchers' ? (
          <VouchersScreen shopId={shopId} shopName={shopName} isOwner={isOwner} />
        ) : path === '/mall-feeds' && isOwner ? (
          <MallFeedsScreen shopId={shopId} />
        ) : path === '/tills' && isOwner ? (
          <TillsScreen shopId={shopId} />
        ) : path === '/shifts' ? (
          <ShiftsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/reports/day' ? (
          <DayReportScreen shopName={shopName} isOwner={isOwner} />
        ) : path === '/reports/week' ? (
          <SalesWeekScreen shopId={shopId} shopName={shopName} isOwner={isOwner} />
        ) : path === '/reports/customers' && isOwner ? (
          <CustomerPatternsScreen shopId={shopId} shopName={shopName} />
        ) : path === '/discounts' && isOwner ? (
          <DiscountsScreen />
        ) : path === '/supplier-quotes' && isOwner ? (
          <SupplierQuotesScreen shopId={shopId} />
        ) : path === '/challans' && isOwner ? (
          <PendingReportScreen only="challan" />
        ) : path === '/reports/pending' && isOwner ? (
          <PendingReportScreen />
        ) : path === '/reports/items' && isOwner ? (
          <ItemMarginScreen shopId={shopId} />
        ) : path === '/pnl' && isOwner ? (
          <ProfitLossScreen />
        ) : path === '/wa-inbox' ? (
          <WhatsAppInboxScreen shopId={shopId} />
        ) : path === '/loans' && isOwner ? (
          <LoansScreen shopId={shopId} />
        ) : path === '/verify-data' && isOwner ? (
          <DataCheckScreen shopId={shopId} />
        ) : path === '/trial-balance' && isOwner ? (
          <TrialBalanceScreen shopId={shopId} />
        ) : path === '/gst-annual' && isOwner ? (
          <GstAnnualScreen shopId={shopId} />
        ) : path === '/tds-received' && isOwner ? (
          <TdsReceivedScreen shopId={shopId} />
        ) : path === '/reports/all' ? (
          <ReportsCenterScreen isOwner={isOwner} />
        ) : path === '/balance-sheet' && isOwner ? (
          <BalanceSheetScreen shopId={shopId} />
        ) : path === '/client-cards' ? (
          <ClientCardsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/bridal' ? (
          <BridalScreen shopId={shopId} shopName={shopName} isOwner={isOwner} />
        ) : path === '/packages' ? (
          <PackagesScreen shopId={shopId} shopName={shopName} isOwner={isOwner} />
        ) : path === '/stylists' && isOwner ? (
          <StylistEarningsScreen shopId={shopId} />
        ) : path === '/appointments' ? (
          <AppointmentsScreen shopId={shopId} shopName={shopName} />
        ) : path === '/serials' ? (
          <SerialsScreen shopId={shopId} />
        ) : path === '/company-claims' && isOwner ? (
          <CompanyClaimsScreen shopId={shopId} />
        ) : path === '/claims' && isOwner ? (
          <ClaimsScreen shopId={shopId} />
        ) : path === '/trips' ? (
          <TripsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/leads' ? (
          <LeadsScreen shopId={shopId} />
        ) : path === '/subsidies' ? (
          <SubsidiesScreen shopId={shopId} />
        ) : path === '/amc' ? (
          <AmcScreen shopId={shopId} />
        ) : path === '/service-desk' && isOwner ? (
          <ServiceDeskScreen shopId={shopId} />
        ) : path === '/dairy' ? (
          <DairyScreen shopId={shopId} shopName={shopName} isOwner={isOwner} />
        ) : path === '/medical/refills' ? (
          <RefillsScreen shopId={shopId} shopName={shopName} />
        ) : path === '/reorder' && isOwner ? (
          <ReorderScreen shopId={shopId} shopName={shopName} general />
        ) : path === '/medical/reorder' && isOwner ? (
          <ReorderScreen shopId={shopId} shopName={shopName} />
        ) : path === '/medical/month' && isOwner ? (
          <PharmacyMonthScreen shopId={shopId} />
        ) : path === '/medical/returns' && isOwner ? (
          <ReturnsScreen shopId={shopId} />
        ) : path === '/returns/customer' ? (
          <CustomerReturnScreen shopId={shopId} />
        ) : path === '/medical/ndps' ? (
          <XRegisterScreen shopId={shopId} shopName={shopName} ndps />
        ) : path === '/medical/x' ? (
          <XRegisterScreen shopId={shopId} shopName={shopName} />
        ) : path === '/medical/h1' ? (
          <H1RegisterScreen shopId={shopId} shopName={shopName} />
        ) : path === '/medical/stock' ? (
          <MedicineStockScreen shopId={shopId} />
        ) : path === '/medical/setup' ? (
          <MedicalSetupScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/salon/setup' ? (
          <SalonSetupScreen shopId={shopId} />
        ) : path === '/rooms' ? (
          <RoomsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/running-tables' ? (
          <RunningTablesScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/tables' ? (
          <TableBookingsScreen shopId={shopId} shopName={shopName} />
        ) : path === '/bookings' ? (
          <BookingsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/jobs' ? (
          <JobsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/exchange-slips' ? (
          <ExchangeSlipsScreen shopId={shopId} />
        ) : path === '/find-bill' ? (
          <FindBillScreen shopId={shopId} />
        ) : path === '/purchase-uploads' && isOwner ? (
          <PurchaseUploadsScreen shopId={shopId} />
        ) : path === '/estimates' ? (
          <EstimatesScreen shopId={shopId} />
        ) : path === '/sale-orders' ? (
          <SaleOrdersScreen />
        ) : path === '/posters' && isOwner ? (
          <PostersScreen shopId={shopId} shopName={shopName} />
        ) : path === '/offers' && isOwner ? (
          <OffersScreen shopId={shopId} />
        ) : path === '/purchase' && isOwner ? (
          <PurchaseCounterScreen shopId={shopId} />
        ) : path === '/suppliers' ? (
          <SuppliersScreen shopId={shopId} shopName={shopName} />
        ) : path === '/profile' ? (
          <ProfileScreen />
        ) : path === '/plan' || path === '/choose-plan' ? (
          <MyPlanScreen shopId={shopId} welcome={path === '/choose-plan'} />
        ) : path === '/rates' ? (
          <RatesScreen shopId={shopId} />
        ) : path === '/painters' ? (
          <PaintersScreen shopId={shopId} shopName={shopName} />
        ) : path === '/counter' ? (
          <>{bothFaces && <SaleFaceSwitch face="counter" />}<CounterScreen shopId={shopId} isOwner={isOwner} /></>
        ) : path === '/jewellery' ? (
          <JewelleryScreen shopId={shopId} shopName={shopName} isOwner={isOwner} />
        ) : jwlTagsMatch ? (
          <JewelleryTagsScreen shopId={shopId} shopName={shopName} ids={jwlTagsMatch[1] ? jwlTagsMatch[1].split(',') : []} />
        ) : tagsMatch && isOwner ? (
          <TagsScreen shopId={shopId} shopName={shopName} ids={tagsMatch[1].split(',')} />
        ) : productMatch ? (
          <ProductScreen shopId={shopId} productId={productMatch[1]} isOwner={isOwner} />
        ) : path === '/stocktake' ? (
          <StocktakeScreen shopId={shopId} />
        ) : path === '/make' && isOwner ? (
          <MakeScreen shopId={shopId} />
        ) : path === '/critical-levels' ? (
          <CriticalLevelsScreen shopId={shopId} />
        ) : path === '/registers' && isOwner ? (
          <RegistersScreen shopName={shopName} />
        ) : path === '/charges-ledger' && isOwner ? (
          <ChargesLedgerScreen />
        ) : path === '/stock-statement' ? (
          <StockStatementScreen shopId={shopId} />
        ) : path === '/goods-to-come' && isOwner ? (
          <GoodsToComeScreen shopId={shopId} shopName={shopName} />
        ) : path === '/lots' && isOwner ? (
          <LotsScreen shopId={shopId} />
        ) : path === '/festivals' ? (
          <FestivalsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/bardana' ? (
          <BardanaScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/godowns' ? (
          <GodownsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/holds' ? (
          <HoldsScreen shopId={shopId} />
        ) : path === '/received-by-supplier' && isOwner ? (
          <ReceivedBySupplierScreen shopId={shopId} />
        ) : path === '/categories' ? (
          <CategoriesScreen shopId={shopId} />
        ) : path === '/goods-in' ? (
          <GoodsInScreen shopId={shopId} shopName={shopName} isOwner={isOwner} />
        ) : path === '/orders-placed' ? (
          <OrdersPlacedScreen shopId={shopId} />
        ) : path === '/stock-health' ? (
          <StockHealthScreen shopId={shopId} />
        ) : path === '/sales-by' ? (
          <SalesByScreen shopId={shopId} />
        ) : path === '/items/common' ? (
          <CommonListScreen shopId={shopId} />
        ) : path === '/receipts' ? (
          <ReceiptsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/offer-messages' && isOwner ? (
          <OfferMessagesScreen shopId={shopId} shopName={shopName} />
        ) : path === '/reminders' ? (
          <RemindersScreen shopId={shopId} shopName={shopName} />
        ) : path === '/backup' && isOwner ? (
          <BackupScreen shopId={shopId} />
        ) : path === '/khata/import' ? (
          <CustomerImportScreen shopId={shopId} />
        ) : path === '/import' ? (
          <ImportScreen shopId={shopId} />
        ) : orderMatch ? (
          <ListDetail hasDetail list={<InboxScreen shopId={shopId} selectedId={orderMatch[1]} />} detail={<OrderScreen shopId={shopId} orderId={orderMatch[1]} />} />
        ) : path === '/inbox' ? (
          <ListDetail hasDetail={false} list={<InboxScreen shopId={shopId} />} detail={null} placeholder={t('inboxPick')} />
        ) : path === '/khata' ? (
          <CustomersScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/disputes' ? (
          <DisputesScreen isOwner={isOwner} />
        ) : path === '/bill' ? (
          <div className="relative">{bothFaces && <SaleFaceSwitch face="menu" corner />}<BillScreen shopId={shopId} shopName={shopName} isOwner={isOwner} switchGap={bothFaces} /></div>
        ) : path === '/items' ? (
          <ItemsScreen shopId={shopId} isOwner={isOwner} />
        ) : path === '/sync' ? (
          <SyncScreen shopId={shopId} persistent={persistent} />
        ) : (
          <HomeScreen shopId={shopId} isOwner={isOwner} />
        )}
        </Suspense>
      </main>

      <Suspense fallback={null}><AppBanners /></Suspense>

      <nav className={`fixed inset-x-0 bottom-0 z-10 mx-auto grid h-[68px] ${path === '/bill' ? 'max-w-none' : 'max-w-xl'} grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:top-16 lg:bottom-0 lg:right-auto lg:z-20 print:hidden lg:mx-0 lg:h-auto ${menuOpen ? 'lg:w-60' : 'lg:w-16 lg:px-2'} lg:max-w-none lg:auto-rows-auto lg:grid-cols-1 lg:content-start lg:gap-1 lg:overflow-y-auto lg:border-t-0 lg:border-r lg:px-3 lg:pt-3 lg:pb-6 lg:[scrollbar-width:thin] lg:[&>button]:min-h-12`}>
        {/* « hides the menu down to icons, » shows it again (desktop only; the header button does the same). */}
        <button type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label={t('a11y.menu')} aria-expanded={menuOpen} title={t('a11y.menu')}
          className={`hidden h-9 !min-h-9 w-9 items-center justify-center rounded-lg bg-ground text-muted hover:bg-brand-soft hover:text-brand lg:flex ${menuOpen ? 'justify-self-end' : 'justify-self-center'}`}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d={menuOpen ? 'M11 17l-5-5 5-5M18 17l-5-5 5-5' : 'M13 17l5-5-5-5M6 17l5-5-5-5'} />
          </svg>
        </button>
        {tabs.map((tab) => (
          <button
            key={tab.path}
            onClick={() => navigate(tab.path === '/bill' ? salePath(trades, planFeatures) : tab.path)}
            title={tab.label}
            aria-current={path === tab.path || (tab.path === '/bill' && path === '/counter') ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[13px] lg:flex-row ${menuOpen ? 'lg:justify-start lg:px-4' : 'lg:justify-center lg:px-0'} lg:gap-3 lg:rounded-xl lg:text-base ${
              path === tab.path || (tab.path === '/bill' && path === '/counter') ? 'font-bold text-brand lg:bg-brand-soft' : 'font-semibold text-muted lg:hover:bg-[#f1f5f4]'
            }`}
          >
            {tab.icon}
            <span className={menuOpen ? '' : 'lg:sr-only'}>{tab.label}</span>
            {!!tab.badge && (
              <span className={`absolute top-1.5 right-[calc(50%-22px)] min-w-5 ${menuOpen ? 'lg:static lg:ml-auto' : 'lg:top-0.5 lg:right-0.5'} rounded-full bg-udhaar px-1.5 text-xs font-bold text-white`} aria-label={`${tab.badge}`}>
                {tab.badge}
              </span>
            )}
          </button>
        ))}
        <Suspense fallback={null}><SideGroups groups={sideGroups} open={menuOpen} current={sideLink?.path} /></Suspense>
      </nav>
    </div>
  )
}

function Loading() {
  return <p className="p-6 text-center text-muted" role="status">…</p>
}
