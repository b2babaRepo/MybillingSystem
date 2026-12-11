// Adds a platform admin (full "super" role) to the running demo and appends its login to demo-logins.txt.
// Admins normally come from Platform:AdminPhones once an SMS code proves the number; the demo sends no SMS, so this
// registers a plain account and marks it admin straight in the demo database.
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const loginsFile = join(dirname(fileURLToPath(import.meta.url)), 'demo-logins.txt')
if (readFileSync(loginsFile, 'utf8').includes('Platform admin:')) {
  console.log('Already added: see demo-logins.txt')
  process.exit(0)
}

const phone = '9000000009'
const password = randomBytes(9).toString('base64url')
const response = await fetch('http://127.0.0.1:8088/api/v1/auth/register', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ fullName: 'Demo Platform Admin', phone, password, language: 'en' }),
})
if (!response.ok) throw new Error(`register: ${response.status} ${await response.text()}`)

const sql = `INSERT INTO platform_admins (id, user_id, role, created_at, updated_at)
  SELECT gen_random_uuid(), u.id, 'super', now(), now() FROM users u WHERE u.phone = '+91${phone}' OR u.phone = '${phone}'
  ON CONFLICT (user_id) DO NOTHING;`
const out = execFileSync('docker', ['exec', 'grocery-khata-demo-db-1', 'sh', '-c', `psql -U "$POSTGRES_USER" -d grocery_khata -v ON_ERROR_STOP=1 -c "${sql.replace(/"/g, '\\"')}"`], { encoding: 'utf8' })
if (!/INSERT 0 1/.test(out)) throw new Error(`Admin row not added: ${out}`)

appendFileSync(loginsFile, `\nPlatform admin: ${phone}  password ${password}\n`)
console.log('Added the platform admin. Login saved in demo-logins.txt')
