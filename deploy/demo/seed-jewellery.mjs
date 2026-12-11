// Adds a made-up jewellery shop to the running demo and appends its login to demo-logins.txt.
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = 'http://127.0.0.1:8088/api/v1'
const loginsFile = join(dirname(fileURLToPath(import.meta.url)), 'demo-logins.txt')
if (readFileSync(loginsFile, 'utf8').includes('Jewellery shop owner:')) {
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

// A made-up GSTIN (Rajasthan, 08) with a correct check digit, so bills come out as tax invoices.
function gstin(first14) {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const p = chars.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2)
    sum += Math.floor(p / 36) + (p % 36)
  }
  return first14 + chars[(36 - (sum % 36)) % 36]
}

const owner = { phone: '9000000004', password: randomBytes(9).toString('base64url') }
const shopName = 'Demo Swarn Jewellers'
const auth = await post('/auth/sign-up', { shopName, fullName: 'Demo Jewellery Owner', ...owner, language: 'en', type: 'jewellery' })
token = auth.accessToken
if (!auth.shopId && auth.memberships?.[0]) {
  token = (await post('/auth/select-shop', { membershipId: auth.memberships[0].membershipId })).accessToken
}

await call('PUT', '/shop', { name: shopName, address: 'Johari Bazaar, Jaipur', gstin: gstin('08AAKCS4321J1Z') })

// Today's rates (per gram, made-up round figures).
await post('/jewellery/rates', {
  rates: [
    { metal: 'gold', purity: 999, sellPerGram: 7800 },
    { metal: 'gold', purity: 916, sellPerGram: 7150 },
    { metal: 'gold', purity: 750, sellPerGram: 5850 },
    { metal: 'silver', purity: 999, sellPerGram: 95 },
    { metal: 'silver', purity: 925, sellPerGram: 88 },
  ],
})

// Tagged pieces: [name, category, metal, purity, gross g, stone g, wastage %, making type, making, HUID, tray]
const pieces = [
  ['Gold chain 22K', 'Chains', 'gold', 916, 12.45, 0, 8, 'per_gram', 450, 'JW1A23', 'Tray A'],
  ['Gold bangle pair 22K', 'Bangles', 'gold', 916, 24.8, 0, 10, 'per_gram', 400, 'JW2B34', 'Tray A'],
  ['Gold ring 22K', 'Rings', 'gold', 916, 4.2, 0, 12, 'per_piece', 1200, 'JW3C45', 'Tray B'],
  ['Gold earrings 18K with stones', 'Earrings', 'gold', 750, 6.1, 0.6, 14, 'per_gram', 550, 'JW4D56', 'Tray B'],
  ['Gold nose pin 22K', 'Nose pins', 'gold', 916, 1.4, 0, 15, 'per_piece', 500, null, 'Tray B'],
  ['Silver anklets pair', 'Anklets', 'silver', 925, 62, 0, 5, 'per_gram', 25, null, 'Tray C'],
  ['Silver pooja thali', 'Silverware', 'silver', 999, 210, 0, 3, 'per_gram', 15, null, 'Tray C'],
]
const made = []
for (const [name, category, metal, purity, gross, stone, wastagePercent, makingType, makingValue, huid, tray] of pieces) {
  made.push(await post('/jewellery/pieces', { name, category, metal, purity, gross, stone, wastagePercent, makingType, makingValue, huid, tray }))
}

const customers = []
for (const name of ['Sunita Agarwal', 'Rakesh Soni', 'Priya Khandelwal']) {
  const id = randomUUID()
  await post('/customers', { id, name })
  customers.push(id)
}

// One sale: the ring, paid in cash.
const ring = made[2]
const quote = await post('/jewellery/quote', { lines: [{ pieceId: ring.id }] })
await post('/jewellery/bills', { billId: randomUUID(), customerId: customers[0], lines: [{ pieceId: ring.id }], moneyPaid: quote.toPay, mode: 'cash' })

appendFileSync(loginsFile, `\nJewellery shop owner: ${owner.phone}  password ${owner.password}\n`)
console.log(`Added ${shopName}: ${made.length} pieces, ${customers.length} customers, 1 bill. Login saved in demo-logins.txt`)
