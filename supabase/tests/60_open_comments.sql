-- Herkese açık yorumlar (0011). Kendi kendini denetler: bir beklenti tutmazsa durur; sonunda "tamam" yazar.
-- Senaryo canlıdaki "Şükrü" gibi: kediyi yalnızca kaydeden Z görmüş; başka hesaplı K yorum yazmak istiyor.
\set ON_ERROR_STOP 1
reset role;
create or replace function pg_temp.expect(label text, got bigint, want bigint) returns void language plpgsql as $$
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

insert into auth.users values ('a1000000-0000-0000-0000-00000000000a'), ('b1000000-0000-0000-0000-00000000000b'), ('91000000-0000-0000-0000-000000000009');

set role authenticated;
select pg_temp.expect('comments_open() açık', (select comments_open()::int), 1);

-- Z kediyi kaydeder ve yorum yazar
select pg_temp.login('a1000000-0000-0000-0000-00000000000a', false);
insert into cats (id, name, area, lat, lng) values ('5c000000-0000-0000-0000-00000000005c', 'Şükrü', 'Beşiktaş', 41.04, 29.0);
insert into sightings (cat_id, lat, lng) values ('5c000000-0000-0000-0000-00000000005c', 41.04, 29.0);
insert into comments (id, cat_id, body) values ('5c000000-0000-0000-0000-0000000000c1', '5c000000-0000-0000-0000-00000000005c', 'Merhaba Şükrü');

-- K kediyi hiç görmedi: okur, yazar, yanıtlar, beğenir, fotoğraf yükler
select pg_temp.login('b1000000-0000-0000-0000-00000000000b', false);
select pg_temp.expect('K görmeden de okur', (select count(*) from comments_public where cat_id = '5c000000-0000-0000-0000-00000000005c'), 1);
insert into comments (cat_id, body) values ('5c000000-0000-0000-0000-00000000005c', 'Ne tatlı!');
insert into comments (cat_id, body, parent_id) values ('5c000000-0000-0000-0000-00000000005c', '@z evet', '5c000000-0000-0000-0000-0000000000c1');
insert into comment_likes (comment_id) values ('5c000000-0000-0000-0000-0000000000c1');
insert into storage.objects (bucket_id, name) values ('comment-photos', 'b1000000-0000-0000-0000-00000000000b/5c000000-0000-0000-0000-00000000005c/p.jpg');
select pg_temp.expect('K yorumu, yanıtı, Z yorumu', (select count(*) from comments_public where cat_id = '5c000000-0000-0000-0000-00000000005c'), 3);
select pg_temp.expect('beğeni sayısı', (select like_count from comments_public where id = '5c000000-0000-0000-0000-0000000000c1'), 1);
select pg_temp.expect_error('K başkasının klasörüne fotoğraf koyamaz',
  $q$insert into storage.objects (bucket_id, name) values ('comment-photos', 'a1000000-0000-0000-0000-00000000000a/5c000000-0000-0000-0000-00000000005c/x.jpg')$q$, 'row-level security');
select pg_temp.expect_error('K olmayan kedinin klasörüne fotoğraf koyamaz',
  $q$insert into storage.objects (bucket_id, name) values ('comment-photos', 'b1000000-0000-0000-0000-00000000000b/00000000-0000-0000-0000-000000000000/x.jpg')$q$, 'row-level security');
select pg_temp.expect_error('K başkası adına yazamaz',
  $q$insert into comments (cat_id, user_id, body) values ('5c000000-0000-0000-0000-00000000005c', 'a1000000-0000-0000-0000-00000000000a', 'sahte')$q$, 'row-level security');
delete from comments where id = '5c000000-0000-0000-0000-0000000000c1';
select pg_temp.expect('K Z''nin yorumunu silemez', (select count(*) from comments where id = '5c000000-0000-0000-0000-0000000000c1'), 1);

-- Z, K'nın yorumunu okur
select pg_temp.login('a1000000-0000-0000-0000-00000000000a', false);
select pg_temp.expect('Z, K''nın yorumunu görür', (select count(*) from comments_public where body = 'Ne tatlı!'), 1);

-- Misafir okur ama yazamaz
select pg_temp.login('91000000-0000-0000-0000-000000000009', true);
select pg_temp.expect('misafir okur', (select count(*) from comments_public where cat_id = '5c000000-0000-0000-0000-00000000005c'), 3);
select pg_temp.expect_error('misafir yazamaz',
  $q$insert into comments (cat_id, body) values ('5c000000-0000-0000-0000-00000000005c', 'misafir')$q$, 'row-level security');
select pg_temp.expect_error('misafir beğenemez',
  $q$insert into comment_likes (comment_id) values ('5c000000-0000-0000-0000-0000000000c1')$q$, 'row-level security');

-- Gizlenmiş kediye yeni yorum yazılmaz
reset role;
update cats set hidden = true where id = '5c000000-0000-0000-0000-00000000005c';
set role authenticated;
select pg_temp.login('b1000000-0000-0000-0000-00000000000b', false);
select pg_temp.expect_error('gizlenmiş kediye yorum yazılmaz',
  $q$insert into comments (cat_id, body) values ('5c000000-0000-0000-0000-00000000005c', 'geç kaldım')$q$, 'row-level security');

-- Giriş yapmamış (anon rol) hiçbir yorumu okuyamaz
reset role;
set role anon;
select pg_temp.expect_error('anon yorum okuyamaz', $q$select count(*) from comments$q$, 'permission denied');
reset role;
\echo tamam
