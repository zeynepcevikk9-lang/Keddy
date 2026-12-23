-- "Şimdi İstanbul'da" (0018). Kendi kendini denetler: bir beklenti tutmazsa durur; sonunda "tamam" yazar.
\set ON_ERROR_STOP 1
reset role;
create or replace function pg_temp.expect(label text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;

insert into auth.users values ('a1000000-0000-0000-0000-00000000000a'), ('b1000000-0000-0000-0000-00000000000b'), ('c1000000-0000-0000-0000-00000000000c');
insert into cats (id, name, area, lat, lng) values
  ('10000000-0000-0000-0000-000000000001', 'Yakın', 'Moda', 40.98, 29.02),
  ('10000000-0000-0000-0000-000000000002', 'Bugün', 'Moda', 40.98, 29.02),
  ('10000000-0000-0000-0000-000000000003', 'Tek', 'Moda', 40.98, 29.02),
  ('10000000-0000-0000-0000-000000000004', 'Şu an', 'Moda', 40.98, 29.02),
  ('10000000-0000-0000-0000-000000000005', 'Gizli', 'Moda', 40.98, 29.02),
  ('10000000-0000-0000-0000-000000000006', 'Eski', 'Moda', 40.98, 29.02);
-- Her kediyi A bir hafta önce görmüş (Tek hariç); B'nin görmeleri yeni.
insert into sightings (cat_id, user_id, lat, lng, created_at)
select id, 'a1000000-0000-0000-0000-00000000000a', 40.98, 29.02, now() - interval '7 days' from cats where name <> 'Tek';
insert into sightings (cat_id, user_id, lat, lng, created_at) values
  ('10000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-00000000000b', 40.98, 29.02, now() - interval '1 hour'),
  ('10000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-00000000000b', 40.98, 29.02, now() - interval '10 hours'),
  ('10000000-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-00000000000b', 40.98, 29.02, now() - interval '1 hour'),
  ('10000000-0000-0000-0000-000000000004', 'b1000000-0000-0000-0000-00000000000b', 40.98, 29.02, now() - interval '5 minutes'),
  ('10000000-0000-0000-0000-000000000005', 'b1000000-0000-0000-0000-00000000000b', 40.98, 29.02, now() - interval '1 hour'),
  ('10000000-0000-0000-0000-000000000006', 'b1000000-0000-0000-0000-00000000000b', 40.98, 29.02, now() - interval '30 hours');
update cats set hidden = true where name = 'Gizli';

create temp view result as
  select string_agg(right(cat_id::text, 1) || '=' || bucket, ',' order by cat_id) as r from recent_activity(5);
grant select on result to anon, authenticated;

select pg_temp.expect('tek kişilik, şu anki, gizli ve eski kediler yok', (select r from result), '1=soon,2=today');
select pg_temp.expect('sınır', (select count(*)::text from recent_activity(1)), '1');
select set_config('request.jwt.claims', '{"sub":"b1000000-0000-0000-0000-00000000000b"}', false),
       set_config('request.jwt.claim.sub', 'b1000000-0000-0000-0000-00000000000b', false);
select pg_temp.expect('kendi görmelerim listelenmez', (select count(*)::text from recent_activity(5)), '0');
set role anon;
select pg_temp.expect('anon çağırabilir', (select (count(*) >= 0)::text from recent_activity(5)), 'true');
reset role;
\echo tamam
