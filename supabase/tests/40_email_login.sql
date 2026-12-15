-- Otomatik denetim (0008): kayıt bilgisinden kullanıcı adı, kullanıcı adı/şifreyle e-posta çözümleme, deneme sınırı.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema t;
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
grant usage on schema t to anon, authenticated;
grant execute on all functions in schema t to anon, authenticated;

-- Yeni hesap: gerçek e-posta + kayıt bilgisinde kullanıcı adı
insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-00000000000a', 'zeynep@example.com', extensions.crypt('dogru-sifre', extensions.gen_salt('bf')), '{"username":"pamuk_avcisi"}');
select t.eq('kayıtta kullanıcı adı yazıldı', (select username from profiles where id = 'a0000000-0000-0000-0000-00000000000a'), 'pamuk_avcisi');
-- Eski hesap: iç adres
insert into auth.users (id, email, encrypted_password) values
  ('b0000000-0000-0000-0000-00000000000b', 'tekir@users.catstanbul.invalid', extensions.crypt('eski-sifre1', extensions.gen_salt('bf')));
select t.eq('eski hesapta kullanıcı adı', (select username from profiles where id = 'b0000000-0000-0000-0000-00000000000b'), 'tekir');
-- Aynı adı ikinci kez almak: tüm kayıt reddedilir
select t.fails('aynı kullanıcı adı reddedilir',
  $$insert into auth.users (id, email, raw_user_meta_data) values ('c0000000-0000-0000-0000-00000000000c', 'x@example.com', '{"username":"pamuk_avcisi"}')$$, 'duplicate key');
-- Kullanıcı adı sonradan değişmez
update auth.users set raw_user_meta_data = '{"username":"baska_ad"}' where id = 'a0000000-0000-0000-0000-00000000000a';
select t.eq('kullanıcı adı sabit', (select username from profiles where id = 'a0000000-0000-0000-0000-00000000000a'), 'pamuk_avcisi');
-- Eski hesap gerçek e-posta ekler: kullanıcı adı korunur
update auth.users set email = 'tekir.sahibi@example.com' where id = 'b0000000-0000-0000-0000-00000000000b';
select t.eq('e-posta ekleyince ad korunur', (select username from profiles where id = 'b0000000-0000-0000-0000-00000000000b'), 'tekir');

set role anon;
select set_config('request.headers', '{"x-forwarded-for":"203.0.113.7, 10.0.0.1"}', false);
select t.eq('doğru şifre -> e-posta', login_email('Pamuk_Avcisi', 'dogru-sifre'), 'zeynep@example.com');
select t.eq('@ ile de olur', login_email('@pamuk_avcisi', 'dogru-sifre'), 'zeynep@example.com');
select t.eq('yanlış şifre -> boş', login_email('pamuk_avcisi', 'yanlis'), null::text);
select t.eq('olmayan ad -> boş', login_email('yok_boyle', 'dogru-sifre'), null::text);
select t.eq('eski hesap yeni e-postayla', login_email('tekir', 'eski-sifre1'), 'tekir.sahibi@example.com');
select t.fails('deneme tablosu kapalı', 'select count(*) from public.login_attempts', 'permission denied');
select t.fails('auth.users okunamaz', 'select email from auth.users', 'permission denied');
-- 8 yanlış denemeden sonra doğru şifre de beklemeye girer
select login_email('pamuk_avcisi', 'yanlis' || g) from generate_series(1, 7) g;
select t.fails('deneme sınırı', $$select login_email('pamuk_avcisi', 'dogru-sifre')$$, 'rate_limited');
select t.eq('başka ad etkilenmez', login_email('tekir', 'eski-sifre1'), 'tekir.sahibi@example.com');
reset role;
