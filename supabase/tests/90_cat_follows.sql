-- Kedi takibi (0014). Kendi kendini denetler: bir beklenti tutmazsa durur; sonunda "tamam" yazar.
\set ON_ERROR_STOP 1
reset role;
create or replace function pg_temp.expect(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;
create or replace function pg_temp.as_user(who uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', who::text, false), set_config('request.jwt.claims', '{}', false), null::void
$$;
create or replace function pg_temp.fails(label text, q text, want text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    if sqlerrm like '%' || want || '%' then raise notice 'ok: % (%)', label, sqlerrm; return; end if;
    raise exception 'BEKLENTI TUTMADI: % (beklenen hata %, gelen %)', label, want, sqlerrm;
  end;
  raise exception 'BEKLENTI TUTMADI: % (hata bekleniyordu)', label;
end $$;

insert into auth.users (id) values ('a2000000-0000-0000-0000-00000000000a'), ('b2000000-0000-0000-0000-00000000000b'), ('c2000000-0000-0000-0000-00000000000c');
insert into cats (id, name, area, lat, lng) values
  ('9a000000-0000-0000-0000-00000000009a', 'Pamuk', 'Kadıköy', 40.99, 29.03),
  ('5c000000-0000-0000-0000-00000000005c', 'Şükrü', 'Üsküdar', 41.02, 29.01),
  ('d0000000-0000-0000-0000-0000000000d0', 'Pamuk 2', 'Kadıköy', 40.99, 29.03),
  ('61000000-0000-0000-0000-000000000061', 'Gizli', 'Fatih', 41.01, 28.97);
update cats set hidden = true where id = '61000000-0000-0000-0000-000000000061';

-- A, Pamuk'u ve Şükrü'yü takip eder
set role authenticated;
select pg_temp.as_user('a2000000-0000-0000-0000-00000000000a');
insert into cat_follows (cat_id) values ('9a000000-0000-0000-0000-00000000009a');
-- istemci eski bir zaman yazamaz
insert into cat_follows (cat_id, created_at, seen_at) values ('5c000000-0000-0000-0000-00000000005c', now() - interval '1 year', now() - interval '1 year');
select pg_temp.expect('takip zamanı sunucuda', (select count(*) from cat_follows where created_at < now() - interval '1 minute'), 0);
select pg_temp.fails('gizli kedi takip edilemez', $$insert into cat_follows (cat_id) values ('61000000-0000-0000-0000-000000000061')$$, 'keddy:cat_gone');
select pg_temp.fails('başkası adına takip edilemez', $$insert into cat_follows (user_id, cat_id) values ('b2000000-0000-0000-0000-00000000000b', 'd0000000-0000-0000-0000-0000000000d0')$$, 'row-level security');
select pg_temp.expect('A iki kedi takip ediyor', (select count(*) from followed_cats()), 2);
select pg_temp.expect('henüz haber yok', (select sum(fresh) from followed_cats()), 0);
select pg_temp.expect('henüz görülme yok', (select count(last_seen) from followed_cats()), 0);

-- B takip listesini göremez
select pg_temp.as_user('b2000000-0000-0000-0000-00000000000b');
select pg_temp.expect('B, A''nın takiplerini görmez', (select count(*) from cat_follows), 0);
select pg_temp.expect('B''nin followed_cats boş', (select count(*) from followed_cats()), 0);
reset role;
set role anon;
select pg_temp.fails('anon çağıramaz', 'select * from followed_cats()', 'permission denied');
select pg_temp.fails('anon tabloyu okuyamaz', 'select * from cat_follows', 'permission denied');
reset role;

-- Takibi iki saat öncesine al (yalnızca deneme için tetikleyiciyi kapatarak)
alter table cat_follows disable trigger cat_follows_seen;
update cat_follows set created_at = now() - interval '2 hours', seen_at = now() - interval '2 hours';
alter table cat_follows enable trigger cat_follows_seen;

-- Takipten sonra: B Pamuk'u iki kez görür, C "şu an burada" der, A kendisi görür (sayılmaz),
-- C etiketsiz yorum yazar (sayılmaz)
insert into sightings (cat_id, user_id, lat, lng, created_at) values
  ('9a000000-0000-0000-0000-00000000009a', 'b2000000-0000-0000-0000-00000000000b', 40.99, 29.03, now() - interval '50 minutes'),
  ('9a000000-0000-0000-0000-00000000009a', 'b2000000-0000-0000-0000-00000000000b', 40.99, 29.03, now() - interval '40 minutes'),
  ('9a000000-0000-0000-0000-00000000009a', 'a2000000-0000-0000-0000-00000000000a', 40.99, 29.03, now() - interval '30 minutes');
insert into comments (cat_id, user_id, body, tags, created_at) values
  ('9a000000-0000-0000-0000-00000000009a', 'c2000000-0000-0000-0000-00000000000c', '', array['here_now'], now() - interval '20 minutes'),
  ('5c000000-0000-0000-0000-00000000005c', 'c2000000-0000-0000-0000-00000000000c', 'tatlı', '{}', now() - interval '20 minutes');

set role authenticated;
select pg_temp.as_user('a2000000-0000-0000-0000-00000000000a');
select pg_temp.expect('Pamuk: 2 farklı kişi (kendisi hariç)', (select fresh from followed_cats() where cat_id = '9a000000-0000-0000-0000-00000000009a'), 2);
select pg_temp.expect('Şükrü: etiketsiz yorum sayılmaz', (select fresh from followed_cats() where cat_id = '5c000000-0000-0000-0000-00000000005c'), 0);
select pg_temp.expect('Pamuk son görülme saate yuvarlanmış',
  (select (last_seen = date_trunc('hour', last_seen))::int from followed_cats() where cat_id = '9a000000-0000-0000-0000-00000000009a'), 1);

-- Kartı açınca (seen_at) haberler sıfırlanır; geriye ya da geleceğe alınamaz
update cat_follows set seen_at = now() + interval '1 minute' where cat_id = '9a000000-0000-0000-0000-00000000009a';
select pg_temp.expect('gelecek zaman şimdiye çekilir', (select (seen_at <= now())::int from cat_follows where cat_id = '9a000000-0000-0000-0000-00000000009a'), 1);
select pg_temp.expect('bakıştan sonra haber yok', (select fresh from followed_cats() where cat_id = '9a000000-0000-0000-0000-00000000009a'), 0);
update cat_follows set seen_at = now() - interval '1 day' where cat_id = '9a000000-0000-0000-0000-00000000009a';
select pg_temp.expect('geri çekilemez', (select fresh from followed_cats() where cat_id = '9a000000-0000-0000-0000-00000000009a'), 0);
select pg_temp.fails('takip zamanı değiştirilemez', $$update cat_follows set created_at = now() - interval '1 year'$$, 'permission denied');

-- Takibi bırakmak
delete from cat_follows where cat_id = '5c000000-0000-0000-0000-00000000005c';
select pg_temp.expect('takip bırakıldı', (select count(*) from followed_cats()), 1);

-- Çift kayıt birleşince takip yaşayan kayda taşınır
select pg_temp.as_user('b2000000-0000-0000-0000-00000000000b');
insert into cat_follows (cat_id) values ('d0000000-0000-0000-0000-0000000000d0');
reset role;
select merge_cats('d0000000-0000-0000-0000-0000000000d0', '9a000000-0000-0000-0000-00000000009a');
select pg_temp.expect('B''nin takibi Pamuk''a taşındı', (select count(*) from cat_follows where user_id = 'b2000000-0000-0000-0000-00000000000b' and cat_id = '9a000000-0000-0000-0000-00000000009a'), 1);
select pg_temp.expect('eski kayıtta takip kalmadı', (select count(*) from cat_follows where cat_id = 'd0000000-0000-0000-0000-0000000000d0'), 0);

-- 200 sınırı
insert into cats (id, name, area, lat, lng)
  select ('e0000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'K' || i, 'Fatih', 41.01, 28.97 from generate_series(1, 201) i;
set role authenticated;
select pg_temp.as_user('c2000000-0000-0000-0000-00000000000c');
insert into cat_follows (cat_id) select ('e0000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid from generate_series(1, 200) i;
select pg_temp.fails('201. takip reddedilir', $$insert into cat_follows (cat_id) values ('e0000000-0000-0000-0000-000000000201')$$, 'keddy:follow_limit');
reset role;

-- Hesap silinince takipler de silinir
delete from auth.users where id = 'c2000000-0000-0000-0000-00000000000c';
select pg_temp.expect('silinen hesabın takipleri gitti', (select count(*) from cat_follows where user_id = 'c2000000-0000-0000-0000-00000000000c'), 0);
\echo tamam
