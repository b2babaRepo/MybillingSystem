// Adds buying data to the demo clothes shop so the supplier screens have something to show: an item bought from two
// suppliers at different rates (split in What to order), late orders (Goods to come, on-time rate in the scorecard),
// and counter holds (Promised stock), one past its date. Run once after seed-clothes.mjs.
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const marker = join(here, '.supply-seeded')
if (existsSync(marker)) {
  console.log('Already added.')
  process.exit(0)
}

const base = 'http://127.0.0.1:8088/api/v1'
const line = readFileSync(join(here, 'demo-logins.txt'), 'utf8').split('\n').find((l) => l.startsWith('Clothes shop owner:'))
if (!line) throw new Error('Run seed-clothes.mjs first.')
const [, phone, password] = line.match(/(\d{10})\s+password\s+(\S+)/)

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
token = (await call('POST', '/auth/sign-in', { phone, password })).accessToken

const day = (offset) => new Date(Date.now() + 5.5 * 3600_000 + offset * 86_400_000).toISOString().slice(0, 10)
const products = await call('GET', '/products')
const item = (name) => products.find((p) => p.name === name) ?? (() => { throw new Error(`No item ${name}`) })()
const suppliers = await call('GET', '/suppliers')
const supplier = async (name, mobile) => suppliers.find((s) => s.name === name)?.id ?? (await call('POST', '/suppliers', { id: randomUUID(), name, phone: mobile })).id
const raj = await supplier('Raj Garments', null)
const surat = await supplier('Surat Silk Mills', '9811177702')
const kota = await supplier('Kota Cotton', null)

const saree = item('Silk Saree Maroon Free')
const shirt = item('Formal Shirt White 40')
const kurtaM = item('Cotton Kurta Blue M')

// The same saree from two suppliers: Surat is cheaper, so it becomes the one to order from, and the saree can be split.
const bill = (supplierId, productId, quantity, unitCost) =>
  call('POST', '/suppliers/purchases', { id: randomUUID(), supplierId, paidAmount: 0, lines: [{ productId, quantity, unitCost }] })
await bill(raj, saree.id, 1, 2150)
await bill(surat, saree.id, 1, 2050)

// A late order from Surat, half delivered, with a call logged; and a late one from Kota that hasn't come at all.
const suratOrder = randomUUID()
await call('POST', '/suppliers/orders', { id: suratOrder, supplierId: surat, expectedOn: day(-6), note: 'Wedding season stock', lines: [{ productId: saree.id, quantity: 4, rate: 2000 }] })
await call('POST', `/suppliers/orders/${suratOrder}/stage`, { stage: 'sent', via: 'whatsapp' })
await call('POST', '/goods-receipts', { id: randomUUID(), supplierId: surat, orderId: suratOrder, lines: [{ productId: saree.id, quantity: 2 }] })
await call('POST', `/suppliers/orders/${suratOrder}/follow-ups`, { id: randomUUID(), channel: 'call', note: 'Rest of the sarees on the next truck', newPromisedDate: day(2) })

const kotaOrder = randomUUID()
await call('POST', '/suppliers/orders', { id: kotaOrder, supplierId: kota, expectedOn: day(-3), lines: [{ productId: shirt.id, quantity: 6, rate: 700 }] })
await call('POST', `/suppliers/orders/${kotaOrder}/stage`, { stage: 'confirmed' })

// Counter holds: one kept till the weekend, one due today (shows as past its date from tomorrow).
await call('POST', '/holds', { id: randomUUID(), productId: kurtaM.id, quantity: 2, partyName: 'Pooja Sharma', until: day(3), note: 'Will pay on pickup' })
await call('POST', '/holds', { id: randomUUID(), productId: shirt.id, quantity: 1, partyName: 'Anil Mehta', until: day(0) })

writeFileSync(marker, new Date().toISOString())
console.log('Added: saree from 2 suppliers, 2 late orders, 2 counter holds.')
