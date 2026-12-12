#!/usr/bin/env bash
# Starts the demo and prints its public link. Stop it with: docker compose -p grocery-khata-demo stop
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f .env ]; then
  secret() { openssl rand -hex 32; }
  printf 'DB_ADMIN_PASSWORD=%s\nDB_APP_PASSWORD=%s\nJWT_KEY=%s\nAADHAAR_KEY=%s\nBILL_LINK_KEY=%s\n' \
    "$(secret)" "$(secret)" "$(secret)" "$(secret)" "$(secret)" > .env
fi

docker compose up -d --build

echo "Waiting for the app..."
for _ in $(seq 1 60); do
  curl -fs -o /dev/null http://127.0.0.1:8088/ && curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8088/api/v1/auth/me | grep -q 401 && break
  sleep 3
done

node seed.mjs

for _ in $(seq 1 20); do
  link=$(docker compose logs tunnel 2>&1 | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1 || true)
  [ -n "$link" ] && break
  sleep 3
done
echo "Demo link: ${link:-not ready yet, check: docker compose -p grocery-khata-demo logs tunnel}"
