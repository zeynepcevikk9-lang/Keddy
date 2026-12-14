#!/usr/bin/env bash
# Migration'ları yerel bir Postgres'te (Supabase'in auth/storage taklidiyle) deneyip RLS kurallarını sınar.
# Kullanım: PGHOST=... PGPORT=... PGUSER=... supabase/tests/run.sh
# Çıktıdaki "(N beklenir)" satırları ve "ERROR" satırları (beklenen reddler) elle kontrol edilir.
set -euo pipefail
cd "$(dirname "$0")/.."
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists catstanbul_test" -c "create database catstanbul_test"
psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f tests/00_supabase_stub.sql
for f in migrations/*.sql; do psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f "$f"; done
psql -q -d catstanbul_test -f tests/10_rls_behaviour.sql
# Beğeni ve yanıtlar (0005): kendi kendini denetler, bir beklenti tutmazsa betik hata koduyla biter.
psql -v ON_ERROR_STOP=1 -q -d catstanbul_test -f tests/20_comment_likes_replies.sql
