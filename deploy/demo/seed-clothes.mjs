// Adds a made-up clothes shop to the running demo and appends its login to demo-logins.txt.
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Local: node deploy/demo/seed-clothes.mjs http://localhost:5274/api/v1 9000000079
const base = process.argv[2] ?? 'http://127.0.0.1:8088/api/v1'
const tag = process.argv[2] ? `Clothes shop owner (${base}):` : 'Clothes shop owner:'
const loginsFile = join(dirname(fileURLToPath(import.meta.url)), 'demo-logins.txt')
if (existsSync(loginsFile) && readFileSync(loginsFile, 'utf8').includes(tag)) {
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

const owner = { phone: process.argv[3] ?? '9000000003', password: randomBytes(9).toString('base64url') }
const auth = await post('/auth/sign-up', { shopName: 'Demo Fashion House', fullName: 'Demo Clothes Owner', ...owner, language: 'en', type: 'clothes' })
token = auth.accessToken
if (!auth.shopId && auth.memberships?.[0]) {
  token = (await post('/auth/select-shop', { membershipId: auth.memberships[0].membershipId })).accessToken
}

// Each style in its sizes: [style, colour, price, cost, hsn, sizes with their stock]
// [style, colour, price, cost, hsn, sizes, master category (puts it on its menu tile)]
const styles = [
  ['Cotton Kurta', 'Blue', 899, 520, '6211', { S: 6, M: 10, L: 8, XL: 4 }, 'Men · Ethnic wear'],
  ['Formal Shirt', 'White', 1199, 700, '6205', { 38: 5, 40: 9, 42: 7 }, 'Men · Shirts and T-shirts'],
  ['Slim Jeans', 'Black', 1499, 880, '6203', { 30: 6, 32: 10, 34: 8, 36: 3 }, 'Men · Bottoms'],
  ['Silk Saree', 'Maroon', 3200, 2100, '5007', { Free: 5 }, 'Women · Sarees'],
]
// A made-up GSTIN that passes the check digit, so the demo shows tax invoices.
await fetch(base + '/shop', { method: 'PUT', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ name: 'Demo Fashion House', address: 'MI Road, Jaipur', gstin: '08ABCDE1234F1Z0' }) })

const items = {}
for (const [styleName, colour, sellingPrice, costPrice, hsnCode, sizes, category] of styles) {
  for (const [size, openingStock] of Object.entries(sizes)) {
    const id = randomUUID()
    await post('/products', {
      id, name: `${styleName} ${colour} ${size}`, category, unit: 'piece', sellingPrice, costPrice, openingStock, reorderLevel: 2,
      styleName, size, colour, gstRate: 5, hsnCode,
    })
    items[`${styleName} ${size}`] = { id, price: sellingPrice }
  }
}

const customers = []
for (const name of ['Pooja Sharma', 'Anil Mehta', 'Kavita Rao']) {
  const id = randomUUID()
  await post('/customers', { id, name })
  customers.push(id)
}

const line = (key, quantity) => ({ productId: items[key].id, quantity, unitPrice: items[key].price })
const bill = (customerId, lines, paidAmount, paymentMode = 'cash') => post('/bills', { id: randomUUID(), customerId, lines, paidAmount, paymentMode })
await bill(null, [line('Cotton Kurta M', 2)], 1798, 'upi')
await bill(null, [line('Slim Jeans 32', 1), line('Formal Shirt 40', 1)], 2698)
await bill(customers[0], [line('Silk Saree Free', 1)], 2000)
await bill(customers[1], [line('Cotton Kurta L', 1), line('Slim Jeans 34', 1)], 0)

appendFileSync(loginsFile, `\nClothes shop owner: ${owner.phone}  password ${owner.password}\n`)
console.log('Clothes shop added. Login is in deploy/demo/demo-logins.txt')
