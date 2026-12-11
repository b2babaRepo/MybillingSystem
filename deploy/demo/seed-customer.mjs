// Adds a customer (household) login to the running demo and appends it to demo-logins.txt. The same mobile is a
// customer of the Demo Kirana Store with a small udhaar bill, so "My khata" has something to show.
// A customer's khata opens only once an SMS code proves their number; the demo sends no SMS, so this marks the number
// as proven straight in the demo database (for the account, and as confirmed on the shop's customer record).
import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const loginsFile = join(here, 'demo-logins.txt')
const logins = readFileSync(loginsFile, 'utf8')
if (logins.includes('Customer:')) {
  console.log('Already added: see demo-logins.txt')
  process.exit(0)
}

const base = 'http://127.0.0.1:8088/api/v1'
async function call(method, path, body, token) {
  const response = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
  return response.status === 204 ? null : response.json()
}
const sql = (statement) =>
  execFileSync('docker', ['exec', 'grocery-khata-demo-db-1', 'sh', '-c', `psql -U "$POSTGRES_USER" -d grocery_khata -v ON_ERROR_STOP=1 -tAc "${statement.replace(/"/g, '\\"')}"`], { encoding: 'utf8' })

const phone = '9000000005'
const name = 'Demo Customer'
const password = randomBytes(9).toString('base64url')

// The customer's own account.
await call('POST', '/auth/register', { fullName: name, phone, password, language: 'en' })
sql(`UPDATE users SET phone_verified_at = now() WHERE phone = '+91${phone}';`)

// The same mobile on the Demo Kirana Store's khata, with one bill on udhaar.
const [, ownerPhone, ownerPassword] = logins.match(/^Owner:\s+(\d{10})\s+password\s+(\S+)/m)
const owner = (await call('POST', '/auth/sign-in', { phone: ownerPhone, password: ownerPassword })).accessToken
const customerId = randomUUID()
await call('POST', '/customers', { id: customerId, name, phone }, owner)
await call('POST', '/bills', {
  id: randomUUID(), customerId, paidAmount: 100,
  lines: [{ name: 'Aashirvaad atta 5 kg', quantity: 1, unitPrice: 280 }, { name: 'Tata salt 1 kg', quantity: 2, unitPrice: 28 }],
}, owner)
sql(`UPDATE customers SET phone_confirmed_at = now() WHERE id = '${customerId}';`)

appendFileSync(loginsFile, `\nCustomer: ${phone}  password ${password}  (shopping lists, shops near me, My khata at Demo Kirana Store)\n`)
console.log('Added the customer login. Saved in demo-logins.txt')
