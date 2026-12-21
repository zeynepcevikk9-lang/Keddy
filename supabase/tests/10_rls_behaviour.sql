-- RLS davranış denemesi: A kediyi görmüş hesaplı kullanıcı, B görmemiş, G misafir. "(N beklenir)" ve ERROR satırlarına bakın.
\set ON_ERROR_STOP 0
insert into auth.users values ('aaaaaaaa-0000-0000-0000-000000000001'),('bbbbbbbb-0000-0000-0000-000000000002'),('99999999-0000-0000-0000-000000000009');
-- A kedi ekler ve görür
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false), set_config('request.jwt.claims','{"is_anonymous":false}',false);
insert into cats (id,name,area,lat,lng) values ('cccccccc-0000-0000-0000-00000000000c','Pamuk','Galata',41.02,28.97);
-- Geçmiş tarihli görmeler yalnızca yönetici olarak eklenebilir (0005: istemcide saat sunucudan gelir).
reset role;
insert into sightings (cat_id,user_id,lat,lng,created_at) values ('cccccccc-0000-0000-0000-00000000000c','aaaaaaaa-0000-0000-0000-000000000001',41.02,28.97,'2026-12-01 05:30+00');
set role authenticated;
select 'cat_hours tek kişi (0 beklenir)', count(*) from cat_hours();
-- A: fotoğraflı yorum (geçerli yol)
insert into comments (cat_id, body, photo_path) values ('cccccccc-0000-0000-0000-00000000000c','', 'aaaaaaaa-0000-0000-0000-000000000001/cccccccc-0000-0000-0000-00000000000c/11111111-2222-3333-4444-555555555555.jpg');
select 'A yalnız fotoğraflı yorum (1 beklenir)', count(*) from comments_public where photo_path is not null;
-- A: başkasının klasörü (HATA beklenir)
insert into comments (cat_id, body, photo_path) values ('cccccccc-0000-0000-0000-00000000000c','x', 'bbbbbbbb-0000-0000-0000-000000000002/cccccccc-0000-0000-0000-00000000000c/11111111-2222-3333-4444-555555555555.jpg');
-- A: boş yorum (HATA beklenir)
insert into comments (cat_id, body) values ('cccccccc-0000-0000-0000-00000000000c','');
-- A depo: kendi klasörü (ok), başka kedi klasörü (HATA)
insert into storage.objects (bucket_id,name) values ('comment-photos','aaaaaaaa-0000-0000-0000-000000000001/cccccccc-0000-0000-0000-00000000000c/11111111-2222-3333-4444-555555555555.jpg');
insert into storage.objects (bucket_id,name) values ('comment-photos','aaaaaaaa-0000-0000-0000-000000000001/dddddddd-0000-0000-0000-00000000000d/x.jpg');
select 'A depo okuma (1 beklenir)', count(*) from storage.objects where bucket_id='comment-photos';
-- B: kediyi görmemiş (0011 ile yorumlar ve fotoğraflar hesaplı herkese açık; B kendi klasörüne yükleyebilir)
select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
select 'B yorum okuma, 0011 sonrası herkese açık (1 beklenir)', count(*) from comments;
select 'B depo okuma, 0011 sonrası (1 beklenir)', count(*) from storage.objects where bucket_id='comment-photos';
insert into storage.objects (bucket_id,name) values ('comment-photos','bbbbbbbb-0000-0000-0000-000000000002/cccccccc-0000-0000-0000-00000000000c/y.jpg');
-- B görür → doğrulandı → saat paylaşılır
reset role;
insert into sightings (cat_id,user_id,lat,lng,created_at) values ('cccccccc-0000-0000-0000-00000000000c','bbbbbbbb-0000-0000-0000-000000000002',41.02,28.97,'2026-12-02 05:10+00');
insert into sightings (cat_id,user_id,lat,lng,created_at) values ('cccccccc-0000-0000-0000-00000000000c','bbbbbbbb-0000-0000-0000-000000000002',41.02,28.97,'2026-12-02 05:50+00');
set role authenticated;
select 'B görünce depo okuma, A + B kendi yüklemesi (2 beklenir)', count(*) from storage.objects where bucket_id='comment-photos';
select 'cat_hours (hour 8 → 2 beklenir)', hour, n from cat_hours();
-- Misafir G
select set_config('request.jwt.claim.sub','99999999-0000-0000-0000-000000000009',false), set_config('request.jwt.claims','{"is_anonymous":true}',false);
insert into sightings (cat_id,lat,lng) values ('cccccccc-0000-0000-0000-00000000000c',41.02,28.97);
insert into comments (cat_id, body) values ('cccccccc-0000-0000-0000-00000000000c','misafir'); 
insert into storage.objects (bucket_id,name) values ('comment-photos','99999999-0000-0000-0000-000000000009/cccccccc-0000-0000-0000-00000000000c/z.jpg');
reset role;
set role anon;
select 'anon cat_hours çağırabilir', count(*) from cat_hours();
