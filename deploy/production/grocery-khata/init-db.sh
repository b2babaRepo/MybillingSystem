#!/bin/sh
# Runs once, on the database's first start. Two logins (report B1):
#   khata_owner  owns the database and its tables, and runs the migrations at deploy (the one-off "migrate" step);
#   khata_app    the app itself: reads and writes data only, row-level security applies, and on the admin log it can
#                only add and read rows, so it can never switch the log's locks off or rewrite it.
# Neither is a superuser. A server set up before this split is moved over once with split-roles.sh.
set -e
psql -v ON_ERROR_STOP=1 -U postgres -v pw="$APP_DB_PASSWORD" -v owner_pw="$OWNER_DB_PASSWORD" <<'SQL'
CREATE ROLE khata_owner LOGIN PASSWORD :'owner_pw';
CREATE ROLE khata_app LOGIN PASSWORD :'pw';
CREATE DATABASE grocery_khata OWNER khata_owner;
GRANT CONNECT ON DATABASE grocery_khata TO khata_app;
SQL
