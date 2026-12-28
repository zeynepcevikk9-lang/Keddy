-- Misafir yalnızca bakar (0021). Kendi kendini denetler.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
create schema t;
grant usage on schema t to anon, authenticated;
create function t.login(who text, guest boolean) returns void language sql as $$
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

-- H hesaplı; G, 0021'den önce kedi eklemiş, takip etmiş, takma ad vermiş bir misafir.
insert into auth.users (id) values ('a0000000-0000-0000-0000-00000000000a'), ('90000000-0000-0000-0000-000000000009');
insert into cats (id, name, area, lat, lng, first_discoverer) values
  ('00000000-0000-0000-0000-0000000000c1', 'Eski', 'Moda', 40.9836, 29.0257, '90000000-0000-0000-0000-000000000009'),
  ('00000000-0000-0000-0000-0000000000c2', 'Başka', 'Moda', 40.9836, 29.0257, 'a0000000-0000-0000-0000-00000000000a');
insert into sightings (id, cat_id, user_id, lat, lng, photo_path) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', '90000000-0000-0000-0000-000000000009', 40.9836, 29.0257, '90000000-0000-0000-0000-000000000009/a.jpg');
insert into cat_follows (user_id, cat_id) values ('90000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-0000000000c2');
insert into bonds (user_id, cat_id, nickname) values ('90000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-0000000000c1', 'Minnoş');
insert into profiles (id, nickname) values ('90000000-0000-0000-0000-000000000009', 'Eski Dost') on conflict (id) do update set nickname = excluded.nickname;
insert into comments (id, cat_id, user_id, body) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'a0000000-0000-0000-0000-00000000000a', 'selam');

set role authenticated;
select t.login('90000000-0000-0000-0000-000000000009', true);

-- Okur
select t.eq('misafir kedileri okur', (select count(*) from cats_public), 2::bigint);
select t.eq('misafir yorumları okur', (select count(*) from comments_public), 1::bigint);
select t.eq('misafir galeriyi okur', (select count(*) > 0 from cat_gallery('00000000-0000-0000-0000-0000000000c1')), true);
-- Eski verisi durur
select t.eq('eski görmesi durur', (select count(*) from sightings), 1::bigint);
select t.eq('eski takibi durur', (select count(*) from followed_cats()), 1::bigint);
select t.eq('eski takma adı durur', (select nickname from bonds), 'Minnoş');

-- Yazamaz
select t.fails('kedi ekleyemez', $$insert into cats (name, area, lat, lng) values ('Yeni', 'Moda', 40.98, 29.02)$$, 'row-level security');
select t.fails('görme ekleyemez', $$insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000c2', 40.9836, 29.0257)$$, 'row-level security');
select t.fails('kedi fotoğrafı yükleyemez', $$insert into storage.objects (bucket_id, name) values ('cat-photos', '90000000-0000-0000-0000-000000000009/b.jpg')$$, 'row-level security');
select t.fails('yorum fotoğrafı yükleyemez', $$insert into storage.objects (bucket_id, name) values ('comment-photos', '90000000-0000-0000-0000-000000000009/00000000-0000-0000-0000-0000000000c1/b.jpg')$$, 'row-level security');
select t.fails('takip edemez', $$insert into cat_follows (cat_id) values ('00000000-0000-0000-0000-0000000000c1')$$, 'row-level security');
select t.fails('yorum yazamaz', $$insert into comments (cat_id, body) values ('00000000-0000-0000-0000-0000000000c1', 'x')$$, 'row-level security');
select t.fails('beğenemez', $$insert into comment_likes (comment_id) values ('00000000-0000-0000-0000-0000000000e1')$$, 'row-level security');
select t.fails('kediyi bildiremez', $$select report_cat('00000000-0000-0000-0000-0000000000c1', 'not_a_cat')$$, 'keddy:need_account');
select t.fails('yorumu bildiremez', $$select report_comment('00000000-0000-0000-0000-0000000000e1')$$, 'keddy:need_account');
select t.fails('renk etiketi koyamaz', $$select set_cat_coat('00000000-0000-0000-0000-0000000000c1', 'tabby')$$, 'keddy:need_account');
select t.fails('takma ad ekleyemez', $$insert into bonds (cat_id, nickname) values ('00000000-0000-0000-0000-0000000000c2', 'x')$$, 'row-level security');
select t.fails('takma adı upsert ile değiştiremez', $$insert into bonds (cat_id, nickname) values ('00000000-0000-0000-0000-0000000000c1', 'x') on conflict (user_id, cat_id) do update set nickname = excluded.nickname$$, 'row-level security');
update bonds set nickname = 'x';
select t.eq('takma ad update ile de değişmez', (select nickname from bonds), 'Minnoş');
update profiles set nickname = 'Yeni Ad' where id = auth.uid();
select t.eq('profil adı değişmez', (select nickname from profiles where id = auth.uid()), 'Eski Dost');

-- Kendi verisinde söz hakkı sürer: gizleme, takibi bırakma
select set_photo_hidden('00000000-0000-0000-0000-0000000000d1', true);
select t.eq('kendi fotoğrafını gizler', (select gallery_hidden from sightings), true);
delete from cat_follows;
select t.eq('takibi bırakır', (select count(*) from cat_follows), 0::bigint);

-- Hesap açınca (aynı kimlik, yeni anahtar) her şey açılır, eski kartlar yerinde
select t.login('90000000-0000-0000-0000-000000000009', false);
select t.eq('hesap açınca eski görmesi durur', (select count(*) from sightings), 1::bigint);
insert into storage.objects (bucket_id, name) values ('cat-photos', '90000000-0000-0000-0000-000000000009/c.jpg');
insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000c3', 'Yeni', 'Moda', 40.9836, 29.0257);
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000c3', 40.9836, 29.0257);
insert into cat_follows (cat_id) values ('00000000-0000-0000-0000-0000000000c2');
insert into bonds (cat_id, nickname) values ('00000000-0000-0000-0000-0000000000c1', 'Boncuk') on conflict (user_id, cat_id) do update set nickname = excluded.nickname;
select set_cat_coat('00000000-0000-0000-0000-0000000000c1', 'tabby');
insert into comments (cat_id, body) values ('00000000-0000-0000-0000-0000000000c1', 'merhaba');
select t.eq('hesaplı kullanıcı yazar', (select count(*) from sightings), 2::bigint);

-- Misafir hesabını silebilir
select t.login('90000000-0000-0000-0000-000000000009', true);
select t.eq('misafir hesabını siler', delete_my_account(true), true);

-- Dosya iki kez çalıştırılabilir
reset role;
\i migrations/0021_guest_read_only.sql
\echo tamam: 0021
