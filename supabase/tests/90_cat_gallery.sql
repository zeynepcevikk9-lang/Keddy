-- Kedi galerisi (0015). Kendi kendini denetler: bir beklenti tutmazsa durur; sonunda "tamam" yazar.
\set ON_ERROR_STOP 1
reset role;
create or replace function pg_temp.expect(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;
create or replace function pg_temp.expect_text(label text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;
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

-- A: ilk bulan, B ve C başka görenler, D yalnızca bakan, G misafir
insert into auth.users (id) values
  ('a1000000-0000-0000-0000-00000000000a'), ('b1000000-0000-0000-0000-00000000000b'),
  ('c1000000-0000-0000-0000-00000000000c'), ('d1000000-0000-0000-0000-00000000000d'),
  ('91000000-0000-0000-0000-000000000009');
insert into cats (id, name, area, lat, lng, first_discoverer, photo_path) values
  ('5c000000-0000-0000-0000-00000000005c', 'Şükrü', 'Üsküdar', 41.02, 29.01, 'a1000000-0000-0000-0000-00000000000a', 'a1000000-0000-0000-0000-00000000000a/kapak.jpg'),
  ('61000000-0000-0000-0000-000000000061', 'Gizli', 'Fatih', 41.01, 28.97, 'a1000000-0000-0000-0000-00000000000a', 'a1000000-0000-0000-0000-00000000000a/gizli.jpg');
update cats set photo_path = 'a1000000-0000-0000-0000-00000000000a/kapak.jpg' where id = '5c000000-0000-0000-0000-00000000005c';

-- A: kapak (10 gün önce) + 5 fotoğraf daha; B: 2 fotoğraf (b2 en yeni); C: 1 fotoğraf (en yeni); D: fotoğrafsız görme
insert into sightings (id, cat_id, user_id, lat, lng, photo_path, created_at) values
  ('a0000000-0000-0000-0000-0000000000a0', '5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 41.02, 29.01, 'a1000000-0000-0000-0000-00000000000a/kapak.jpg', now() - interval '10 days'),
  ('a0000000-0000-0000-0000-0000000000a1', '5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 41.02, 29.01, 'a1000000-0000-0000-0000-00000000000a/1.jpg', now() - interval '9 days'),
  ('a0000000-0000-0000-0000-0000000000a2', '5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 41.02, 29.01, 'a1000000-0000-0000-0000-00000000000a/2.jpg', now() - interval '8 days'),
  ('a0000000-0000-0000-0000-0000000000a3', '5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 41.02, 29.01, 'a1000000-0000-0000-0000-00000000000a/3.jpg', now() - interval '7 days'),
  ('a0000000-0000-0000-0000-0000000000a4', '5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 41.02, 29.01, 'a1000000-0000-0000-0000-00000000000a/4.jpg', now() - interval '6 days'),
  ('a0000000-0000-0000-0000-0000000000a5', '5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 41.02, 29.01, 'a1000000-0000-0000-0000-00000000000a/5.jpg', now() - interval '5 days'),
  ('b0000000-0000-0000-0000-0000000000b1', '5c000000-0000-0000-0000-00000000005c', 'b1000000-0000-0000-0000-00000000000b', 41.02, 29.01, 'b1000000-0000-0000-0000-00000000000b/1.jpg', now() - interval '3 days'),
  ('b0000000-0000-0000-0000-0000000000b2', '5c000000-0000-0000-0000-00000000005c', 'b1000000-0000-0000-0000-00000000000b', 41.02, 29.01, 'b1000000-0000-0000-0000-00000000000b/2.jpg', now() - interval '2 days'),
  ('c0000000-0000-0000-0000-0000000000c1', '5c000000-0000-0000-0000-00000000005c', 'c1000000-0000-0000-0000-00000000000c', 41.02, 29.01, 'c1000000-0000-0000-0000-00000000000c/1.jpg', now() - interval '1 day'),
  ('d0000000-0000-0000-0000-0000000000d1', '5c000000-0000-0000-0000-00000000005c', 'd1000000-0000-0000-0000-00000000000d', 41.02, 29.01, null, now()),
  ('a0000000-0000-0000-0000-0000000000a9', '61000000-0000-0000-0000-000000000061', 'a1000000-0000-0000-0000-00000000000a', 41.01, 28.97, 'a1000000-0000-0000-0000-00000000000a/gizli.jpg', now());
update cats set hidden = true where id = '61000000-0000-0000-0000-000000000061';

select pg_temp.expect('yeni görmeler galeride görünür başlar', (select count(*) from sightings where gallery_hidden), 0);

-- Giriş yapmamış ziyaretçi galeriyi çağıramaz (uygulama her zaman en az misafir oturumu açar)
set role anon;
select pg_temp.expect_error('anon galeriyi çağıramaz', $q$select * from cat_gallery('5c000000-0000-0000-0000-00000000005c')$q$, 'permission denied');
reset role;

set role authenticated;
-- D (yalnızca bakan): A'dan kapak + 3, B'den 2, C'den 1 = 7; ilk kare kapak
select pg_temp.login('d1000000-0000-0000-0000-00000000000d', false);
select pg_temp.expect('D: 7 fotoğraf (kişi başı en çok 4)', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c')), 7);
select pg_temp.expect('D: A''dan en çok 4', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where photo_path like 'a1%'), 4);
select pg_temp.expect_text('ilk kare kapak', (select photo_path from cat_gallery('5c000000-0000-0000-0000-00000000005c') limit 1), 'a1000000-0000-0000-0000-00000000000a/kapak.jpg');
select pg_temp.expect('kapak işaretli', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where is_cover), 1);
select pg_temp.expect_text('kapaktan sonra en yeni (C)', (select photo_path from cat_gallery('5c000000-0000-0000-0000-00000000005c') offset 1 limit 1), 'c1000000-0000-0000-0000-00000000000c/1.jpg');
select pg_temp.expect('D''nin fotoğrafı yok, hiçbiri onun değil', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where mine), 0);
select pg_temp.expect('fotoğrafsız görme listelenmez', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where photo_path is null), 0);
select pg_temp.expect('gizlenmiş kedinin galerisi boş', (select count(*) from cat_gallery('61000000-0000-0000-0000-000000000061')), 0);
select pg_temp.expect('sınır uygulanır', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c', 2)), 2);
select pg_temp.expect('görmeler tablosu yine yalnızca sahibine açık', (select count(*) from sightings where user_id <> 'd1000000-0000-0000-0000-00000000000d'), 0);
select pg_temp.expect_error('D başkasının görmesini değiştiremez', $q$update sightings set gallery_hidden = true$q$, 'permission denied');

-- A kendi galerisinde 6 fotoğrafının hepsini görür (4 sınırı kendine uygulanmaz)
select pg_temp.login('a1000000-0000-0000-0000-00000000000a', false);
select pg_temp.expect('A kendi 6 fotoğrafını görür', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where mine), 6);

-- B kendi fotoğrafını gizler; A'nınkini gizleyemez
select pg_temp.login('b1000000-0000-0000-0000-00000000000b', false);
select pg_temp.expect('B b2''yi gizler', (select set_photo_hidden('b0000000-0000-0000-0000-0000000000b2', true)::int), 1);
select pg_temp.expect_error('B A''nın fotoğrafını gizleyemez', $q$select set_photo_hidden('a0000000-0000-0000-0000-0000000000a1', true)$q$, 'keddy:not_yours');
select pg_temp.expect('B gizlediğini yine görür (gizli işaretiyle)', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where mine and hidden), 1);
select pg_temp.login('d1000000-0000-0000-0000-00000000000d', false);
select pg_temp.expect('D artık b2''yi görmez', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where photo_path = 'b1000000-0000-0000-0000-00000000000b/2.jpg'), 0);

-- Bildirim: misafir bildiremez, kendi fotoğrafını bildiremez, iki kez bildiremez; 3 kişide kalkar
select pg_temp.login('91000000-0000-0000-0000-000000000009', true);
select pg_temp.expect_error('misafir bildiremez', $q$select report_photo('c0000000-0000-0000-0000-0000000000c1')$q$, 'keddy:need_account');
select pg_temp.login('c1000000-0000-0000-0000-00000000000c', false);
select pg_temp.expect_error('kendi fotoğrafını bildiremez', $q$select report_photo('c0000000-0000-0000-0000-0000000000c1')$q$, 'keddy:not_yours');
select pg_temp.login('d1000000-0000-0000-0000-00000000000d', false);
select pg_temp.expect_text('D bildirir', (select report_photo('c0000000-0000-0000-0000-0000000000c1')), 'recorded');
select pg_temp.expect_error('iki kez bildiremez', $q$select report_photo('c0000000-0000-0000-0000-0000000000c1')$q$, 'keddy:already_reported');
select pg_temp.expect_error('bildirim tablosu doğrudan okunmaz', $q$select * from photo_reports$q$, 'permission denied');
select pg_temp.login('b1000000-0000-0000-0000-00000000000b', false);
select pg_temp.expect_text('B bildirir', (select report_photo('c0000000-0000-0000-0000-0000000000c1')), 'recorded');
select pg_temp.expect('2 bildirimde hâlâ görünür', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where photo_path like 'c1%'), 1);
select pg_temp.login('a1000000-0000-0000-0000-00000000000a', false);
select pg_temp.expect_text('A bildirir: 3. kişi, kalkar', (select report_photo('c0000000-0000-0000-0000-0000000000c1')), 'hidden');
select pg_temp.expect('bildirilen fotoğraf galeriden kalktı', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where photo_path like 'c1%'), 0);
select pg_temp.login('c1000000-0000-0000-0000-00000000000c', false);
select pg_temp.expect('sahibi de artık listede görür (yönetmek için)', (select count(*) from cat_gallery('5c000000-0000-0000-0000-00000000005c') where mine), 1);
select pg_temp.expect_error('gizlenmiş kedideki fotoğraf bildirilemez', $q$select report_photo('a0000000-0000-0000-0000-0000000000a9')$q$, 'keddy:cat_gone');

-- A hesabını siler: kapak yalnızca görünür ve bildirilmemiş bir fotoğrafa geçer
-- (C'nin bildirilen ve B'nin gizlediği daha yeni fotoğrafları atlanır → B'nin b1'i)
select pg_temp.login('a1000000-0000-0000-0000-00000000000a', false);
select delete_my_account(true);
reset role;
select pg_temp.expect_text('yeni kapak görünür bir fotoğraf', (select photo_path from cats where id = '5c000000-0000-0000-0000-00000000005c'), 'b1000000-0000-0000-0000-00000000000b/1.jpg');
select pg_temp.expect('A''nın görmeleri ve bildirimleri silindi', (select count(*) from photo_reports where reporter = 'a1000000-0000-0000-0000-00000000000a'), 0);
set role authenticated;
select pg_temp.login('d1000000-0000-0000-0000-00000000000d', false);
select pg_temp.expect_text('yeni kapak galeride ilk kare', (select photo_path from cat_gallery('5c000000-0000-0000-0000-00000000005c') limit 1), 'b1000000-0000-0000-0000-00000000000b/1.jpg');
reset role;
\echo tamam
