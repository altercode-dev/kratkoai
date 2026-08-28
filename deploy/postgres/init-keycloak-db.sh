#!/bin/sh
# Keycloak keeps its own schema. Giving it a separate database on the same
# server keeps identity data away from application migrations, so a bad
# migration cannot lock everyone out.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<-EOSQL
	CREATE DATABASE keycloak OWNER "$POSTGRES_USER";
EOSQL

echo "created database: keycloak"
