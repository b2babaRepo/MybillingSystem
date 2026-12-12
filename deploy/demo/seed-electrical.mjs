// Adds a made-up electrical shop to a running app and appends its login to demo-logins.txt.
// Local: node deploy/demo/seed-electrical.mjs http://localhost:5274/api/v1
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:8088/api/v1'
const loginsFile = join(dirname(fileURLToPath(import.meta.url)), 'demo-logins.txt')
if (existsSync(loginsFile) && readFileSync(loginsFile, 'utf8').includes(`Electrical shop owner (${base}):`)) {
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

const owner = { phone: process.argv[3] ?? '9000000077', password: randomBytes(9).toString('base64url') }
const auth = await post('/auth/sign-up', { shopName: 'Demo Electricals', fullName: 'Demo Electrical Owner', ...owner, language: 'en', type: 'electrical' })
token = auth.accessToken
if (!auth.shopId && auth.memberships?.[0]) {
  token = (await post('/auth/select-shop', { membershipId: auth.memberships[0].membershipId })).accessToken
}

// [name, master category (puts it on its menu tile), unit, price, cost, gst, hsn, stock]
const goods = [
  ['Copper wire 1.5 sq mm (90 m)', 'House wire', 'piece', 1450, 1180, 18, '8544', 12],
  ['Copper wire 2.5 sq mm (90 m)', 'House wire', 'piece', 2350, 1950, 18, '8544', 8],
  ['Modular switch 6A', 'Switches', 'piece', 45, 30, 18, '8536', 120],
  ['Socket 16A', 'Sockets, plugs and extensions', 'piece', 95, 65, 18, '8536', 60],
  ['MCB 32A single pole', 'MCB, RCCB and isolators', 'piece', 210, 150, 18, '8536', 40],
  ['LED bulb 9W', 'LED bulbs and tubes', 'piece', 99, 60, 12, '8539', 150],
  ['LED tube light 20W', 'LED bulbs and tubes', 'piece', 290, 200, 12, '8539', 45],
  ['Ceiling fan 1200 mm', 'Fans', 'piece', 1850, 1450, 18, '8414', 10],
]
const items = {}
for (const [name, category, unit, sellingPrice, costPrice, gstRate, hsnCode, openingStock] of goods) {
  const id = randomUUID()
  await post('/products', { id, name, category, unit, sellingPrice, costPrice, openingStock, reorderLevel: 5, gstRate, hsnCode })
  items[name] = { id, price: sellingPrice }
}

const line = (key, quantity) => ({ productId: items[key].id, quantity, unitPrice: items[key].price })
await post('/bills', { id: randomUUID(), customerId: null, lines: [line('LED bulb 9W', 4), line('Modular switch 6A', 6)], paidAmount: 666, paymentMode: 'cash' })
await post('/bills', { id: randomUUID(), customerId: null, lines: [line('Ceiling fan 1200 mm', 1), line('MCB 32A single pole', 2)], paidAmount: 2270, paymentMode: 'upi' })

appendFileSync(loginsFile, `\nElectrical shop owner (${base}): ${owner.phone}  password ${owner.password}\n`)
console.log('Electrical shop added. Login is in deploy/demo/demo-logins.txt')
