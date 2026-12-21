-- Kendi kedi fotoğraflarını listeleme kuralı (0013). Kendi kendini denetler.
\set ON_ERROR_STOP 1
reset role;
create or replace function pg_temp.expect(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;
insert into storage.objects (bucket_id, name) values
  ('cat-photos', 'a0000000-0000-0000-0000-000000000001/x.jpg'),
  ('cat-photos', 'b0000000-0000-0000-0000-000000000002/y.jpg');
set role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-000000000001', false);
select pg_temp.expect('A kendi fotoğrafını görür', (select count(*) from storage.objects where bucket_id = 'cat-photos' and name like 'a0000000%'), 1);
select pg_temp.expect('A başkasının klasörünü listeleyemez', (select count(*) from storage.objects where bucket_id = 'cat-photos' and name like 'b0000000%'), 0);
reset role;
\echo tamam
