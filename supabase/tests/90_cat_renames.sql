-- İsim el değiştirir (0016). Kendi kendini denetler: bir beklenti tutmazsa durur.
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

-- Süzgeç (src/lib/catNames.ts ile aynı örnekler)
select t.eq('süzgeç: masum isim', keddy_name_problem('Pamuk Hanım'), null::text);
select t.eq('süzgeç: Yaramaz serbest', keddy_name_problem('Yaramaz'), null::text);
select t.eq('süzgeç: Sıkıcı serbest (ı ayrı)', keddy_name_problem('Sıkıcı'), null::text);
select t.eq('süzgeç: küfür', keddy_name_problem('orospu'), 'bad');
select t.eq('süzgeç: büyük harf + Türkçe', keddy_name_problem('SİKTİR'), 'bad');
select t.eq('süzgeç: rakamla yazım', keddy_name_problem('s1kt1r'), 'bad');
select t.eq('süzgeç: harf tekrarı', keddy_name_problem('fuuuuck'), 'bad');
select t.eq('süzgeç: bölünmüş', keddy_name_problem('o r o s p u'), 'bad');
select t.eq('süzgeç: bağlantı', keddy_name_problem('kedi.com'), 'chars');
select t.eq('süzgeç: simge', keddy_name_problem('<b>kedi</b>'), 'chars');
select t.eq('süzgeç: yalnız rakam', keddy_name_problem('1234'), 'chars');
select t.eq('süzgeç: kısa', keddy_name_problem(' a '), 'short');
select t.eq('süzgeç: uzun', keddy_name_problem(repeat('a', 25)), 'long');
select t.eq('süzgeç: yeni kedide 40', keddy_name_problem(repeat('ab', 15), 40), null::text);

