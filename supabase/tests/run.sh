#!/usr/bin/env bash
# Migration'ları yerel bir Postgres'te (Supabase'in auth/storage taklidiyle) deneyip RLS kurallarını sınar.
# Kullanım: PGHOST=... PGPORT=... PGUSER=... supabase/tests/run.sh
# 10_*: çıktıdaki "(N beklenir)" satırları ve "ERROR" satırları (beklenen reddler) elle kontrol edilir.
# 20_*: kendi kendini denetler; bir kural bozulursa "FAIL ..." ile durur ve betik hata koduyla çıkar.
set -euo pipefail
cd "$(dirname "$0")/.."
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists catstanbul_test" -c "create database catstanbul_test"
psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f tests/00_supabase_stub.sql
for f in migrations/*.sql; do psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f "$f"; done
psql -q -d catstanbul_test -f tests/10_rls_behaviour.sql
# Otomatik denetimler temiz bir veritabanında çalışır.
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists catstanbul_test" -c "create database catstanbul_test"
psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f tests/00_supabase_stub.sql
for f in migrations/*.sql; do psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f "$f"; done
psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f tests/20_matching_rules.sql
