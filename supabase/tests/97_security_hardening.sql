-- Güvenlik sıkılaştırması (0019). Kendi kendini denetler.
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

-- Kullanıcı adları --------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-00000000000a', 'a@x.co', '{"username":"pamuk"}'),
  ('b0000000-0000-0000-0000-00000000000b', 'b@x.co', '{"username":"boncuk"}');
insert into auth.users (id, email) values ('c0000000-0000-0000-0000-00000000000c', null);
insert into auth.users (id, email, raw_user_meta_data, created_at) values
  ('d0000000-0000-0000-0000-00000000000d', 'd@x.co', '{"username":"taze1"}', now()),
  ('e0000000-0000-0000-0000-00000000000e', 'e@x.co', '{"username":"eski1"}', now() - interval '3 days'),
  ('f0000000-0000-0000-0000-00000000000f', 'f@x.co', '{"username":"eski2"}', now() - interval '3 days');
select pg_temp.expect_error('aynı ad, büyük harf', $$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'x@x.co', '{"username":"PAMUK"}')$$, 'profiles_username_key');
do $$
declare n text;
begin
  foreach n in array array['admin', 'Admin_1', 'adm1n', 'keddy', 'k3ddy', 'keddy_destek', 'resmi_keddy', 'orospu_x', 'siktir', 'destek'] loop -- username:blocked
    if not public.keddy_username_blocked(n) then raise exception 'BEKLENTI TUTMADI: % engellenmeli', n; end if;
    if public.username_available(n) then raise exception 'BEKLENTI TUTMADI: % boşta görünmemeli', n; end if;
  end loop;
  foreach n in array array['pamuk_avcisi', 'mk_34', 'moda_keddy', 'keddy_fan', 'helpful_cat', 'modacat', 'kedisever', 'mod3l', 'ali_oc'] loop -- username:ok
    if public.keddy_username_blocked(n) then raise exception 'BEKLENTI TUTMADI: % serbest olmalı', n; end if;
  end loop;
end $$;
select pg_temp.expect_error('doğrudan kayıtta da engelli', $$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'y@x.co', '{"username":"keddy_destek"}')$$, 'keddy:username_blocked');

-- Takma ad (kullanıcı adı olmayan hesap, ör. Google) -------------------------------------------------
select pg_temp.login('c0000000-0000-0000-0000-00000000000c', false);
set role authenticated;
select pg_temp.expect_error('takma ad @ ile başlayamaz', $$insert into profiles (id, nickname) values (auth.uid(), '@pamuk')$$, 'keddy:bad_nickname');
select pg_temp.expect_error('takma ad başkasının kullanıcı adı olamaz', $$insert into profiles (id, nickname) values (auth.uid(), 'Pamuk')$$, 'keddy:nickname_taken');
select pg_temp.expect_error('takma adda küfür', $$insert into profiles (id, nickname) values (auth.uid(), 'orospu')$$, 'keddy:bad_nickname');
insert into profiles (id, nickname) values (auth.uid(), ' Kedi  Dostu ');
select pg_temp.expect_text('temiz takma ad', (select nickname from profiles where id = auth.uid()), 'Kedi Dostu');

-- Fotoğraf yolu ve semt ----------------------------------------------
select pg_temp.expect_error('kediye başkasının fotoğrafı', $$insert into cats (name, area, lat, lng, photo_path) values ('X Kedi', 'Moda', 41, 29, 'a0000000-0000-0000-0000-00000000000a/gizli.jpg')$$, 'keddy:not_yours');
insert into cats (id, name, area, lat, lng, photo_path) values ('00000000-0000-0000-0000-0000000000c1', 'Sarı', 'orospu', 41.0, 29.0, 'c0000000-0000-0000-0000-00000000000c/kapak.jpg');
select pg_temp.expect('semtte küfür silinir', (select count(*) from cats where area is null), 1);
select pg_temp.expect_error('görmeye başkasının fotoğrafı', $$insert into sightings (cat_id, lat, lng, photo_path) values ('00000000-0000-0000-0000-0000000000c1', 41, 29, 'b0000000-0000-0000-0000-00000000000b/x.jpg')$$, 'keddy:not_yours');
insert into sightings (cat_id, lat, lng, photo_path) values ('00000000-0000-0000-0000-0000000000c1', 41, 29, 'c0000000-0000-0000-0000-00000000000c/kapak.jpg');