-- A: ilk bulan (@ayse). B: 6 farklı gün gören (@bora). C: 3 gün gören. D: misafir. E: 6 gün ama 40 gün önce.
insert into auth.users (id, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-00000000000a', '{"username":"ayse"}'),
  ('b0000000-0000-0000-0000-00000000000b', '{"username":"bora"}'),
  ('c0000000-0000-0000-0000-00000000000c', '{"username":"cem"}'),
  ('d0000000-0000-0000-0000-00000000000d', '{}'),
  ('e0000000-0000-0000-0000-00000000000e', '{"username":"ece"}');

-- Kediyi A ekler (uygulama yolu: authenticated rolü)
select t.login('a0000000-0000-0000-0000-00000000000a');
set role authenticated;
select t.fails('yeni kedi: küfürlü isim reddedilir',
  $$insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000c2', 'Amk', 'Moda', 40.9836, 29.0257)$$, 'keddy:bad_name');
insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000c1', '  Pamuk   Hanım ', 'Moda', 40.9836, 29.0257);
reset role;
select t.eq('yeni kedi: boşluklar temizlendi', (select name from cats where id = '00000000-0000-0000-0000-0000000000c1'), 'Pamuk Hanım');
select t.eq('yeni kedi: isim veren ilk bulan', (select named_by from cats where id = '00000000-0000-0000-0000-0000000000c1'), 'a0000000-0000-0000-0000-00000000000a'::uuid);
select t.eq('yeni kedi: geçmişte ilk isim', (select count(*) from cat_names where cat_id = '00000000-0000-0000-0000-0000000000c1' and prev_name is null), 1::bigint);
-- İsim bugün verildi; korunma süresini denemek için kediyi 10 gün öncesine çek.
update cats set named_at = now() - interval '10 days', created_at = now() - interval '10 days' where id = '00000000-0000-0000-0000-0000000000c1';

-- Görmeler (yönetici olarak geçmiş tarihli): B 6 gün (biri aynı gün iki kez), C 3 gün, D 6 gün, E 6 gün ama eski
insert into sightings (cat_id, user_id, lat, lng, created_at)
select '00000000-0000-0000-0000-0000000000c1', 'b0000000-0000-0000-0000-00000000000b', 40.9836, 29.0257, now() - make_interval(days => d)
from generate_series(0, 5) d;
insert into sightings (cat_id, user_id, lat, lng, created_at) values
  ('00000000-0000-0000-0000-0000000000c1', 'b0000000-0000-0000-0000-00000000000b', 40.9836, 29.0257, now() - interval '1 hour');
insert into sightings (cat_id, user_id, lat, lng, created_at)
select '00000000-0000-0000-0000-0000000000c1', 'c0000000-0000-0000-0000-00000000000c', 40.9836, 29.0257, now() - make_interval(days => d * 3)
from generate_series(0, 2) d;
-- C: aynı gün 20 görme 1 gün sayılır
insert into sightings (cat_id, user_id, lat, lng, created_at)
select '00000000-0000-0000-0000-0000000000c1', 'c0000000-0000-0000-0000-00000000000c', 40.9836, 29.0257, now() - make_interval(mins => m * 31)
from generate_series(1, 20) m where now() - make_interval(mins => m * 31) > date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
insert into sightings (cat_id, user_id, lat, lng, created_at)
select '00000000-0000-0000-0000-0000000000c1', 'd0000000-0000-0000-0000-00000000000d', 40.9836, 29.0257, now() - make_interval(days => d)
from generate_series(0, 5) d;
insert into sightings (cat_id, user_id, lat, lng, created_at)
select '00000000-0000-0000-0000-0000000000c1', 'e0000000-0000-0000-0000-00000000000e', 40.9836, 29.0257, now() - make_interval(days => 40 + d)
from generate_series(0, 5) d;

set role authenticated;
-- Doğrudan tabloya erişim yok
select t.fails('geçmiş tablosu doğrudan okunamaz', $$select * from cat_names$$, 'permission denied');
select t.fails('isim doğrudan değiştirilemez', $$update cats set name = 'X' where id = '00000000-0000-0000-0000-0000000000c1'$$, 'permission denied');

select t.login('d0000000-0000-0000-0000-00000000000d', true);
select t.fails('misafir değiştiremez', $$select rename_cat('00000000-0000-0000-0000-0000000000c1', 'Duman')$$, 'keddy:need_account');
select t.login('c0000000-0000-0000-0000-00000000000c');
select t.eq('C: 3 gün', ((cat_names('00000000-0000-0000-0000-0000000000c1') -> 'status' ->> 'days')::int), 3);
select t.fails('C: 6 gün dolmadı', $$select rename_cat('00000000-0000-0000-0000-0000000000c1', 'Duman')$$, 'keddy:need_days');
select t.login('e0000000-0000-0000-0000-00000000000e');
select t.fails('E: son 30 günde görmedi', $$select rename_cat('00000000-0000-0000-0000-0000000000c1', 'Duman')$$, 'keddy:need_recent');
select t.login('a0000000-0000-0000-0000-00000000000a');
select t.fails('A: kendi ismini değiştiremez', $$select rename_cat('00000000-0000-0000-0000-0000000000c1', 'Duman')$$, 'keddy:already_namer');

select t.login('b0000000-0000-0000-0000-00000000000b');
select t.eq('B: aynı gün iki görme tek gün', ((cat_names('00000000-0000-0000-0000-0000000000c1') -> 'status' ->> 'days')::int), 6);
select t.fails('B: küfürlü isim', $$select rename_cat('00000000-0000-0000-0000-0000000000c1', 'S.i.k.t.i.r')$$, 'keddy:bad_name');
select t.fails('B: aynı isim', $$select rename_cat('00000000-0000-0000-0000-0000000000c1', 'pamuk hanım')$$, 'keddy:same_name');
select t.eq('B: değiştirir', rename_cat('00000000-0000-0000-0000-0000000000c1', ' Duman  Bey '), 'Duman Bey');
select t.eq('B: artık isim veren', ((cat_names('00000000-0000-0000-0000-0000000000c1') -> 'status' ->> 'namer')::boolean), true);
select t.eq('geçmiş: 2 satır, en yeni başta', (cat_names('00000000-0000-0000-0000-0000000000c1') -> 'history' -> 0 ->> 'name'), 'Duman Bey');
select t.eq('geçmiş: veren @bora', (cat_names('00000000-0000-0000-0000-0000000000c1') -> 'history' -> 0 ->> 'by'), '@bora');
select t.eq('geçmiş: eski isim @ayse', (cat_names('00000000-0000-0000-0000-0000000000c1') -> 'history' -> 1 ->> 'by'), '@ayse');
select t.eq('B: istatistik', (my_name_stats() ->> 'taken')::int, 1);
reset role;
select t.eq('kedinin adı değişti', (select name from cats where id = '00000000-0000-0000-0000-0000000000c1'), 'Duman Bey');
select t.eq('görünümde yeni ad', (select name from cats_public where id = '00000000-0000-0000-0000-0000000000c1'), 'Duman Bey');

-- A haber alır ve hemen geri alamaz (yeni isim 3 gün korunur)
set role authenticated;
select t.login('a0000000-0000-0000-0000-00000000000a');
select t.eq('A: bildirim', (select count(*) from my_name_events(now() - interval '1 hour')), 1::bigint);
select t.eq('A: bildirimde eski ad', (select old_name || ' → ' || new_name || ' · ' || by from my_name_events(null)), 'Pamuk Hanım → Duman Bey · @bora');
select t.eq('A: bildirim tarihi geçince yok', (select count(*) from my_name_events(now() + interval '1 minute')), 0::bigint);
select t.eq('A: kaybettiği isim', (my_name_stats() ->> 'lost')::int, 1);
select t.login('b0000000-0000-0000-0000-00000000000b');
select t.eq('B: bildirim yok', (select count(*) from my_name_events(null)), 0::bigint);
reset role;
-- A'ya da 6 gün ver; isim tazeyken değiştiremez
insert into sightings (cat_id, user_id, lat, lng, created_at)
select '00000000-0000-0000-0000-0000000000c1', 'a0000000-0000-0000-0000-00000000000a', 40.9836, 29.0257, now() - make_interval(days => d)
from generate_series(1, 6) d;
set role authenticated;
select t.login('a0000000-0000-0000-0000-00000000000a');
select t.fails('A: yeni isim 3 gün korunur', $$select rename_cat('00000000-0000-0000-0000-0000000000c1', 'Pamuk')$$, 'keddy:name_fresh');
reset role;
update cats set named_at = now() - interval '4 days' where id = '00000000-0000-0000-0000-0000000000c1';
update cat_names set created_at = now() - interval '4 days' where cat_id = '00000000-0000-0000-0000-0000000000c1' and name = 'Duman Bey';
set role authenticated;
select t.eq('A: 4 gün sonra geri alır', rename_cat('00000000-0000-0000-0000-0000000000c1', 'Pamuk'), 'Pamuk');
-- B, 4 gün önce adlandırdı: 7 günlük bekleme sürüyor
reset role;
update cats set named_at = now() - interval '4 days' where id = '00000000-0000-0000-0000-0000000000c1';
set role authenticated;
select t.login('b0000000-0000-0000-0000-00000000000b');
select t.fails('B: aynı kediye 7 günde bir', $$select rename_cat('00000000-0000-0000-0000-0000000000c1', 'Duman')$$, 'keddy:rename_cooldown');
select t.eq('geçmiş 3 satır', jsonb_array_length(cat_names('00000000-0000-0000-0000-0000000000c1') -> 'history'), 3);

-- Giriş yapmamış ziyaretçi geçmişi görür, durumu görmez
select t.login('');
set role anon;
select t.eq('ziyaretçi: geçmiş', jsonb_array_length(cat_names('00000000-0000-0000-0000-0000000000c1') -> 'history'), 3);
select t.eq('ziyaretçi: durum yok', (cat_names('00000000-0000-0000-0000-0000000000c1') -> 'status'), 'null'::jsonb);
select t.fails('ziyaretçi: değiştiremez', $$select rename_cat('00000000-0000-0000-0000-0000000000c1', 'Duman')$$, 'permission denied');
reset role;

-- Günde en çok 3 isim: B'nin son 24 saatte 3 değişikliği varmış gibi
insert into cats (id, name, area, lat, lng, first_discoverer, created_at) values ('00000000-0000-0000-0000-0000000000c3', 'Tekir', 'Moda', 40.9836, 29.0257, 'a0000000-0000-0000-0000-00000000000a', now() - interval '20 days');
update cats set named_at = now() - interval '20 days' where id = '00000000-0000-0000-0000-0000000000c3';
insert into sightings (cat_id, user_id, lat, lng, created_at)
select '00000000-0000-0000-0000-0000000000c3', 'b0000000-0000-0000-0000-00000000000b', 40.9836, 29.0257, now() - make_interval(days => d)
from generate_series(0, 5) d;
insert into cat_names (cat_id, name, named_by, prev_name, created_at)
select '00000000-0000-0000-0000-0000000000c1', 'x' || i, 'b0000000-0000-0000-0000-00000000000b', 'y', now() - interval '2 hours' from generate_series(1, 3) i;
set role authenticated;
select t.login('b0000000-0000-0000-0000-00000000000b');
select t.fails('B: günde 3 isim', $$select rename_cat('00000000-0000-0000-0000-0000000000c3', 'Minnoş')$$, 'keddy:rate_limit');
reset role;

-- Gizlenen kedi
update cats set hidden = true where id = '00000000-0000-0000-0000-0000000000c3';
set role authenticated;
select t.fails('gizli kedi', $$select cat_names('00000000-0000-0000-0000-0000000000c3')$$, 'keddy:cat_gone');
reset role;

-- Hesap silinince isim kalır, veren boşalır
delete from auth.users where id = 'b0000000-0000-0000-0000-00000000000b';
select t.eq('silinen hesap: isim kalır', (select count(*) from cat_names where name = 'Duman Bey' and named_by is null), 1::bigint);
\echo tamam
