#!/usr/bin/env bash
set -euo pipefail

HIVE_URL="${HIVE_JDBC_URL:-jdbc:hive2://localhost:10000/default}"

echo "Initializing Apache Hive database, external table, and exploded cuisine view..."
beeline -u "${HIVE_URL}" -f hadoop/hive_schema.sql

echo "Hive setup complete."
