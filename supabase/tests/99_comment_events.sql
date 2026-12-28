-- Yorum haberleri (0022). Kendi kendini denetler: bir beklenti tutmazsa durur.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
create schema t;
grant usage on schema t to anon, authenticated;
create function t.login(who text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', who, false), set_config('request.jwt.claims', '{"is_anonymous":false}', false);
$$;
create function t.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  raise warning 'ok  %', label;
end $$;
grant execute on all functions in schema t to anon, authenticated;

insert into auth.users (id, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-00000000000a', '{"username":"ayse"}'),
  ('b0000000-0000-0000-0000-00000000000b', '{"username":"bora"}'),
  ('c0000000-0000-0000-0000-00000000000c', '{"username":"cem"}');
insert into public.profiles (id, username) values
  ('a0000000-0000-0000-0000-00000000000a', 'ayse'), ('b0000000-0000-0000-0000-00000000000b', 'bora'), ('c0000000-0000-0000-0000-00000000000c', 'cem')
  on conflict (id) do update set username = excluded.username;
insert into cats (id, name, area, lat, lng, first_discoverer) values
  ('00000000-0000-0000-0000-0000000000c1', 'Pamuk', 'Moda', 40.9836, 29.0257, 'a0000000-0000-0000-0000-00000000000a');

set role authenticated;
select t.login('a0000000-0000-0000-0000-00000000000a');
insert into comments (id, cat_id, body) values ('11111111-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'Çok tatlı');
insert into comment_likes (comment_id) values ('11111111-0000-0000-0000-000000000001');
insert into comments (cat_id, body, parent_id) values ('00000000-0000-0000-0000-0000000000c1', 'Bugün de gördüm', '11111111-0000-0000-0000-000000000001');
select t.eq('kendi beğenim ve yanıtım haber değil', (select count(*) from my_comment_events(null)), 0::bigint);

select t.login('b0000000-0000-0000-0000-00000000000b');
insert into comment_likes (comment_id) values ('11111111-0000-0000-0000-000000000001');
insert into comments (id, cat_id, body, parent_id) values ('11111111-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1', 'Evet', '11111111-0000-0000-0000-000000000001');
select t.eq('B: kendi yaptığı ona haber değil', (select count(*) from my_comment_events(null)), 0::bigint);

select t.login('c0000000-0000-0000-0000-00000000000c');
insert into comments (cat_id, body, parent_id) values ('00000000-0000-0000-0000-0000000000c1', '@bora katılıyorum', '11111111-0000-0000-0000-000000000001');
select t.eq('C: ona haber yok', (select count(*) from my_comment_events(null)), 0::bigint);

select t.login('b0000000-0000-0000-0000-00000000000b');
select t.eq('B: "@bora" yanıtı haberdir', (select string_agg(kind || ' ' || by || ' ' || cat_name, ',') from my_comment_events(null)), 'reply @cem Pamuk');

select t.login('a0000000-0000-0000-0000-00000000000a');
select t.eq('A: 1 beğeni, 2 yanıt', (select string_agg(kind || ' ' || by, ',' order by kind, by) from my_comment_events(null)), 'like @bora,reply @bora,reply @cem');
select t.eq('A: okunduktan sonra yok', (select count(*) from my_comment_events((select max(at) from my_comment_events(null)))), 0::bigint);

reset role;
update comments set hidden = true where id = '11111111-0000-0000-0000-000000000002';
set role authenticated;
select t.eq('gizlenen yanıt haber değil', (select count(*) from my_comment_events(null) where by = '@bora' and kind = 'reply'), 0::bigint);
reset role;
update cats set hidden = true;
set role authenticated;
select t.eq('gizlenen kedi haber değil', (select count(*) from my_comment_events(null)), 0::bigint);
reset role;
select t.eq('oturumsuz çağıramaz', has_function_privilege('anon', 'public.my_comment_events(timestamptz)', 'execute'), false);
