// Adds a made-up hygiene distributor that sells for a Diversey-like company, to show company claims: the company's
// 5 items with their DP and list price, a price support scheme, a month of bills to hotels and hospitals (some mixed
// with another brand's items), last month's claim made and sent, and this month's sales not yet claimed.
// Local: node deploy/demo/seed-claims.mjs http://localhost:5274/api/v1
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:8088/api/v1'
const loginsFile = join(dirname(fileURLToPath(import.meta.url)), 'demo-logins.txt')
if (existsSync(loginsFile) && readFileSync(loginsFile, 'utf8').includes(`Claims distributor owner (${base}):`)) {
  console.log('Already added: see demo-logins.txt')
  process.exit(0)
}

let token = ''
async function call(method, path, body) {
  const response = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
  return response.status === 204 ? null : response.json()
}
const post = (path, body) => call('POST', path, body)
const put = (path, body) => call('PUT', path, body)

const owner = { phone: process.argv[3] ?? '9000000068', password: randomBytes(9).toString('base64url') }
const auth = await post('/auth/sign-up', { shopName: 'Demo Hygiene Distributors', fullName: 'Demo Claims Owner', ...owner, language: 'en', type: 'hygiene' })
token = auth.accessToken
if (!auth.shopId && auth.memberships?.[0]) {
  token = (await post('/auth/select-shop', { membershipId: auth.memberships[0].membershipId })).accessToken
}

// A GST shop (the bills then carry the rate before GST, which the company's claim sheet uses). The check digit is worked out.
function gstin(first14) {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  let sum = 0
  for (let i = 0; i < 14; i++) { const p = chars.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2); sum += Math.floor(p / 36) + (p % 36) }
  return first14 + chars[(36 - (sum % 36)) % 36]
}
const settings = await call('GET', '/shop')
await put('/shop', { ...settings, gstin: gstin('24AABCD1234E1Z'), address: 'Ring Road, Surat' })

// Dates in India: last month whole, and this month up to yesterday.
const day = (d) => d.toISOString().slice(0, 10)
const today = new Date(Date.now() + 5.5 * 3600_000)
const lastMonthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1))
const lastMonthEnd = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0))
const daysAgo = (n) => new Date(today.getTime() - n * 86_400_000)

// The company: made-up name, the way Diversey works (claims passed by TM, ASM, RSM, then Finance; 8% margin).
const company = randomUUID()
await post('/suppliers', { id: company, name: 'CleanPro Hygiene India (demo)', phone: null })
await put(`/suppliers/${company}`, { id: company, name: 'CleanPro Hygiene India (demo)', givesClaims: true, claimSteps: ['TM', 'ASM', 'RSM', 'Finance'], claimPeriod: 'month', defaultMarginPercent: 8 })
const other = randomUUID()
await post('/suppliers', { id: other, name: 'Local Brushes and Mops (demo)', phone: null })

// [name, company code, DP, list price (both before GST), selling price with GST, stock]; the last two are another brand's.
const goods = [
  ['Floor cleaner R2 2x5 L', 'CPFC2', 2575, 2781, 3282, 40],
  ['Washroom cleaner R1 2x5 L', 'CPWC1', 1759, 1899, 2241, 40],
  ['Glass cleaner R3 2x5 L', 'CPGC3', 2619, 2828, 3337, 30],
  ['Hand wash 5 L', 'CPHW5', 980, 1060, 1251, 60],
  ['Dish wash liquid 5 L', 'CPDW5', 1240, 1340, 1581, 60],
  ['Floor mop with bucket', null, 650, null, 899, 25],
  ['Toilet brush', null, 85, null, 129, 80],
]
const items = []
for (const [name, code, dp, list, price, stock] of goods) {
  const id = randomUUID()
  await post('/products', { id, name, category: 'Cleaning', unit: 'piece', sellingPrice: price, costPrice: dp, openingStock: 0, reorderLevel: 5, gstRate: 18, hsnCode: code ? '3402' : '9603' })
  items.push({ id, name, code, dp, list, price, stock })
}

// Stock bought from each company at its DP (bills on the right supplier's khata).
const buy = (supplierId, list, billNo) => post('/suppliers/purchases', {
  id: randomUUID(), supplierId, billNo, paidAmount: 0, paymentMode: 'bank', billDate: day(lastMonthStart),
  lines: list.map((x) => ({ productId: x.id, quantity: x.stock, unitCost: x.dp, gstRate: 18 })),
})
await buy(company, items.filter((x) => x.code), 'CP/7781')
await buy(other, items.filter((x) => !x.code), 'LB/112')

// Claim prices for the company's 5 items, and its price support scheme from the start of last month.
const own = items.filter((x) => x.code)
for (const x of own) await put(`/suppliers/${company}/claim-prices/${x.id}`, { code: x.code, dp: x.dp, listPrice: x.list })
await post(`/suppliers/${company}/claim-rules`, { id: randomUUID(), name: 'Price support', type: 'price_difference', from: day(lastMonthStart), productIds: own.map((x) => x.id) })

// Institutional buyers, as a distributor has.
const buyers = []
for (const name of ['Hotel Sagar Palace', 'City Care Hospital', 'Green Valley School', 'Hotel Royal Inn', 'Sunrise Clinic']) {
  const id = randomUUID()
  await post('/customers', { id, name, phone: null })
  buyers.push(id)
}

// About a month of bills: the company's items sold below the list price (what the scheme pays back), now and then
// with another brand's items on the same bill.
const discountRates = [0.86, 0.9, 0.93, 0.95, 0.88]
let sold = 0
for (let n = 32; n >= 1; n -= 2) {
  const pick = own[n % own.length]
  const pick2 = own[(n + 2) % own.length]
  const rate = (x, i) => Math.round(x.price * discountRates[(n + i) % discountRates.length] * 100) / 100
  const lines = [
    { productId: pick.id, quantity: 1 + (n % 3), unitPrice: rate(pick, 0) },
    ...(n % 4 === 0 ? [{ productId: pick2.id, quantity: 1, unitPrice: rate(pick2, 1) }] : []),
    ...(n % 3 === 0 ? [{ productId: items[5 + (n % 2)].id, quantity: 2, unitPrice: items[5 + (n % 2)].price }] : []),
  ]
  const at = daysAgo(n)
  at.setUTCHours(6, 30, 0, 0)
  await post('/bills', { id: randomUUID(), customerId: buyers[n % buyers.length], lines, paidAmount: 0, paymentMode: 'cash', occurredAt: at.toISOString() })
  sold++
}

// Last month's claim made and sent to the company; this month's sales stay unclaimed for the demo.
const claimId = randomUUID()
const claim = await post(`/suppliers/${company}/claims`, { id: claimId, from: day(lastMonthStart), to: day(lastMonthEnd), companyRef: null, note: 'Demo claim' })
await post(`/suppliers/${company}/claims/${claimId}/raise`, {})

appendFileSync(loginsFile, `\nClaims distributor owner (${base}): ${owner.phone}  password ${owner.password}\n`)
console.log(`Claims distributor added: ${sold} bills, claim ${claim.claimNo ?? ''} sent. Login is in deploy/demo/demo-logins.txt`)
