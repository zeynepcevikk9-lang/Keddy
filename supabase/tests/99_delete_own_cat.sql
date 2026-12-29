-- İlk ekleyen kedisini siler (0023). Kendi kendini denetler.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
create or replace function pg_temp.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: gelen %, beklenen %', label, got, want; end if;
  raise warning 'ok  %', label;
end $$;
create or replace function pg_temp.fails(label text, q text, pattern text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    if sqlerrm not like '%' || pattern || '%' then raise exception 'FAIL %: beklenen "%", gelen "%"', label, pattern, sqlerrm; end if;
    raise warning 'ok  (red) %', label;
    return;
  end;
  raise exception 'FAIL %: hata bekleniyordu', label;
end $$;
create or replace function pg_temp.login(uid text, anon boolean default false) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid, false), set_config('request.jwt.claims', json_build_object('is_anonymous', anon)::text, false);
$$;
\set A a0000000-0000-0000-0000-00000000000a
\set B b0000000-0000-0000-0000-00000000000b
insert into auth.users (id, email, raw_user_meta_data) values
  (:'A', 'a@x.co', '{"username":"pamuk"}'), (:'B', 'b@x.co', '{"username":"boncuk"}');

-- A altı kedi ekler; dosyaları depoda.
select pg_temp.login(:'A');
set role authenticated;
insert into cats (id, name, area, lat, lng, photo_path)
  select ('00000000-0000-0000-0000-0000000000c' || g)::uuid, 'Kedi', 'Moda', 41, 29, auth.uid() || '/f' || g || '-k.jpg' from generate_series(1, 6) g;
insert into sightings (cat_id, lat, lng, photo_path)
  select ('00000000-0000-0000-0000-0000000000c' || g)::uuid, 41, 29, auth.uid() || '/f' || g || '-k.jpg' from generate_series(1, 6) g;
insert into storage.objects (bucket_id, name)
  select 'cat-photos', auth.uid() || '/f' || g || s from generate_series(1, 6) g, unnest(array['-k.jpg', '-k-s.jpg']) s;
insert into bonds (cat_id, nickname) values ('00000000-0000-0000-0000-0000000000c1', 'Minnoş'), ('00000000-0000-0000-0000-0000000000c2', 'Minnoş');
insert into cat_follows (cat_id) values ('00000000-0000-0000-0000-0000000000c1'), ('00000000-0000-0000-0000-0000000000c2');
insert into comments (cat_id, body, photo_path) values
  ('00000000-0000-0000-0000-0000000000c1', 'benim yorumum', auth.uid() || '/00000000-0000-0000-0000-0000000000c1/00000000-0000-0000-0000-0000000000aa.jpg'),
  ('00000000-0000-0000-0000-0000000000c2', 'ortak yorum', auth.uid() || '/00000000-0000-0000-0000-0000000000c2/00000000-0000-0000-0000-0000000000aa.jpg');
insert into storage.objects (bucket_id, name) values
  ('comment-photos', auth.uid() || '/00000000-0000-0000-0000-0000000000c1/00000000-0000-0000-0000-0000000000aa.jpg'), ('comment-photos', auth.uid() || '/00000000-0000-0000-0000-0000000000c2/00000000-0000-0000-0000-0000000000aa.jpg');

-- B: c2'yi görür (fotoğraflı) ve A'ya yanıt yazar, c3'e yalnız yorum, c4'ü yalnız takip, c5'i gizli fotoğrafla görür.
select pg_temp.login(:'B');
insert into sightings (cat_id, lat, lng, photo_path, gallery_hidden) values
  ('00000000-0000-0000-0000-0000000000c2', 41, 29, auth.uid() || '/b2.jpg', false),
  ('00000000-0000-0000-0000-0000000000c5', 41, 29, auth.uid() || '/b5.jpg', true);
insert into comments (cat_id, body, parent_id) select cat_id, 'yanıt', id from comments where body = 'ortak yorum';
insert into comments (cat_id, body) values ('00000000-0000-0000-0000-0000000000c3', 'ne tatlı');
insert into cat_follows (cat_id) values ('00000000-0000-0000-0000-0000000000c4');

