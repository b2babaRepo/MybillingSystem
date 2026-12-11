// Adds a made-up sweets shop (items typed by the shop itself, no master list) to a running app and appends its login to demo-logins.txt.
// Local: node deploy/demo/seed-sweets.mjs http://localhost:5274/api/v1
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:8088/api/v1'
const loginsFile = join(dirname(fileURLToPath(import.meta.url)), 'demo-logins.txt')
if (existsSync(loginsFile) && readFileSync(loginsFile, 'utf8').includes(`Sweets shop owner (${base}):`)) {
  console.log('Already added: see demo-logins.txt')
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

const owner = { phone: process.argv[3] ?? '9000000083', password: randomBytes(9).toString('base64url') }
const auth = await post('/auth/sign-up', { shopName: 'Demo Mithai Bhandar', fullName: 'Demo Sweets Owner', ...owner, language: 'en', type: 'sweets' })
token = auth.accessToken
if (!auth.shopId && auth.memberships?.[0]) {
  token = (await post('/auth/select-shop', { membershipId: auth.memberships[0].membershipId })).accessToken
}

// [name, master category (puts it on its menu tile), unit, price, cost, gst, hsn, stock]
const goods = [
  ['Kaju katli', 'Mithai', 'kg', 1100, 800, 5, '1704', 10],
  ['Rasgulla (1 kg tin)', 'Mithai', 'piece', 320, 220, 5, '2106', 20],
  ['Motichoor laddu', 'Mithai', 'kg', 480, 320, 5, '2106', 8],
  ['Jalebi', 'Mithai', 'kg', 360, 200, 5, '2106', 5],
  ['Aloo bhujia 400 g', 'Namkeen', 'piece', 110, 80, 12, '2106', 30],
  ['Samosa', 'Snacks', 'piece', 20, 9, 5, '2106', 100],
  ['Badam 250 g', 'Dry fruit', 'piece', 290, 230, 5, '0802', 15],
  ['Kesar lassi', 'Drinks', 'piece', 60, 25, 5, '0403', 40],
  ['Diwali gift box 1 kg', 'Gift', 'piece', 950, 650, 5, '2106', 12],
]
const items = {}
for (const [name, category, unit, sellingPrice, costPrice, gstRate, hsnCode, openingStock] of goods) {
  const id = randomUUID()
  await post('/products', { id, name, category, unit, sellingPrice, costPrice, openingStock, reorderLevel: 5, gstRate, hsnCode })
  items[name] = { id, price: sellingPrice }
}

const line = (key, quantity) => ({ productId: items[key].id, quantity, unitPrice: items[key].price })
await post('/bills', { id: randomUUID(), customerId: null, lines: [line('Samosa', 4), line('Jalebi', 0.5)], paidAmount: 260, paymentMode: 'cash' })

appendFileSync(loginsFile, `\nSweets shop owner (${base}): ${owner.phone}  password ${owner.password}\n`)
console.log('Sweets shop added. Login is in deploy/demo/demo-logins.txt')
