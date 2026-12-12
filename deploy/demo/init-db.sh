#!/bin/sh
# First start of the demo database: the app logs in as a normal role, so row-level security applies.
set -e
psql -v ON_ERROR_STOP=1 -U postgres -v pw="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE khata_app LOGIN PASSWORD :'pw';
CREATE DATABASE grocery_khata OWNER khata_app;
SQL
