-- Popüler kediler (0012). Kendi kendini denetler: bir beklenti tutmazsa durur; sonunda "tamam" yazar.
\set ON_ERROR_STOP 1
reset role;
create or replace function pg_temp.expect(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;

insert into auth.users values ('a1000000-0000-0000-0000-00000000000a'), ('b1000000-0000-0000-0000-00000000000b'), ('c1000000-0000-0000-0000-00000000000c');
-- Üç kedi: Şükrü (bu hafta çok konuşulan), Pamuk (geçen ay konuşulan), Gizli (gizlenmiş)
insert into cats (id, name, area, lat, lng) values
  ('5c000000-0000-0000-0000-00000000005c', 'Şükrü', 'Üsküdar', 41.02, 29.01),
  ('9a000000-0000-0000-0000-00000000009a', 'Pamuk', 'Kadıköy', 40.99, 29.03),
  ('61000000-0000-0000-0000-000000000061', 'Gizli', 'Fatih', 41.01, 28.97);

-- Bu hafta: A, Şükrü'ye aynı gün 5 yorum (en çok 3'ü sayılır), B 1 yorum; B, A'nın yorumunu beğenir, A kendi yorumunu beğenir (sayılmaz)
insert into comments (id, cat_id, user_id, body, created_at)
select gen_random_uuid(), '5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 'miyav ' || i, now() - interval '1 hour'
from generate_series(1, 5) i;
insert into comments (id, cat_id, user_id, body, created_at) values
  ('c0000000-0000-0000-0000-0000000000c1', '5c000000-0000-0000-0000-00000000005c', 'b1000000-0000-0000-0000-00000000000b', 'ne tatlı', now() - interval '2 hours');
insert into comment_likes (comment_id, user_id)
select id, 'b1000000-0000-0000-0000-00000000000b' from comments where user_id = 'a1000000-0000-0000-0000-00000000000a' limit 1;
insert into comment_likes (comment_id, user_id)
select id, 'a1000000-0000-0000-0000-00000000000a' from comments where user_id = 'a1000000-0000-0000-0000-00000000000a' limit 1;
insert into sightings (cat_id, user_id, lat, lng, created_at) values
  ('5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 41.02, 29.01, now() - interval '1 day'),
  ('5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 41.02, 29.01, now() - interval '1 day');

-- 20 gün önce: Pamuk'a 3 kişi yorum yazdı, 3 kişi gördü
insert into comments (cat_id, user_id, body, created_at) values
  ('9a000000-0000-0000-0000-00000000009a', 'a1000000-0000-0000-0000-00000000000a', 'a', now() - interval '20 days'),
  ('9a000000-0000-0000-0000-00000000009a', 'b1000000-0000-0000-0000-00000000000b', 'b', now() - interval '20 days'),
  ('9a000000-0000-0000-0000-00000000009a', 'c1000000-0000-0000-0000-00000000000c', 'c', now() - interval '20 days');
insert into sightings (cat_id, user_id, lat, lng, created_at) values
  ('9a000000-0000-0000-0000-00000000009a', 'a1000000-0000-0000-0000-00000000000a', 40.99, 29.03, now() - interval '20 days'),
  ('9a000000-0000-0000-0000-00000000009a', 'b1000000-0000-0000-0000-00000000000b', 40.99, 29.03, now() - interval '20 days'),
  ('9a000000-0000-0000-0000-00000000009a', 'c1000000-0000-0000-0000-00000000000c', 40.99, 29.03, now() - interval '19 days');

-- Gizlenmiş kedi ne kadar konuşulsa da listelenmez
insert into comments (cat_id, user_id, body, created_at)
select '61000000-0000-0000-0000-000000000061', u, 'x', now() from (values ('a1000000-0000-0000-0000-00000000000a'::uuid), ('b1000000-0000-0000-0000-00000000000b'::uuid), ('c1000000-0000-0000-0000-00000000000c'::uuid)) v(u);
update cats set hidden = true where id = '61000000-0000-0000-0000-000000000061';

-- Giriş yapmamış (anon) da çağırabilir; yalnızca sayı döner
set role anon;
select pg_temp.expect('hafta: yalnızca Şükrü', (select count(*) from popular_cats(7, 5)), 1);
select pg_temp.expect('hafta: yorumlar (5 → 3 sayılır, +1)', (select comments from popular_cats(7, 5) where cat_id = '5c000000-0000-0000-0000-00000000005c'), 4);
select pg_temp.expect('hafta: kişi', (select people from popular_cats(7, 5) where cat_id = '5c000000-0000-0000-0000-00000000005c'), 2);
select pg_temp.expect('hafta: kendi beğenisi sayılmaz', (select likes from popular_cats(7, 5) where cat_id = '5c000000-0000-0000-0000-00000000005c'), 1);
select pg_temp.expect('hafta: aynı gün iki görme tek', (select sightings from popular_cats(7, 5) where cat_id = '5c000000-0000-0000-0000-00000000005c'), 1);
-- Şükrü: 4*2 + 2*3 + 1 + 1*2 = 17; Pamuk (30 gün): 3*2 + 3*3 + 0 + 3*2 = 21
select pg_temp.expect('Şükrü puanı', (select score from popular_cats(7, 5) where cat_id = '5c000000-0000-0000-0000-00000000005c'), 17);
select pg_temp.expect('ay: iki kedi, gizli yok', (select count(*) from popular_cats(30, 5)), 2);
select pg_temp.expect('ay: birinci Pamuk', (select (cat_id = '9a000000-0000-0000-0000-00000000009a')::int from popular_cats(30, 1)), 1);
select pg_temp.expect('sınır 20''yi geçmez', (select count(*) from popular_cats(30, 1000)), 2);
reset role;
\echo tamam
