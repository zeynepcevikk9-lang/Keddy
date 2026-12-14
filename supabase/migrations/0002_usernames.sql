-- Catstanbul: Twitter gibi benzersiz kullanıcı adı + şifreyle giriş
-- 0001_init.sql'den sonra Supabase panelinde SQL Editor'e yapıştırıp çalıştırın.
--
-- Nasıl çalışır:
--   Supabase Auth e-posta + şifreyle çalışır. Uygulama kullanıcı adından gerçek olmayan bir
--   iç adres türetir: "pamuk_avcisi" -> "pamuk_avcisi@users.catstanbul.invalid".
--   ".invalid" alan adı tanım gereği hiçbir yere teslim edilemez; bu adrese asla e-posta gitmez.
--   Kullanıcı adı yalnızca bu tetikleyiciyle (giriş adresinden) yazılır; istemci elle değiştiremez,
--   böylece kartlarda görünen @ad ile giriş yapılan ad hep aynıdır.
--
-- Panelde gerekli ayar: Authentication -> Sign In / Providers -> Email -> "Confirm email" KAPALI.
-- (Açık kalırsa Supabase bu sahte adrese onay e-postası göndermeye çalışır ve kayıt hata verir.)

alter table public.profiles
  add column username text unique
  check (username ~ '^[a-z0-9_]{3,20}$');

-- İstemci yalnızca takma adı yazabilir; kullanıcı adı sütunu tetikleyiciye ait.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, nickname), update (id, nickname) on public.profiles to authenticated;

create or replace function public.sync_username_from_email()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uname text;
begin
  if new.email is not null and lower(new.email) like '%@users.catstanbul.invalid' then
    uname := split_part(lower(new.email), '@', 1);
    insert into public.profiles (id, username) values (new.id, uname)
    on conflict (id) do update set username = excluded.username;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_username on auth.users;
create trigger on_auth_user_username
  after insert or update of email on auth.users
  for each row execute function public.sync_username_from_email();

-- Kayıt formunda "bu ad boş mu?" kontrolü. Yalnızca evet/hayır döner, kimseyi listelemez.
create or replace function public.username_available(name text)
returns boolean language sql stable security definer set search_path = public as $$
  select lower(name) ~ '^[a-z0-9_]{3,20}$'
     and not exists (select 1 from public.profiles where username = lower(name))
     and not exists (select 1 from auth.users where lower(email) = lower(name) || '@users.catstanbul.invalid');
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Kartlarda ve yorumlarda kullanıcı adı varsa "@ad", yoksa eski takma ad görünür.
-- Sütun adları aynı kaldığı için uygulama tarafında başka değişiklik gerekmez.
create or replace view public.cats_public with (security_invoker = true) as
  select c.id, c.name, c.area, c.lat, c.lng, c.photo_path, c.first_discoverer,
         coalesce('@' || p.username, p.nickname) as first_discoverer_nickname, c.sighter_count, c.created_at
  from public.cats c left join public.profiles p on p.id = c.first_discoverer;

create or replace view public.comments_public with (security_invoker = true) as
  select cm.id, cm.cat_id, cm.user_id, coalesce('@' || p.username, p.nickname) as author_nickname, cm.body, cm.tags, cm.created_at
  from public.comments cm left join public.profiles p on p.id = cm.user_id;