-- Sahiplik
select pg_temp.fails('başkasının kedisi silinemez', $$select delete_my_cat('00000000-0000-0000-0000-0000000000c1')$$, 'keddy:not_your_cat');
select pg_temp.fails('kediyi görmüş olmak yetmez', $$select delete_my_cat('00000000-0000-0000-0000-0000000000c2')$$, 'keddy:not_your_cat');
select pg_temp.fails('tablodan doğrudan silinemez', $$delete from cats where id = '00000000-0000-0000-0000-0000000000c1'$$, 'permission denied');
select pg_temp.fails('silme kaydı okunamaz', $$select * from cat_deletions$$, 'permission denied');
select pg_temp.login(:'A', true);
select pg_temp.fails('misafir silemez', $$select delete_my_cat('00000000-0000-0000-0000-0000000000c1')$$, 'keddy:need_account');
reset role;
set role anon;
select pg_temp.fails('oturumsuz çağrılamaz', $$select delete_my_cat('00000000-0000-0000-0000-0000000000c1')$$, 'permission denied');
reset role;

-- Kimse görmedi: tamamen silinir. Katılmış çift kayıt da gider, haritada yeniden belirmez.
insert into cats (id, name, lat, lng) values ('00000000-0000-0000-0000-0000000000d1', 'Çift', 41, 29);
update cats set merged_into = '00000000-0000-0000-0000-0000000000c1', first_discoverer = :'A', photo_path = :'A' || '/cift.jpg' where id = '00000000-0000-0000-0000-0000000000d1';
insert into storage.objects (bucket_id, name) values ('cat-photos', :'A' || '/cift.jpg');
select pg_temp.login(:'A');
set role authenticated;
select pg_temp.eq('tek başına: silindi', delete_my_cat('00000000-0000-0000-0000-0000000000c1'), 'deleted');
select pg_temp.eq('4 dosya silinmeyi bekler (asıl ve küçük fotoğraf, yorum fotoğrafı, çift kayıt)', (select count(*) from my_deleted_photos()), 4::bigint);
select pg_temp.eq('yorum fotoğrafı kendi kovasında', (select count(*) from my_deleted_photos() where bucket = 'comment-photos'), 1::bigint);
select pg_temp.fails('ikinci dokunuş', $$select delete_my_cat('00000000-0000-0000-0000-0000000000c1')$$, 'keddy:cat_gone');
select pg_temp.fails('katılmış kayıt silinemez', $$select delete_my_cat('00000000-0000-0000-0000-0000000000d1')$$, 'keddy:cat_gone');
select pg_temp.eq('eski bağlantı boş', resolve_cat('00000000-0000-0000-0000-0000000000c1'), null::uuid);
select pg_temp.login(:'B');
select pg_temp.eq('başkası bekleyen dosyaları göremez', (select count(*) from my_deleted_photos()), 0::bigint);
reset role;
select pg_temp.eq('kedi ve çifti yok', (select count(*) from cats where id in ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1')), 0::bigint);
select pg_temp.eq('bağlı satır kalmadı', (select count(*) from (
  select cat_id from sightings union all select cat_id from comments union all select cat_id from bonds union all select cat_id from cat_follows union all select cat_id from cat_names) x
  where cat_id = '00000000-0000-0000-0000-0000000000c1'), 0::bigint);

-- Dosyalar silinince liste boşalır.
delete from storage.objects where name in (select unnest(photos) from cat_deletions);
select pg_temp.login(:'A');
set role authenticated;
select pg_temp.eq('dosyalar gidince liste boş', (select count(*) from my_deleted_photos()), 0::bigint);

-- Başkası da gördü: kedi kalır, A'nın izi gider.
select pg_temp.eq('ortak: kedi kalır', delete_my_cat('00000000-0000-0000-0000-0000000000c2'), 'left');
select pg_temp.eq('yalnız yorum varsa kalır', delete_my_cat('00000000-0000-0000-0000-0000000000c3'), 'left');
select pg_temp.eq('yalnız takip varsa kalır', delete_my_cat('00000000-0000-0000-0000-0000000000c4'), 'left');
select pg_temp.eq('gizli fotoğrafla görme de sayılır', delete_my_cat('00000000-0000-0000-0000-0000000000c5'), 'left');
select pg_temp.eq('ortakta yorum fotoğrafına dokunulmaz', (select count(*) from my_deleted_photos() where bucket = 'comment-photos'), 0::bigint);
select pg_temp.eq('ortakta kendi fotoğrafları silinir', (select count(*) from my_deleted_photos()), 8::bigint);
select pg_temp.fails('ayrıldığı kediyi yeniden silemez', $$select delete_my_cat('00000000-0000-0000-0000-0000000000c2')$$, 'keddy:not_your_cat');
reset role;
select pg_temp.eq('ilk bulan boş', (select first_discoverer from cats where id = '00000000-0000-0000-0000-0000000000c2'), null::uuid);
select pg_temp.eq('ismi veren boş, kedinin adı durur', (select name || coalesce(named_by::text, '') from cats where id = '00000000-0000-0000-0000-0000000000c2'), 'Kedi');
select pg_temp.eq('isim geçmişinde adı yok', (select count(*) from cat_names where cat_id = '00000000-0000-0000-0000-0000000000c2' and named_by is not null), 0::bigint);
select pg_temp.eq('kapak B''nin', (select photo_path from cats where id = '00000000-0000-0000-0000-0000000000c2'), :'B' || '/b2.jpg');
select pg_temp.eq('gizli fotoğraf kapak olmaz', (select photo_path from cats where id = '00000000-0000-0000-0000-0000000000c5'), null::text);
select pg_temp.eq('kişi sayısı 1', (select sighter_count from cats where id = '00000000-0000-0000-0000-0000000000c2'), 1);
select pg_temp.eq('kişi sayısı 0', (select sighter_count from cats where id = '00000000-0000-0000-0000-0000000000c4'), 0);
select pg_temp.eq('A''nın görme, takma ad ve takibi yok', (select count(*) from (
  select user_id, cat_id from sightings union all select user_id, cat_id from bonds union all select user_id, cat_id from cat_follows) x
  where user_id = :'A' and cat_id = '00000000-0000-0000-0000-0000000000c2'), 0::bigint);
select pg_temp.eq('B''nin görmesi ve yanıtı durur', (select count(*) from comments where cat_id = '00000000-0000-0000-0000-0000000000c2'), 2::bigint);

-- Gizlenmiş kayıt silinemez.
update cats set hidden = true where id = '00000000-0000-0000-0000-0000000000c6';
set role authenticated;
select pg_temp.fails('gizlenmiş kayıt', $$select delete_my_cat('00000000-0000-0000-0000-0000000000c6')$$, 'keddy:cat_gone');

-- Günlük sınır: 5 silindi, 5 daha olur, 11. olmaz.
insert into cats (id, name, area, lat, lng) select ('00000000-0000-0000-0000-0000000000e' || g)::uuid, 'Kedi', 'Moda', 41, 29 from generate_series(0, 5) g;
select pg_temp.eq('10. silme', (select count(*) from generate_series(0, 4) g where delete_my_cat(('00000000-0000-0000-0000-0000000000e' || g)::uuid) = 'deleted'), 5::bigint);
select pg_temp.fails('günde 10 kediden fazlası', $$select delete_my_cat('00000000-0000-0000-0000-0000000000e5')$$, 'keddy:rate_limit');
reset role;
update cat_deletions set created_at = now() - interval '2 days';
set role authenticated;
select pg_temp.eq('ertesi gün yeniden silebilir', delete_my_cat('00000000-0000-0000-0000-0000000000e5'), 'deleted');
reset role;
select pg_temp.eq('dosyası duran eski kayıtlar kalır, gerisi temizlenir', (select count(*) from cat_deletions), 5::bigint);
set role authenticated;
select pg_temp.eq('hesap silme çalışır', delete_my_account(true), true);
reset role;
select pg_temp.eq('hesapla silme kayıtları da gider', (select count(*) from cat_deletions), 0::bigint);
