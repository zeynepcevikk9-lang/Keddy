-- Haftanın kedi kaşifi (0020). Kendi kendini denetler: bir beklenti tutmazsa durur; sonunda "tamam" yazar.
\set ON_ERROR_STOP 1
reset role;
create schema t; grant usage on schema t to anon, authenticated;
create function t.expect(label text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;
create function t.fails(label text, q text, want text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if position(want in sqlerrm) = 0 then raise exception 'BEKLENTI TUTMADI: % (hata: %)', label, sqlerrm; end if;
    raise notice 'ok: %', label; return;
  end;
  raise exception 'BEKLENTI TUTMADI: % (hata bekleniyordu)', label;
end $$;
create function t.login(n text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', n || '1000000-0000-0000-0000-000000000000', false)
$$;

-- Kullanıcı adı: aynı ad ikinci kez alınamaz (büyük harf, yarış, sahte istemci dahil).
insert into auth.users (id, email, raw_user_meta_data) values
  ('a1000000-0000-0000-0000-000000000000', 'a@example.com', '{"username":"ayse"}'),
  ('b1000000-0000-0000-0000-000000000000', 'b@example.com', '{"username":"burak"}'),
  ('c1000000-0000-0000-0000-000000000000', 'c@example.com', '{"username":"ceren"}'),
  ('d1000000-0000-0000-0000-000000000000', 'd@example.com', '{"username":"deniz"}'),
  ('e1000000-0000-0000-0000-000000000000', null, '{}');
select t.expect('alınmış ad boş değil', username_available('ayse')::text, 'false');
select t.expect('büyük harfle de boş değil', username_available('AYSE')::text, 'false');
select t.expect('yeni ad boş', username_available('ayse_2')::text, 'true');
select t.fails('uygulamayı atlayıp aynı adla kayıt', $$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'z@example.com', '{"username":"ayse"}')$$, 'duplicate key');
select t.fails('büyük harfle aynı ad', $$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'z@example.com', '{"username":"AySe"}')$$, 'duplicate key');
select t.expect('başarısız kayıttan hesap kalmaz', (select count(*)::text from auth.users where email = 'z@example.com'), '0');
-- Süzgeçten önce alınmış küfürlü bir ad (0019 varsa yeni kayıtta zaten alınamaz)
alter table public.profiles disable trigger user;
update public.profiles set username = 'orospu_34' where username = 'deniz';
alter table public.profiles enable trigger user;

-- Bu haftanın pazartesisi (İstanbul)
create function t.monday() returns timestamptz language sql stable as $$
  select date_trunc('week', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul'
$$;
insert into cats (id, name, area, lat, lng)
  select ('20000000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'Kedi ' || chr(64 + i), 'Moda', 40.98, 29.02 from generate_series(1, 20) i;
create function t.see(who text, i int, at timestamptz, foto boolean default true) returns void language sql as $$
  insert into sightings (cat_id, user_id, lat, lng, created_at, photo_path) values
    (('20000000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, (who || '1000000-0000-0000-0000-000000000000')::uuid, 40.98, 29.02, at, case when foto then who || '/x.jpg' end)
$$;
select set_config('request.jwt.claim.sub', '', false);
-- Ayşe: aynı kedi iki kez + iki kedi + fotoğrafsız bir görme = 3
select t.see('a', 1, t.monday()), t.see('a', 1, t.monday() + interval '40 minutes'), t.see('a', 2, t.monday()), t.see('a', 3, t.monday()), t.see('a', 4, t.monday(), false);
-- Burak: bir günde 14 kedi = 10
select t.see('b', i, t.monday() + i * interval '1 second') from generate_series(1, 14) i;
-- Ceren: hiç katılmadı. Küfürlü ad: katılamaz.
select t.see('c', i, t.monday()) from generate_series(1, 5) i;
-- Geçen haftanın birincisi Ayşe; pazartesiden bir saniye önce geçen haftaya sayılır.
select t.see('a', 7, t.monday() - interval '1 second'), t.see('a', 8, t.monday() - interval '2 days'), t.see('b', 7, t.monday() - interval '2 days');
select t.see('b', 9, t.monday() - interval '8 days'), t.see('b', 10, t.monday() - interval '8 days'), t.see('b', 11, t.monday() - interval '8 days');

select t.expect('kimse katılmadıysa liste boş', week_board() ->> 'top', '[]');
set role authenticated;
select t.login('a'); select set_board_member(true); select set_board_member(true);
select t.login('b'); select set_board_member(true);
select t.login('d'); select t.fails('küfürlü ad katılamaz', 'select set_board_member(true)', 'keddy:bad_username');
select t.login('e'); select t.fails('misafir katılamaz', 'select set_board_member(true)', 'keddy:no_username');
select t.fails('üyelik tablosu okunamaz', 'select * from board_members', 'permission denied');
select t.fails('ham sayım çağrılamaz', 'select * from board_week(now())', 'permission denied');
select t.login('a');
select t.expect('liste', (select string_agg(x ->> 'username' || '=' || (x ->> 'cats') || (case when (x ->> 'me')::boolean then '*' else '' end), ',') from jsonb_array_elements(week_board() -> 'top') x), 'burak=10,ayse=3*');
select t.expect('benim sıram', week_board() ->> 'me', '{"cats": 3, "place": 2}');
select t.expect('geçen haftanın birincisi', week_board() ->> 'champion', 'ayse');
select t.expect('yalnızca dört alan döner', (select string_agg(k, ',' order by k) from jsonb_object_keys(week_board() -> 'top' -> 0) k), 'cats,me,place,username');
select t.login('c');
select t.expect('katılmayan listede değil', week_board() ->> 'joined' || coalesce(week_board() ->> 'me', '-'), 'false-');
reset role;
-- Ceren: Moda, 2 saniye sonra Silivri (sayılmaz), 3 saat sonra Sarıyer (olabilir)
begin;
delete from sightings where user_id = 'c1000000-0000-0000-0000-000000000000';
insert into board_members (user_id) values ('c1000000-0000-0000-0000-000000000000');
select t.see('c', 1, t.monday()), t.see('c', 2, t.monday() + interval '2 seconds'), t.see('c', 3, t.monday() + interval '3 hours');
update sightings set lat = 41.07, lng = 28.25 where user_id = 'c1000000-0000-0000-0000-000000000000' and cat_id = '20000000-0000-0000-0000-000000000002';
update sightings set lat = 41.17, lng = 29.05 where user_id = 'c1000000-0000-0000-0000-000000000000' and cat_id = '20000000-0000-0000-0000-000000000003';
select t.expect('imkânsız hızla gidilen kedi sayılmaz', (select cats::text from board_week(t.monday()) where username = 'ceren'), '2');
rollback;
update cats set hidden = true where id = '20000000-0000-0000-0000-000000000001';
select t.login('a');
select t.expect('kedi değil denen düşer', week_board() -> 'me' ->> 'cats', '2');
set role authenticated;
select set_board_member(false);
select t.expect('çıkınca listede yok', (select count(*)::text from jsonb_array_elements(week_board() -> 'top') x where x ->> 'username' = 'ayse'), '0');
select set_board_member(true);
select delete_my_account(true);
reset role;
select t.expect('hesap silinince üyelik de gider', (select count(*)::text from board_members where user_id = 'a1000000-0000-0000-0000-000000000000'), '0');
select t.expect('silinen ad yeniden alınabilir', username_available('ayse')::text, 'true');
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select t.expect('giriş yapmadan liste okunur', jsonb_array_length(week_board() -> 'top')::text, '1');
select t.fails('giriş yapmadan katılınamaz', 'select set_board_member(true)', 'permission denied');
reset role;
\echo tamam