-- Yorum tarihi, boş yorum, sınır ------------------------------------
select pg_temp.login('a0000000-0000-0000-0000-00000000000a', false);
insert into comments (cat_id, body, tags, created_at) values ('00000000-0000-0000-0000-0000000000c1', '  selam  ', array['here_now', 'here_now', 'here_now'], '2020-01-01');
select pg_temp.expect('yorum zamanı sunucuda, metin kırpılır, etiket tekilleşir',
  (select count(*) from comments where created_at > now() - interval '1 minute' and body = 'selam' and tags = array['here_now']), 1);
select pg_temp.expect_error('yalnız boşluktan yorum', $$insert into comments (cat_id, body) values ('00000000-0000-0000-0000-0000000000c1', '   ')$$, 'comments_has_content');
select pg_temp.expect_error('geçmiş tarihle sınır aşılamaz', $$insert into comments (cat_id, body, created_at) select '00000000-0000-0000-0000-0000000000c1', 'x' || g, '2020-01-01' from generate_series(1, 20) g$$, 'rate_limited');

-- Bildirimler --------------------------------------------------------
select pg_temp.login('d0000000-0000-0000-0000-00000000000d', false);
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000c1', 41, 29);
select pg_temp.expect_error('yeni hesap kedi bildiremez', $$select report_cat('00000000-0000-0000-0000-0000000000c1', 'not_a_cat')$$, 'keddy:account_new');
select pg_temp.expect_error('yeni hesap yorum bildiremez', $$select report_comment((select id from comments limit 1))$$, 'keddy:account_new');
insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000c2', 'Yanlış', 'Moda', 41.0, 29.0);
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000c2', 41, 29);
select pg_temp.expect_text('yeni hesap kendi yanlış kaydını hemen düzeltir', report_cat('00000000-0000-0000-0000-0000000000c2', 'not_a_cat'), 'hidden');
select pg_temp.expect('gizli kedi tablodan da okunmaz', (select count(*) from cats where id = '00000000-0000-0000-0000-0000000000c2'), 0);
-- ilk bulan, başkasının da gördüğü kediyi tek başına gizleyemez
reset role;
insert into cats (id, name, area, lat, lng, first_discoverer) values ('00000000-0000-0000-0000-0000000000c3', 'Ortak', 'Moda', 41, 29, 'e0000000-0000-0000-0000-00000000000e');
update cats set first_discoverer = 'e0000000-0000-0000-0000-00000000000e' where id = '00000000-0000-0000-0000-0000000000c3';
insert into sightings (cat_id, user_id, lat, lng) values
  ('00000000-0000-0000-0000-0000000000c3', 'e0000000-0000-0000-0000-00000000000e', 41, 29),
  ('00000000-0000-0000-0000-0000000000c3', 'f0000000-0000-0000-0000-00000000000f', 41, 29);
select pg_temp.login('e0000000-0000-0000-0000-00000000000e', false);
set role authenticated;
select pg_temp.expect_text('ortak kediyi ilk bulan tek başına gizleyemez', report_cat('00000000-0000-0000-0000-0000000000c3', 'not_a_cat'), 'recorded');

-- Depo ----------------------------------------------------------------
reset role;
insert into comments (id, cat_id, user_id, body, photo_path) values
  ('00000000-0000-0000-0000-00000000c0a1', '00000000-0000-0000-0000-0000000000c1', 'b0000000-0000-0000-0000-00000000000b', 'foto', 'b0000000-0000-0000-0000-00000000000b/00000000-0000-0000-0000-0000000000c1/00000000-0000-0000-0000-000000000001.jpg');
insert into storage.objects (bucket_id, name) values
  ('comment-photos', 'b0000000-0000-0000-0000-00000000000b/00000000-0000-0000-0000-0000000000c1/00000000-0000-0000-0000-000000000001.jpg');
set role authenticated;
select pg_temp.expect('görünen yorumun fotoğrafı açılır', (select count(*) from storage.objects where bucket_id = 'comment-photos'), 1);
reset role;
update comments set hidden = true where id = '00000000-0000-0000-0000-00000000c0a1';
set role authenticated;
select pg_temp.expect('gizlenmiş yorumun fotoğrafı açılmaz', (select count(*) from storage.objects where bucket_id = 'comment-photos'), 0);
insert into storage.objects (bucket_id, name) select 'cat-photos', auth.uid() || '/' || g || '.jpg' from generate_series(1, 149) g;
insert into storage.objects (bucket_id, name) values ('cat-photos', auth.uid() || '/150.jpg');
select pg_temp.expect_error('günde 150 fotoğraftan fazlası', $$insert into storage.objects (bucket_id, name) values ('cat-photos', auth.uid() || '/151.jpg')$$, 'row-level security');
reset role;
\echo tamam: 0019
