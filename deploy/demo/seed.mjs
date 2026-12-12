// Fills the demo with one made-up shop, through the real API, and writes its logins to demo-logins.txt.
// Passwords are random each time, because the demo is reachable from the internet. Safe to run once per database.
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = 'http://127.0.0.1:8088/api/v1'
const loginsFile = join(dirname(fileURLToPath(import.meta.url)), 'demo-logins.txt')
if (existsSync(loginsFile)) {
  console.log('Already seeded: see demo-logins.txt')
  process.exit(0)
}

let token = ''
async function post(path, body) {
  const response = await fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`)
  return response.status === 204 ? null : response.json()
}

const owner = { phone: '9000000001', password: randomBytes(9).toString('base64url') }
const helper = { phone: '9000000002', pin: String(100000 + (randomBytes(3).readUIntBE(0, 3) % 900000)) }

const auth = await post('/auth/sign-up', {
  shopName: 'Demo Kirana Store', fullName: 'Demo Owner', ...owner, language: 'en', type: 'kirana',
})
token = auth.accessToken
if (!auth.memberships?.length) throw new Error('No shop was made')
if (!auth.shopId && auth.memberships[0]) {
  token = (await post('/auth/select-shop', { membershipId: auth.memberships[0].membershipId })).accessToken
}

const items = [
  ['Aashirvaad Atta 5 kg', 'packet', 265, 240, 40], ['Toor Dal 1 kg', 'packet', 160, 140, 30], ['Sugar', 'kg', 44, 40, 120],
  ['Fortune Oil 1 L', 'packet', 150, 135, 36], ['Basmati Rice', 'kg', 95, 80, 80], ['Tata Salt 1 kg', 'packet', 28, 24, 60],
  ['Parle-G 250 g', 'packet', 25, 21, 90], ['Tea 500 g', 'packet', 240, 205, 4],
]
const products = []
for (const [name, unit, sellingPrice, costPrice, openingStock] of items) {
  const id = randomUUID()
  await post('/products', { id, name, unit, sellingPrice, costPrice, openingStock, reorderLevel: 5 })
  products.push({ id, price: sellingPrice })
}

const customers = []
for (const name of ['Sunita Verma', 'Rakesh Gupta', 'Meena Joshi', 'Imran Khan']) {
  const id = randomUUID()
  await post('/customers', { id, name })
  customers.push(id)
}

const line = (index, quantity) => ({ productId: products[index].id, quantity, unitPrice: products[index].price })
const bill = (customerId, lines, paidAmount, paymentMode = 'cash') =>
  post('/bills', { id: randomUUID(), customerId, lines, paidAmount, paymentMode })

await bill(null, [line(0, 1), line(2, 2)], 353)
await bill(null, [line(6, 4), line(5, 1)], 128, 'upi')
await bill(customers[0], [line(1, 2), line(3, 1)], 200)
await bill(customers[1], [line(4, 5), line(7, 1)], 0)
await bill(customers[2], [line(0, 2)], 300, 'upi')
await post('/khata-entries', { id: randomUUID(), customerId: customers[3], type: 'credit', amount: 750, note: 'Old udhaar' })
await post('/khata-entries', { id: randomUUID(), customerId: customers[3], type: 'payment', amount: 250, paymentMode: 'cash' })
await post('/shop/staff', { name: 'Demo Helper', phone: helper.phone, pin: helper.pin })

writeFileSync(loginsFile, `Demo logins (made-up shop; share only with people you are showing)\n\nOwner:  ${owner.phone}  password ${owner.password}\nHelper: ${helper.phone}  PIN ${helper.pin}\n\nOn the sign-in page, tap "Use password or PIN instead".\n`)
console.log('Seeded. Logins are in deploy/demo/demo-logins.txt')
