// Adds a made-up ladies cosmetics and shringar shop (beauty trade) to a running app and appends its login to demo-logins.txt.
// Local: node deploy/demo/seed-beauty.mjs http://localhost:5274/api/v1
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const base = process.argv[2] ?? 'http://127.0.0.1:8088/api/v1'
const loginsFile = join(dirname(fileURLToPath(import.meta.url)), 'demo-logins.txt')
if (existsSync(loginsFile) && readFileSync(loginsFile, 'utf8').includes(`Beauty shop owner (${base}):`)) {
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

const owner = { phone: process.argv[3] ?? '9000000081', password: randomBytes(9).toString('base64url') }
const auth = await post('/auth/sign-up', { shopName: 'Demo Shringar Store', fullName: 'Demo Beauty Owner', ...owner, language: 'en', type: 'beauty' })
token = auth.accessToken
if (!auth.shopId && auth.memberships?.[0]) {
  token = (await post('/auth/select-shop', { membershipId: auth.memberships[0].membershipId })).accessToken
}

// [name, master category (puts it on its menu tile), unit, price, cost, gst, hsn, stock]
const goods = [
  ['Glass bangles red (set of 12)', 'Bangles and bracelets', 'piece', 120, 70, 3, '7018', 40],
  ['Lac bangles bridal (set of 6)', 'Bangles and bracelets', 'piece', 450, 280, 3, '9602', 15],
  ['Metal kada gold plated', 'Bangles and bracelets', 'piece', 250, 150, 3, '7117', 20],
  ['Jhumka earrings oxidised', 'Artificial jewellery', 'piece', 199, 110, 3, '7117', 30],
  ['Mangalsutra short', 'Artificial jewellery', 'piece', 350, 200, 3, '7117', 12],
  ['Payal silver look (pair)', 'Artificial jewellery', 'piece', 299, 170, 3, '7117', 18],
  ['Hair clips (pack of 6)', 'Hair accessories', 'piece', 60, 30, 18, '9615', 50],
  ['Bindi box mixed', 'Makeup', 'piece', 40, 20, 18, '3304', 80],
  ['Kajal stick', 'Makeup', 'piece', 150, 105, 18, '3304', 40],
  ['Lipstick matte red', 'Makeup', 'piece', 249, 170, 18, '3304', 30],
  ['Mehndi cone (pack of 5)', 'Hair colour and henna', 'piece', 75, 45, 5, '1404', 60],
  ['Face cream 50 g', 'Skin care', 'piece', 180, 130, 18, '3304', 25],
  ['Ladies purse small', 'Purses and bags', 'piece', 399, 240, 12, '4202', 10],
]
const items = {}
for (const [name, category, unit, sellingPrice, costPrice, gstRate, hsnCode, openingStock] of goods) {
  const id = randomUUID()
  await post('/products', { id, name, category, unit, sellingPrice, costPrice, openingStock, reorderLevel: 5, gstRate, hsnCode })
  items[name] = { id, price: sellingPrice }
}

const line = (key, quantity) => ({ productId: items[key].id, quantity, unitPrice: items[key].price })
await post('/bills', { id: randomUUID(), customerId: null, lines: [line('Glass bangles red (set of 12)', 2), line('Bindi box mixed', 1)], paidAmount: 280, paymentMode: 'cash' })
await post('/bills', { id: randomUUID(), customerId: null, lines: [line('Jhumka earrings oxidised', 1), line('Lipstick matte red', 1)], paidAmount: 448, paymentMode: 'upi' })

appendFileSync(loginsFile, `\nBeauty shop owner (${base}): ${owner.phone}  password ${owner.password}\n`)
console.log('Beauty shop added. Login is in deploy/demo/demo-logins.txt')
