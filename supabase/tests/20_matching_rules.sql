-- Otomatik denetim: görme kuralları, yorum kuralları, renk etiketi, çift kayıt bildirimi ve birleştirme.
-- Her adım beklenen sonucu kendisi kontrol eder; bir uyuşmazlıkta betik HATA ile durur.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema t;
grant usage on schema t to anon, authenticated;
create function t.login(who text, guest boolean default false) returns void language sql as $$
  select set_config('request.jwt.claim.sub', who, false), set_config('request.jwt.claims', json_build_object('is_anonymous', guest)::text, false);
$$;
create function t.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  raise warning 'ok  %', label;
end $$;
create function t.fails(label text, stmt text, msg text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlerrm like '%' || msg || '%' then raise warning 'ok  % (%)', label, sqlerrm; return; end if;
    raise exception 'FAIL %: wrong error "%" (want %)', label, sqlerrm, msg;
  end;
  raise exception 'FAIL %: no error (want %)', label, msg;
end $$;
grant execute on all functions in schema t to anon, authenticated;

-- Kullanıcılar: A,B,C,D,E,F hesaplı; G misafir. (uuid'ler okunur olsun diye harfle başlar)
insert into auth.users (id) values
  ('a0000000-0000-0000-0000-00000000000a'), ('b0000000-0000-0000-0000-00000000000b'),
  ('c0000000-0000-0000-0000-00000000000c'), ('d0000000-0000-0000-0000-00000000000d'),
  ('e0000000-0000-0000-0000-00000000000e'), ('f0000000-0000-0000-0000-00000000000f'),
  ('90000000-0000-0000-0000-000000000009');

set role authenticated;

-- ---------- Görme kuralları ----------
select t.login('a0000000-0000-0000-0000-00000000000a');
insert into cats (id, name, area, lat, lng, coat) values ('00000000-0000-0000-0000-0000000000a1', 'Eski Tekir', 'Moda', 40.9870, 29.0260, 'tabby');
-- geçmiş tarih ve başkasının kimliği gönderilse de sunucu değerleri yazılır
insert into sightings (cat_id, lat, lng, created_at) values ('00000000-0000-0000-0000-0000000000a1', 40.9871, 29.0262, '2020-01-01');
select t.eq('görme zamanı sunucu saati', (select bool_and(created_at > now() - interval '1 minute') from sightings), true);
select t.eq('ilk keşfeden A', (select first_discoverer::text from cats where id = '00000000-0000-0000-0000-0000000000a1'), 'a0000000-0000-0000-0000-00000000000a');
select t.fails('30 dk içinde aynı kedi tekrar sayılmaz',
  $$insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a1', 40.9871, 29.0262)$$, 'keddy:cooldown');
insert into cats (id, name, lat, lng, hidden, merged_into) values ('00000000-0000-0000-0000-0000000000ff', 'X', 40.98, 29.02, true, '00000000-0000-0000-0000-0000000000a1');
select t.eq('istemci hidden/merged_into ayarlayamaz', (select (not hidden) and merged_into is null from cats where id = '00000000-0000-0000-0000-0000000000ff'), true);
select t.fails('görmeler sonradan değiştirilemez', $$update sightings set created_at = '2020-01-01'$$, 'permission denied');

select t.login('b0000000-0000-0000-0000-00000000000b');
select t.fails('uzaktan görme olmaz (~1 km sınırı)',
  $$insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a1', 41.05, 29.0260)$$, 'keddy:too_far');
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a1', 40.9875, 29.0255);
select t.eq('B görünce 2 farklı kişi', (select sighter_count from cats where id = '00000000-0000-0000-0000-0000000000a1'), 2);
select t.eq('B yalnız kendi görmesini okur', (select count(*) from sightings), 1::bigint);

-- ---------- Yorum kuralları ----------
insert into comments (cat_id, body, tags) values ('00000000-0000-0000-0000-0000000000a1', 'Bugün çok uykulu', '{here_now}');
select t.login('c0000000-0000-0000-0000-00000000000c');
-- 0011: yorumlar herkese açık; kediyi görmemiş hesaplı C de okur ve yazar.
select t.eq('görmemiş C de yorumu okur', (select count(*) from comments), 1::bigint);
select t.eq('görmemiş C görünümden de okur', (select count(*) from comments_public), 1::bigint);
insert into comments (cat_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'selam');
select t.eq('görmemiş C yorum yazar', (select count(*) from comments where body = 'selam'), 1::bigint);
delete from comments where body = 'selam';
select t.eq('C kendi yorumunu siler', (select count(*) from comments), 1::bigint);
-- 0021'den önce kedi görmüş misafir (kayıt hesaplı gibi yazılır, sonra misafir olarak okunur)
select t.login('90000000-0000-0000-0000-000000000009', false);
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a1', 40.9870, 29.0260);
select t.login('90000000-0000-0000-0000-000000000009', true);
select t.eq('gören misafir yorumları okur', (select count(*) from comments), 1::bigint);
select t.fails('misafir yorum yazamaz',
  $$insert into comments (cat_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'misafir')$$, 'row-level security');
select t.login('a0000000-0000-0000-0000-00000000000a');
delete from comments where body = 'Bugün çok uykulu';
select t.eq('A başkasının yorumunu silemez', (select count(*) from comments), 1::bigint);
select t.fails('A başkası adına yorum yazamaz',
  $$insert into comments (cat_id, user_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'b0000000-0000-0000-0000-00000000000b', 'sahte')$$, 'row-level security');
select t.fails('280 karakter sınırı',
  $$insert into comments (cat_id, body) values ('00000000-0000-0000-0000-0000000000a1', repeat('x', 281))$$, 'check constraint');
select t.fails('bilinmeyen etiket olmaz',
  $$insert into comments (cat_id, body, tags) values ('00000000-0000-0000-0000-0000000000a1', 'x', '{bad}')$$, 'check constraint');

-- ---------- Renk etiketi ----------
select t.login('b0000000-0000-0000-0000-00000000000b');
insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000b1', 'Yeni Tekir', 'Moda', 40.9880, 29.0270);
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000b1', 40.9880, 29.0270);
insert into bonds (cat_id, nickname) values ('00000000-0000-0000-0000-0000000000b1', 'Minnoş');
select t.fails('görmemiş kişi renk etiketi koyamaz',
  $$select t.login('c0000000-0000-0000-0000-00000000000c'); select set_cat_coat('00000000-0000-0000-0000-0000000000b1', 'black')$$, 'keddy:need_sighting');
select t.login('b0000000-0000-0000-0000-00000000000b');
select set_cat_coat('00000000-0000-0000-0000-0000000000b1', 'tabby');
select t.eq('renk etiketi', (select coat from cats_public where id = '00000000-0000-0000-0000-0000000000b1'), 'tabby');
select t.fails('geçersiz renk', $$select set_cat_coat('00000000-0000-0000-0000-0000000000b1', 'purple')$$, 'check constraint');
select t.fails('keşfeden olmayan dolu etiketi değiştiremez',
  $$select set_cat_coat('00000000-0000-0000-0000-0000000000a1', 'black')$$, 'keddy:bad_report');
select t.login('a0000000-0000-0000-0000-00000000000a');
select set_cat_coat('00000000-0000-0000-0000-0000000000a1', 'tabby');
select t.eq('keşfeden kendi etiketini düzeltebilir', (select coat from cats where id = '00000000-0000-0000-0000-0000000000a1'), 'tabby');

-- ---------- Çift kayıt bildirimi ve birleştirme ----------
select t.fails('report tablosuna doğrudan yazılamaz',
  $$insert into cat_reports (cat_id, reporter, kind) values ('00000000-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-00000000000a', 'not_a_cat')$$, 'permission denied');
select t.fails('merge_cats dışarıya kapalı',
  $$select merge_cats('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1')$$, 'permission denied');
select t.login('90000000-0000-0000-0000-000000000009', true);
select t.fails('misafir bildiremez',
  $$select report_cat('00000000-0000-0000-0000-0000000000a1', 'duplicate', '00000000-0000-0000-0000-0000000000b1')$$, 'keddy:need_account');
select t.login('c0000000-0000-0000-0000-00000000000c');
select t.fails('görmemiş kişi bildiremez',
  $$select report_cat('00000000-0000-0000-0000-0000000000b1', 'duplicate', '00000000-0000-0000-0000-0000000000a1')$$, 'keddy:need_sighting');

-- A iki kediyi de görür ve bildirir (1/3)
select t.login('a0000000-0000-0000-0000-00000000000a');
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000b1', 40.9880, 29.0270);
select t.eq('1. bildirim kaydedilir', report_cat('00000000-0000-0000-0000-0000000000b1', 'duplicate', '00000000-0000-0000-0000-0000000000a1'), 'recorded');
select t.fails('aynı kişi iki kez sayılmaz',
  $$select report_cat('00000000-0000-0000-0000-0000000000a1', 'duplicate', '00000000-0000-0000-0000-0000000000b1')$$, 'keddy:already_reported');
-- C eski kedinin sayfasından, ters yönde bildirir; yine yeni olan eskisine katılacak (2/3)
select t.login('c0000000-0000-0000-0000-00000000000c');
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a1', 40.9870, 29.0260);
select t.eq('2. bildirim (ters yön)', report_cat('00000000-0000-0000-0000-0000000000a1', 'duplicate', '00000000-0000-0000-0000-0000000000b1'), 'recorded');
select t.eq('bildirim yeni kayda yazıldı', (select cat_id::text from cat_reports), '00000000-0000-0000-0000-0000000000b1');
-- D (3/3) → birleşir
select t.login('d0000000-0000-0000-0000-00000000000d');
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000b1', 40.9880, 29.0270);
select t.eq('3. bildirim birleştirir', report_cat('00000000-0000-0000-0000-0000000000b1', 'duplicate', '00000000-0000-0000-0000-0000000000a1'), 'merged');
select t.eq('yeni kayıt listeden kalktı', (select count(*) from cats_public where id = '00000000-0000-0000-0000-0000000000b1'), 0::bigint);
select t.eq('eski kedi kaldı, adı korunur', (select name from cats_public where id = '00000000-0000-0000-0000-0000000000a1'), 'Eski Tekir');
select t.eq('eski bağlantı yeni kimliğe gider', resolve_cat('00000000-0000-0000-0000-0000000000b1')::text, '00000000-0000-0000-0000-0000000000a1');
select t.eq('D''nin görmesi taşındı', (select cat_id::text from sightings), '00000000-0000-0000-0000-0000000000a1');
select t.eq('D artık yorumları okur', (select count(*) from comments), 1::bigint);
select t.login('b0000000-0000-0000-0000-00000000000b');
select t.eq('B''nin takma adı taşındı', (select nickname from bonds where cat_id = '00000000-0000-0000-0000-0000000000a1'), 'Minnoş');
select t.eq('B''nin iki görmesi de eski kedide', (select count(*) from sightings where cat_id = '00000000-0000-0000-0000-0000000000a1'), 2::bigint);
reset role;
select t.eq('farklı kişi sayısı yeniden hesaplandı (A,B,G,C,D)', (select sighter_count from cats where id = '00000000-0000-0000-0000-0000000000a1'), 5);
select t.eq('birleşen kayıtta görme kalmadı', (select count(*) from sightings where cat_id = '00000000-0000-0000-0000-0000000000b1'), 0::bigint);
set role authenticated;
-- eski bağlantıdan gelen görme hayatta kalan kediye yazılır
select t.login('e0000000-0000-0000-0000-00000000000e');
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000b1', 40.9880, 29.0270);
select t.eq('birleşmiş kediye görme yönlendirilir', (select cat_id::text from sightings), '00000000-0000-0000-0000-0000000000a1');

-- Kendi kaydını bildiren keşfeden hemen düzeltir; yeni kedi eski kediyi "yutamaz"
select t.login('f0000000-0000-0000-0000-00000000000f');
insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000f1', 'Kapkara', 'Moda', 40.9872, 29.0262);
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000f1', 40.9872, 29.0262);
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a1', 40.9872, 29.0262);
select t.eq('yeni kaydın sahibi eskiyi kendi kaydına bağlamaya çalışır → kendi kaydı eskiye katılır',
  report_cat('00000000-0000-0000-0000-0000000000a1', 'duplicate', '00000000-0000-0000-0000-0000000000f1'), 'merged');
select t.eq('eski kedi duruyor', (select count(*) from cats_public where id = '00000000-0000-0000-0000-0000000000a1'), 1::bigint);
select t.eq('yeni kayıt gitti', (select count(*) from cats_public where id = '00000000-0000-0000-0000-0000000000f1'), 0::bigint);
select t.fails('birleşmiş kedi tekrar bildirilemez',
  $$select report_cat('00000000-0000-0000-0000-0000000000f1', 'not_a_cat')$$, 'keddy:cat_gone');

-- Uzak iki kedi birleştirilemez
insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000f2', 'Uzak', 'Kadıköy', 40.9950, 29.0260);
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000f2', 40.9950, 29.0260);
select t.fails('600 m''den uzak kediler birleşmez',
  $$select report_cat('00000000-0000-0000-0000-0000000000f2', 'duplicate', '00000000-0000-0000-0000-0000000000a1')$$, 'keddy:too_far');

-- "Kedi değil": 3 kişi → gizlenir; sahibinin kendi bildirimi → hemen gizlenir
select t.eq('sahibi kendi kaydını gizler', report_cat('00000000-0000-0000-0000-0000000000f2', 'not_a_cat'), 'hidden');
select t.eq('gizli kedi listede yok', (select count(*) from cats_public where id = '00000000-0000-0000-0000-0000000000f2'), 0::bigint);
select t.fails('gizli kediye görme eklenmez',
  $$insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000f2', 40.9950, 29.0260)$$, 'keddy:cat_gone');
select t.login('a0000000-0000-0000-0000-00000000000a');
insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000a2', 'Poşet', 'Moda', 40.9874, 29.0264);
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a2', 40.9874, 29.0264);
select t.login('b0000000-0000-0000-0000-00000000000b');
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a2', 40.9874, 29.0264);
select t.eq('1. kedi değil', report_cat('00000000-0000-0000-0000-0000000000a2', 'not_a_cat'), 'recorded');
select t.login('c0000000-0000-0000-0000-00000000000c');
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a2', 40.9874, 29.0264);
select t.eq('2. uygunsuz', report_cat('00000000-0000-0000-0000-0000000000a2', 'inappropriate'), 'recorded');
select t.login('d0000000-0000-0000-0000-00000000000d');
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000a2', 40.9874, 29.0264);
select t.eq('3. bildirim gizler', report_cat('00000000-0000-0000-0000-0000000000a2', 'not_a_cat'), 'hidden');
select t.eq('D yalnız kendi bildirimlerini görür', (select count(*) from cat_reports where reporter <> auth.uid()), 0::bigint);

-- ---------- Kötüye kullanım sınırları ----------
select t.login('e0000000-0000-0000-0000-00000000000e');
do $$ begin
  for i in 1..30 loop
    insert into cats (name, lat, lng) values ('Seri ' || i, 41.0, 28.98);
  end loop;
end $$;
select t.fails('günde en çok 30 yeni kedi', $$insert into cats (name, lat, lng) values ('31', 41.0, 28.98)$$, 'keddy:rate_limit');

select t.login('f0000000-0000-0000-0000-00000000000f');
reset role;
-- F için 9 bildirim hakkı harcanmış gibi göster (günde 10)
insert into cat_reports (cat_id, reporter, kind)
  select id, 'f0000000-0000-0000-0000-00000000000f', 'not_a_cat' from cats where name like 'Seri %' limit 8;
set role authenticated;
select t.fails('günde en çok 10 bildirim',
  $$select report_cat('00000000-0000-0000-0000-0000000000a1', 'not_a_cat')$$, 'keddy:rate_limit');

reset role;
select 'TÜM KURAL TESTLERİ GEÇTİ' as sonuc;
