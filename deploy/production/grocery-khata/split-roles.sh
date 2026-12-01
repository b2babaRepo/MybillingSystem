#!/bin/sh
# ONE TIME, on a server set up before the owner/app split (report B1). Run from /opt/grocery-khata after adding
# DB_OWNER_PASSWORD to .env, with the stack running:
#   sh split-roles.sh
# It makes khata_owner, gives it the database and every table (they belong to khata_app today), and lets the next
# deploy's migrate step set khata_app's narrower rights. Take a backup first (deploy.sh does). Safe to run twice.
set -eu
# Only the one setting: .env is read by Docker, and a value with a space (a payee name) is not valid shell.
DB_OWNER_PASSWORD=$(grep -E '^DB_OWNER_PASSWORD=' .env | tail -1 | cut -d= -f2-)
[ -n "$DB_OWNER_PASSWORD" ] || { echo "Add DB_OWNER_PASSWORD to .env first (see README)."; exit 1; }
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d grocery_khata -v owner_pw="$DB_OWNER_PASSWORD" <<'SQL'
SELECT 'CREATE ROLE khata_owner LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'khata_owner') \gexec
ALTER ROLE khata_owner LOGIN PASSWORD :'owner_pw';
ALTER DATABASE grocery_khata OWNER TO khata_owner;
REASSIGN OWNED BY khata_app TO khata_owner;
GRANT CONNECT ON DATABASE grocery_khata TO khata_app;
GRANT USAGE ON SCHEMA public TO khata_app;
SQL
echo "Done: khata_owner owns the database. Now deploy; its migrate step gives khata_app its rights."
