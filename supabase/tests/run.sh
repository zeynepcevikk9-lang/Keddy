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

# 0010 yükseltme denemesi: veri varken 0010'u (iki kez) çalıştır; eski görmelerin ilçesi doldurulmalı.
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists catstanbul_test" -c "create database catstanbul_test"
psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f tests/00_supabase_stub.sql
for m in migrations/*.sql; do
  case "$m" in migrations/0010_*) continue ;; esac
  psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f "$m"
done
psql -v ON_ERROR_STOP=1 -q -d catstanbul_test <<'SQL'
insert into auth.users (id) values ('a0000000-0000-0000-0000-00000000000a');
insert into cats (id, name, area, lat, lng, first_discoverer) values ('00000000-0000-0000-0000-0000000000c1', 'Eski', 'Moda', 40.9836, 29.0257, 'a0000000-0000-0000-0000-00000000000a');
insert into sightings (cat_id, user_id, lat, lng) values ('00000000-0000-0000-0000-0000000000c1', 'a0000000-0000-0000-0000-00000000000a', 40.9836, 29.0257);
SQL
for m in migrations/0010_*.sql migrations/0010_*.sql; do psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f "$m"; done
got=$(psql -tA -d catstanbul_test -c "select district from sightings")
[ "$got" = "kadikoy" ] || { echo "FAIL 0010 yükseltme: eski görmenin ilçesi '$got' (kadikoy beklenir)"; exit 1; }
echo "ok  0010 yükseltme: eski görmenin ilçesi dolduruldu, iki kez çalıştırmak zararsız"
