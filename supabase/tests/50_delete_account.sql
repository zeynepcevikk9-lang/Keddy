-- Otomatik denetim (0009): hesabımı sil.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema t;
create function t.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  raise warning 'ok  %', label;
end $$;
grant usage on schema t to anon, authenticated;
grant execute on all functions in schema t to anon, authenticated;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'silinecek@example.com'),
  ('b0000000-0000-0000-0000-00000000000b', 'kalan@example.com');

-- A kediyi bulur, B de görür.
set role authenticated;
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', false);
insert into public.cats (id, name, area, lat, lng, photo_path)
  values ('c0000000-0000-0000-0000-00000000000c', 'Pamuk', 'Galata', 41.0256, 28.9741, 'a0000000-0000-0000-0000-00000000000a/1.jpg');
insert into public.sightings (cat_id, lat, lng, photo_path) values ('c0000000-0000-0000-0000-00000000000c', 41.0256, 28.9741, 'a0000000-0000-0000-0000-00000000000a/1.jpg');
select set_config('request.jwt.claim.sub', 'b0000000-0000-0000-0000-00000000000b', false);
insert into public.sightings (cat_id, lat, lng, photo_path) values ('c0000000-0000-0000-0000-00000000000c', 41.0256, 28.9741, 'b0000000-0000-0000-0000-00000000000b/2.jpg');

-- Sınama çağrısı hiçbir şey silmez.
select set_config('request.jwt.claim.sub', 'a0000000-0000-0000-0000-00000000000a', false);
select t.eq('sınama çağrısı', public.delete_my_account(false), true);
reset role;
select t.eq('sınamada hesap duruyor', (select count(*) from auth.users where id = 'a0000000-0000-0000-0000-00000000000a'), 1::bigint);

set role authenticated;
select t.eq('hesap silindi', public.delete_my_account(true), true);
reset role;
select t.eq('auth kaydı yok', (select count(*) from auth.users where id = 'a0000000-0000-0000-0000-00000000000a'), 0::bigint);
select t.eq('profil yok', (select count(*) from public.profiles where id = 'a0000000-0000-0000-0000-00000000000a'), 0::bigint);
select t.eq('görmeleri yok', (select count(*) from public.sightings where user_id = 'a0000000-0000-0000-0000-00000000000a'), 0::bigint);
select t.eq('kedi kaldı', (select count(*) from public.cats where id = 'c0000000-0000-0000-0000-00000000000c'), 1::bigint);
select t.eq('bulan kişi boşaldı', (select first_discoverer from public.cats where id = 'c0000000-0000-0000-0000-00000000000c'), null::uuid);
select t.eq('kapak B''nin fotoğrafı', (select photo_path from public.cats where id = 'c0000000-0000-0000-0000-00000000000c'), 'b0000000-0000-0000-0000-00000000000b/2.jpg');
select t.eq('kişi sayısı 1', (select sighter_count from public.cats where id = 'c0000000-0000-0000-0000-00000000000c'), 1);
select t.eq('B duruyor', (select count(*) from public.sightings where user_id = 'b0000000-0000-0000-0000-00000000000b'), 1::bigint);

-- Oturumsuz çağrı reddedilir.
set role anon;
do $$ begin
  perform public.delete_my_account(true);
  raise exception 'FAIL anon çağırabildi';
exception when insufficient_privilege then raise warning 'ok  anon reddedildi';
end $$;
