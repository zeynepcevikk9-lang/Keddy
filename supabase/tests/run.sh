#!/usr/bin/env bash
# Migration'ları yerel bir Postgres'te (Supabase'in auth/storage taklidiyle) deneyip RLS kurallarını sınar.
# Kullanım: PGHOST=... PGPORT=... PGUSER=... supabase/tests/run.sh
# 10_*: çıktıdaki "(N beklenir)" satırları ve "ERROR" satırları (beklenen reddler) elle kontrol edilir.
# 20_* ve sonrası: kendi kendini denetler; bir kural bozulursa durur ve betik hata koduyla çıkar.
set -euo pipefail
cd "$(dirname "$0")/.."
fresh() {
  psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists catstanbul_test" -c "create database catstanbul_test"
  psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f tests/00_supabase_stub.sql
  local m
  for m in migrations/*.sql; do psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f "$m"; done
}
fresh
psql -q -d catstanbul_test -f tests/10_rls_behaviour.sql
# Otomatik denetimler her biri temiz bir veritabanında çalışır.
for t in tests/[2-9]*.sql; do
  fresh
  psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f "$t"
done
