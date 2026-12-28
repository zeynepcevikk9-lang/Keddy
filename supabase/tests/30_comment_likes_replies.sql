-- Beğeni ve yanıt kuralları (0006). Bu dosya kendi kendini denetler: bir beklenti tutmazsa
-- "BEKLENTI TUTMADI" hatasıyla durur; sonunda "tamam" yazar.
-- A: kediyi görmüş hesaplı, B: görmemiş hesaplı (sonra görür), G: misafir, Z: sınır denemesi için hesaplı.
\set ON_ERROR_STOP 1
reset role;

create or replace function pg_temp.expect(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;
-- Verilen SQL hata vermeli; hata metni "pattern"i içermeli.
create or replace function pg_temp.expect_error(label text, q text, pattern text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    if sqlerrm not like '%' || pattern || '%' then
      raise exception 'BEKLENTI TUTMADI: % (beklenen hata "%", gelen "%")', label, pattern, sqlerrm;
    end if;
    raise notice 'ok (reddedildi): %', label;
    return;
  end;
  raise exception 'BEKLENTI TUTMADI: % (hata bekleniyordu)', label;
end $$;
create or replace function pg_temp.login(uid text, anon boolean) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid, false), set_config('request.jwt.claims', json_build_object('is_anonymous', anon)::text, false);
$$;

insert into auth.users values ('a0000000-0000-0000-0000-000000000001'), ('b0000000-0000-0000-0000-000000000002'),
  ('90000000-0000-0000-0000-000000000009'), ('20000000-0000-0000-0000-00000000000f');

set role authenticated;
-- A kediyi ekler, görür, yorum yazar
select pg_temp.login('a0000000-0000-0000-0000-000000000001', false);
insert into cats (id, name, area, lat, lng) values ('c0000000-0000-0000-0000-00000000000c', 'Tarçın', 'Kadıköy', 40.99, 29.03);
insert into sightings (cat_id, lat, lng) values ('c0000000-0000-0000-0000-00000000000c', 40.99, 29.03);
insert into comments (id, cat_id, body) values ('11111111-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-00000000000c', 'Bugün çok neşeli');

-- Yanıt (tek seviye) ve yanıta yanıt
insert into comments (id, cat_id, body, parent_id) values ('11111111-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-00000000000c', '@a evet', '11111111-0000-0000-0000-000000000001');
select pg_temp.expect('A yanıt yazar', (select count(*) from comments_public where parent_id = '11111111-0000-0000-0000-000000000001'), 1);
select pg_temp.expect_error('yanıta yanıt verilmez',
  $q$insert into comments (cat_id, body, parent_id) values ('c0000000-0000-0000-0000-00000000000c', 'derin', '11111111-0000-0000-0000-000000000002')$q$, 'reply_depth');

-- Beğeni: tekil
insert into comment_likes (comment_id) values ('11111111-0000-0000-0000-000000000001');
select pg_temp.expect_error('aynı yorum iki kez beğenilmez',
  $q$insert into comment_likes (comment_id) values ('11111111-0000-0000-0000-000000000001')$q$, 'duplicate key');
insert into comment_likes (comment_id) values ('11111111-0000-0000-0000-000000000001') on conflict do nothing;
select pg_temp.expect('beğeni sayısı 1', (select like_count from comments_public where id = '11111111-0000-0000-0000-000000000001'), 1);
select pg_temp.expect('A beğendi', (select liked_by_me::int from comments_public where id = '11111111-0000-0000-0000-000000000001'), 1);
select pg_temp.expect_error('başkası adına beğeni yazılmaz',
  $q$insert into comment_likes (comment_id, user_id) values ('11111111-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002')$q$, 'row-level security');

-- B kediyi görmemiş: 0011'den beri hesaplı herkes okur, beğenir ve yanıtlar
select pg_temp.login('b0000000-0000-0000-0000-000000000002', false);
select pg_temp.expect('görmemiş B yorumları görür', (select count(*) from comments_public), 2);
select pg_temp.expect('görmemiş B beğenileri görür', (select count(*) from comment_likes), 1);
insert into comment_likes (comment_id) values ('11111111-0000-0000-0000-000000000001');
select pg_temp.expect('görmemiş B beğenir', (select like_count from comments_public where id = '11111111-0000-0000-0000-000000000001'), 2);
delete from comment_likes where user_id = 'b0000000-0000-0000-0000-000000000002';
insert into comments (id, cat_id, body, parent_id) values ('11111111-0000-0000-0000-0000000000b0', 'c0000000-0000-0000-0000-00000000000c', 'merhaba', '11111111-0000-0000-0000-000000000001');
select pg_temp.expect('görmemiş B yanıt yazar', (select count(*) from comments_public where parent_id = '11111111-0000-0000-0000-000000000001'), 2);
delete from comments where id = '11111111-0000-0000-0000-0000000000b0';
select pg_temp.expect_error('olmayan yoruma beğeni yazılmaz',
  $q$insert into comment_likes (comment_id) values ('11111111-0000-0000-0000-0000000000ff')$q$, '');

-- B kediyi görünce okur, beğenir; A'nın beğenisini silemez
insert into sightings (cat_id, lat, lng) values ('c0000000-0000-0000-0000-00000000000c', 40.99, 29.03);
select pg_temp.expect('B görünce yorumları okur', (select count(*) from comments_public), 2);
select pg_temp.expect('B, A''nın beğenisini görür ama kendisi beğenmemiş', (select liked_by_me::int from comments_public where id = '11111111-0000-0000-0000-000000000001'), 0);
insert into comment_likes (comment_id) values ('11111111-0000-0000-0000-000000000001');
select pg_temp.expect('beğeni sayısı 2', (select like_count from comments_public where id = '11111111-0000-0000-0000-000000000001'), 2);
delete from comment_likes where user_id = 'a0000000-0000-0000-0000-000000000001';
select pg_temp.expect('B başkasının beğenisini silemez', (select like_count from comments_public where id = '11111111-0000-0000-0000-000000000001'), 2);
delete from comments where id = '11111111-0000-0000-0000-000000000001';
select pg_temp.expect('B başkasının yorumunu silemez', (select count(*) from comments_public), 2);
-- B yanıtını başka kedinin yorumuna bağlayamaz
reset role;
insert into cats (id, name, area, lat, lng) values ('d0000000-0000-0000-0000-00000000000d', 'Duman', 'Kadıköy', 40.99, 29.03);
insert into sightings (cat_id, user_id, lat, lng) values ('d0000000-0000-0000-0000-00000000000d', 'b0000000-0000-0000-0000-000000000002', 40.99, 29.03);
set role authenticated;
select pg_temp.expect_error('yanıt başka kedinin yorumuna bağlanmaz',
  $q$insert into comments (cat_id, body, parent_id) values ('d0000000-0000-0000-0000-00000000000d', 'x', '11111111-0000-0000-0000-000000000001')$q$, 'parent_other_cat');
-- B beğenisini geri alır
delete from comment_likes where comment_id = '11111111-0000-0000-0000-000000000001' and user_id = 'b0000000-0000-0000-0000-000000000002';
select pg_temp.expect('B beğeniyi geri alır', (select like_count from comments_public where id = '11111111-0000-0000-0000-000000000001'), 1);

-- Misafir G kediyi görse de beğenemez ve yanıt yazamaz, ama okuyabilir
-- 0021'den önce kedi görmüş misafir
select pg_temp.login('90000000-0000-0000-0000-000000000009', false);
insert into sightings (cat_id, lat, lng) values ('c0000000-0000-0000-0000-00000000000c', 40.99, 29.03);
select pg_temp.login('90000000-0000-0000-0000-000000000009', true);
select pg_temp.expect('misafir okur', (select count(*) from comments_public where cat_id = 'c0000000-0000-0000-0000-00000000000c'), 2);
select pg_temp.expect_error('misafir beğenemez',
  $q$insert into comment_likes (comment_id) values ('11111111-0000-0000-0000-000000000001')$q$, 'row-level security');
select pg_temp.expect_error('misafir yanıt yazamaz',
  $q$insert into comments (cat_id, body, parent_id) values ('c0000000-0000-0000-0000-00000000000c', 'x', '11111111-0000-0000-0000-000000000001')$q$, 'row-level security');

-- Kötüye kullanım sınırı: 10 dakikada 15 yorum
select pg_temp.login('20000000-0000-0000-0000-00000000000f', false);
insert into sightings (cat_id, lat, lng) values ('c0000000-0000-0000-0000-00000000000c', 40.99, 29.03);
insert into comments (cat_id, body) select 'c0000000-0000-0000-0000-00000000000c', 'y' || g from generate_series(1, 15) g;
select pg_temp.expect_error('16. yorum sınırda durur',
  $q$insert into comments (cat_id, body) values ('c0000000-0000-0000-0000-00000000000c', 'fazla')$q$, 'rate_limited');

-- Ana yorum silinince yanıtları ve beğenileri de silinir
select pg_temp.login('a0000000-0000-0000-0000-000000000001', false);
delete from comments where id = '11111111-0000-0000-0000-000000000001';
reset role;
select pg_temp.expect('yanıt da silindi', (select count(*) from comments where id = '11111111-0000-0000-0000-000000000002'), 0);
select pg_temp.expect('beğeniler de silindi', (select count(*) from comment_likes), 0);

-- Kedi birleştirme (0005_cat_matching.sql kuruluysa): yorum ve yanıtları birlikte taşınır, bağ korunur
do $$
declare survivor uuid := 'e0000000-0000-0000-0000-00000000000e'; dup uuid := 'f0000000-0000-0000-0000-00000000000f';
begin
  if to_regprocedure('public.merge_cats(uuid,uuid)') is null then
    raise notice 'atlandı: merge_cats yok';
    return;
  end if;
  insert into cats (id, name, area, lat, lng) values (survivor, 'Asıl', 'Moda', 40.98, 29.03), (dup, 'Kopya', 'Moda', 40.98, 29.03);
  insert into sightings (cat_id, user_id, lat, lng) values (dup, 'a0000000-0000-0000-0000-000000000001', 40.98, 29.03);
  insert into comments (id, cat_id, user_id, body) values ('22222222-0000-0000-0000-000000000001', dup, 'a0000000-0000-0000-0000-000000000001', 'ana');
  insert into comments (id, cat_id, user_id, body, parent_id) values ('22222222-0000-0000-0000-000000000002', dup, 'a0000000-0000-0000-0000-000000000001', 'yanıt', '22222222-0000-0000-0000-000000000001');
  insert into comment_likes (comment_id, user_id) values ('22222222-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');
  perform public.merge_cats(dup, survivor);
  perform pg_temp.expect('birleştirmede yorum ve yanıt taşındı', (select count(*) from comments where cat_id = survivor), 2);
  perform pg_temp.expect('birleştirmede beğeni korundu', (select count(*) from comment_likes where comment_id = '22222222-0000-0000-0000-000000000001'), 1);
end $$;

-- Oturumsuz (anon) hiçbir şey göremez
set role anon;
select pg_temp.expect_error('anon görünümü okuyamaz', 'select count(*) from comments_public', 'permission denied');
select pg_temp.expect_error('anon beğenileri okuyamaz', 'select count(*) from comment_likes', 'permission denied');
reset role;
select 'tamam: beğeni ve yanıt kuralları' as sonuc;
