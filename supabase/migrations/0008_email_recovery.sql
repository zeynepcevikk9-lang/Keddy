-- Keddy: kayıtta e-posta (şifre sıfırlama için) ve "kullanıcı adı VEYA e-posta" ile giriş.
-- 0001-0007'den SONRA Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Birden çok kez çalıştırmak zararsızdır.
--
-- Ne değişiyor:
--   * Yeni hesaplar Supabase Auth'a GERÇEK e-postayla açılır; kullanıcı adı kayıt sırasında
--     user_metadata.username olarak gelir ve aşağıdaki tetikleyici onu profiles.username'e yazar.
--   * Kullanıcı adı bir kez konur, sonra değişmez (kartlarda görünen @ad sabit kalır).
--   * Eski hesaplar (pamuk@users.catstanbul.invalid gibi iç adresli) aynen çalışır; Profil'den gerçek
--     e-posta eklediklerinde kullanıcı adları korunur.
--   * Kullanıcı adıyla girişte e-posta, yalnızca ŞİFRE DOĞRUYSA döner (login_email). Şifreyi bilmeyen biri
--     bir kullanıcı adının e-postasını öğrenemez. Yanlış denemeler sayılır: aynı kullanıcı adına 15 dakikada
--     8, aynı IP'den 15 dakikada 30 yanlış denemeden sonra fonksiyon "rate_limited" hatası verir.
--   * E-postalar profiles tablosuna (herkese açık) HİÇ yazılmaz; yalnızca auth.users'ta durur.

-- 1) Kullanıcı adını iç adresten (eski hesaplar) ya da kayıt bilgisinden (yeni hesaplar) yaz.
create or replace function public.sync_username_from_email()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uname text;
  current_name text;
begin
  if new.email is not null and lower(new.email) like '%@users.catstanbul.invalid' then
    uname := split_part(lower(new.email), '@', 1);
  else
    uname := lower(new.raw_user_meta_data ->> 'username');
  end if;
  if uname is null or uname !~ '^[a-z0-9_]{3,20}$' then
    return new;
  end if;
  select username into current_name from public.profiles where id = new.id;
  if current_name is not null then
    return new; -- kullanıcı adı bir kez konur; sonradan metadata ya da adres değişse de aynı kalır
  end if;
  -- Ad başkasındaysa benzersizlik kuralı hata verir ve kayıt (Auth işlemi) tümden geri alınır.
  insert into public.profiles (id, username) values (new.id, uname)
  on conflict (id) do update set username = excluded.username where public.profiles.username is null;
  return new;
end $$;

drop trigger if exists on_auth_user_username on auth.users;
create trigger on_auth_user_username
  after insert or update of email, raw_user_meta_data on auth.users
  for each row execute function public.sync_username_from_email();

-- 2) Yanlış giriş denemeleri (yalnızca login_email yazar/okur; uygulamaya kapalı).
create table if not exists public.login_attempts (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists login_attempts_key_at on public.login_attempts (key, at);
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;

-- 3) Kullanıcı adı + şifre -> giriş e-postası. Şifre yanlışsa ya da ad yoksa NULL (ikisi ayırt edilmez).
create or replace function public.login_email(login text, password text)
returns text language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  name text := lower(trim(both from coalesce(login, '')));
  headers json := nullif(current_setting('request.headers', true), '')::json;
  ip text := trim(split_part(coalesce(headers ->> 'cf-connecting-ip', headers ->> 'x-forwarded-for', ''), ',', 1));
  user_fails int;
  ip_fails int;
  u_email text;
  u_hash text;
begin
  name := regexp_replace(name, '^@+', '');
  if name !~ '^[a-z0-9_]{3,20}$' or password is null or length(password) > 200 then
    return null;
  end if;

  delete from public.login_attempts where at < now() - interval '1 day';
  select count(*) filter (where key = 'u:' || name), count(*) filter (where ip <> '' and key = 'ip:' || ip)
    into user_fails, ip_fails
    from public.login_attempts where at > now() - interval '15 minutes';
  if user_fails >= 8 or ip_fails >= 30 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  select u.email, u.encrypted_password into u_email, u_hash
    from auth.users u join public.profiles p on p.id = u.id
   where p.username = name;
  if u_email is null then
    select u.email, u.encrypted_password into u_email, u_hash
      from auth.users u where lower(u.email) = name || '@users.catstanbul.invalid';
  end if;

  if u_email is not null and coalesce(u_hash, '') <> '' and u_hash = crypt(password, u_hash) then
    return u_email;
  end if;

  insert into public.login_attempts (key) values ('u:' || name);
  if ip <> '' then
    insert into public.login_attempts (key) values ('ip:' || ip);
  end if;
  return null;
end $$;
revoke all on function public.login_email(text, text) from public;
grant execute on function public.login_email(text, text) to anon, authenticated;
