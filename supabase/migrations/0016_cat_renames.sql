-- 0016: Kedi isimleri el değiştirir ("İsim kralı").
-- 0001 → 0013 sonrasında Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Çalıştırılmazsa uygulama eskisi gibi çalışır; isim geçmişi ve "İsmi değiştir" gizli kalır.
--
-- Kurallar (src/lib/catNames.ts ile aynı; sunucu zorunlu kılar):
--   * İlk bulan ismi verir. Kediyi 5'ten fazla FARKLI günde (en az 6 İstanbul günü) görmüş, hesabı olan
--     biri ismi değiştirebilir. Görmeler zaten 30 dakikada bir sayılır, sunucu saatiyle ve kedinin
--     ~1 km yakınında kaydedilir (0005); aynı gün 100 kez görmek 1 gün sayılır.
--   * Kediyi son 30 gün içinde görmüş olmak gerekir (isim, kediyi hâlâ görenlerde dolaşır).
--   * Şu anki ismi veren kişi kendi ismini değiştiremez.
--   * Yeni isim 3 gün korunur. Aynı kişi aynı kediyi 7 günde bir, toplamda günde en çok 3 kedi adlandırır.
--   * İsim 2–24 karakter; harf, rakam, boşluk, ' - . dışında karakter ve bağlantı yok;
--     küfür/uygunsuz sözcük süzgeci (TR + EN, "s1kt1r", "o r o s p u" gibi yazımlar dahil).
--     Süzgeç yeni kedi eklerken de çalışır.
--   * Her isim geçmişe yazılır (cat_names). Kedi kartında "ismi veren" ve önceki isimler herkese görünür;
--     yalnızca isim, veren kişinin kullanıcı adı ve tarih döner. Hesap silinince isim kalır, veren boşalır.
--   * İsmi değişen kişi uygulamayı açınca haber alır (my_name_events).

-- ---------------------------------------------------------------
-- Süzgeç
-- ---------------------------------------------------------------
-- Karşılaştırma biçimi: küçük harf (Türkçe I/İ doğru), Türkçe harfler sade (ı hariç), rakam/simge harfe, tekrar eden harf tek.
create or replace function public.keddy_fold(p text)
returns text language sql immutable set search_path = public as $$
  select regexp_replace(
    translate(lower(translate(coalesce(p, ''), 'IİÇĞÖŞÜÂÎÛ', 'ıiçğöşüâîû')),
              'çğöşüâîûéèëáàäóòíìúùñ013457@$!', 'cgosuaiueeeaaaooiiuunoieastasi'),
    '(.)\1+', '\1', 'g')
$$;

-- İsim sorunu: null (uygun), 'short', 'long', 'chars' ya da 'bad'. p_max yeni kedide 40, yeniden adlandırmada 24.
create or replace function public.keddy_name_problem(p text, p_max integer default 24)
returns text language plpgsql immutable set search_path = public as $$
declare
  -- Listeler src/lib/catNames.ts ile birebir aynı (tests/catNames.test.ts karşılaştırır).
  bad_exact constant text[] := array['am', 'amk', 'amq', 'aq', 'mk', 'oc', 'pic', 'sik', 'got', 'ipne', 'gavat', 'kahpe', 'sex', 'seks', 'fuck', 'shit', 'cunt', 'dick', 'cock', 'pusy', 'whore', 'slut', 'niger', 'niga', 'fag', 'rape', 'nazi', 'twat', 'penis', 'vagina', 'ashole', 'bastard', 'wanker', 'retard']; -- name-filter:exact
  bad_prefix constant text[] := array['orospu', 'orosbu', 'orspu', 'amcik', 'aminak', 'yarak', 'dalyarak', 'sikt', 'siker', 'sikis', 'sikim', 'sikik', 'sikiy', 'pezeven', 'pezo', 'yavsak', 'gotver', 'kaltak', 'surtuk', 'fahis', 'kerhane', 'tasak', 'ibne', 'fuck', 'motherf', 'bitch', 'shit', 'cunt', 'whore', 'slut', 'porn', 'fagot', 'nigers', 'hitler', 'rapist']; -- name-filter:prefix
  bad_joined constant text[] := array['orospu', 'amcik', 'yarak', 'siktir', 'pezevenk', 'yavsak', 'gotveren', 'kahpe', 'fuck', 'bitch', 'whore', 'fagot', 'porn']; -- name-filter:joined
  v_name text := btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g'));
  f text;
  w text;
begin
  if char_length(v_name) < 2 then return 'short'; end if;
  if char_length(v_name) > p_max then return 'long'; end if;
  if v_name ~ '[<>{}\[\]\\/|#%^&*=+~`"_;:?,@$!()]' or v_name ~ '[[:cntrl:]]'
     or v_name !~ '[^[:digit:][:space:][:punct:]]'
     or v_name ~* '(https?|www\.|\.(com|net|org|tr|io)([^a-z]|$))' then
    return 'chars';
  end if;
  f := public.keddy_fold(v_name);
  foreach w in array regexp_split_to_array(f, '[^a-zı]+') loop
    if w = '' then continue; end if;
    if w = any (bad_exact) then return 'bad'; end if;
    if exists (select 1 from unnest(bad_prefix) b where left(w, char_length(b)) = b) then return 'bad'; end if;
  end loop;
  f := regexp_replace(f, '[^a-zı]', '', 'g');
  if exists (select 1 from unnest(bad_joined) b where strpos(f, b) > 0) then return 'bad'; end if;
  return null;
end $$;

-- ---------------------------------------------------------------
-- Kedi sütunları ve isim geçmişi
-- ---------------------------------------------------------------
alter table public.cats add column if not exists named_by uuid references auth.users on delete set null;
alter table public.cats add column if not exists named_at timestamptz;
update public.cats set named_by = first_discoverer, named_at = created_at where named_at is null;
alter table public.cats alter column named_at set default now();

create table if not exists public.cat_names (
  id uuid primary key default gen_random_uuid(),
  cat_id uuid not null references public.cats on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  named_by uuid references auth.users on delete set null,
  prev_name text,                                              -- null: ilk isim
  prev_by uuid references auth.users on delete set null,      -- bildirim için: ismi elinden alınan kişi
  created_at timestamptz not null default now()
);
create index if not exists cat_names_cat on public.cat_names (cat_id, created_at desc);
create index if not exists cat_names_by on public.cat_names (named_by, created_at desc);
create index if not exists cat_names_prev on public.cat_names (prev_by, created_at desc);
alter table public.cat_names enable row level security;
-- Doğrudan okuma/yazma yok; yalnızca aşağıdaki fonksiyonlar (yalnızca kullanıcı adı döner, kimlik dönmez).
revoke all on public.cat_names from anon, authenticated;

-- Var olan kedilerin ilk isimleri geçmişe.
insert into public.cat_names (cat_id, name, named_by, created_at)
select c.id, c.name, c.first_discoverer, c.created_at
from public.cats c
where not exists (select 1 from public.cat_names n where n.cat_id = c.id);

-- Yeni kedi: isim süzgeci; isim veren = ilk bulan.
create or replace function public.cats_name_guard()
returns trigger language plpgsql as $$
declare problem text;
begin
  if current_user in ('authenticated', 'anon') then
    new.name := btrim(regexp_replace(new.name, '\s+', ' ', 'g'));
    problem := public.keddy_name_problem(new.name, 40);
    if problem is not null and problem <> 'short' then raise exception 'keddy:bad_name'; end if;
  end if;
  new.named_by := new.first_discoverer;
  new.named_at := coalesce(new.created_at, now());
  return new;
end $$;
-- Adı "cats_name_guard": "cats_discoverer"dan (ilk bulanı yazar) sonra çalışır.
drop trigger if exists cats_name_guard on public.cats;
create trigger cats_name_guard before insert on public.cats
  for each row execute function public.cats_name_guard();

create or replace function public.cats_name_history()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.cat_names (cat_id, name, named_by, created_at) values (new.id, new.name, new.named_by, new.named_at);
  return new;
end $$;
drop trigger if exists cats_name_history on public.cats;
create trigger cats_name_history after insert on public.cats
  for each row execute function public.cats_name_history();

-- ---------------------------------------------------------------
-- Kural durumu (ekran ve rename_cat aynı hesabı kullanır)
-- ---------------------------------------------------------------
create or replace function public.rename_status_for(p_cat uuid, p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'days', (select count(distinct (s.created_at at time zone 'Europe/Istanbul')::date)
             from public.sightings s where s.cat_id = p_cat and s.user_id = p_user),
    'last_seen_at', (select max(s.created_at) from public.sightings s where s.cat_id = p_cat and s.user_id = p_user),
    'namer', coalesce((select c.named_by = p_user from public.cats c where c.id = p_cat), false),
    'named_at', (select c.named_at from public.cats c where c.id = p_cat),
    'my_last_rename_at', (select max(n.created_at) from public.cat_names n
                          where n.cat_id = p_cat and n.named_by = p_user and n.prev_name is not null),
    'renames_today', (select count(*) from public.cat_names n
                      where n.named_by = p_user and n.prev_name is not null and n.created_at > now() - interval '1 day')
  )
$$;
revoke all on function public.rename_status_for(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- İsim değiştir: temizlenmiş yeni ismi döner. Hatalar "keddy:<kod>".
-- ---------------------------------------------------------------
create or replace function public.rename_cat(p_cat uuid, p_name text)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c public.cats;
  st jsonb;
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'keddy:need_account';
  end if;
  select * into c from public.cats where id = p_cat for update;
  if c.id is null or c.merged_into is not null or c.hidden then raise exception 'keddy:cat_gone'; end if;
  if public.keddy_name_problem(v_name, 24) is not null then raise exception 'keddy:bad_name'; end if;
  if lower(v_name) = lower(c.name) then raise exception 'keddy:same_name'; end if;

  st := public.rename_status_for(p_cat, me);
  if (st ->> 'namer')::boolean then raise exception 'keddy:already_namer'; end if;
  if (st ->> 'days')::int < 6 then raise exception 'keddy:need_days'; end if;
  if (st ->> 'last_seen_at')::timestamptz < now() - interval '30 days' then raise exception 'keddy:need_recent'; end if;
  if c.named_at > now() - interval '3 days' then raise exception 'keddy:name_fresh'; end if;
  if (st ->> 'my_last_rename_at')::timestamptz > now() - interval '7 days' then raise exception 'keddy:rename_cooldown'; end if;
  if (st ->> 'renames_today')::int >= 3 then raise exception 'keddy:rate_limit'; end if;

  insert into public.cat_names (cat_id, name, named_by, prev_name, prev_by)
    values (p_cat, v_name, me, c.name, c.named_by);
  update public.cats set name = v_name, named_by = me, named_at = now() where id = p_cat;
  return v_name;
end $$;
revoke all on function public.rename_cat(uuid, text) from public;
grant execute on function public.rename_cat(uuid, text) to authenticated;

-- Kedi kartı: isim geçmişi (en yeni başta, en çok 20) + giriş yapmışsa kendi durumu.
create or replace function public.cat_names(p_cat uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c public.cats;
  hist jsonb;
begin
  select * into c from public.cats where id = p_cat;
  if c.id is null or c.merged_into is not null or c.hidden then raise exception 'keddy:cat_gone'; end if;
  select coalesce(jsonb_agg(h order by h.at desc), '[]'::jsonb) into hist from (
    select n.name,
           coalesce('@' || p.username, p.nickname) as by,
           (me is not null and n.named_by = me) as by_me,
           n.created_at as at,
           (n.prev_name is not null) as renamed
    from public.cat_names n
    left join public.profiles p on p.id = n.named_by
    where n.cat_id = p_cat
    order by n.created_at desc
    limit 20
  ) h;
  return jsonb_build_object('history', hist, 'status', case when me is null then null else public.rename_status_for(p_cat, me) end);
end $$;
revoke all on function public.cat_names(uuid) from public;
grant execute on function public.cat_names(uuid) to anon, authenticated;

-- "İsmini değiştirdiler": başkasının elimden aldığı isimler (en çok 20).
create or replace function public.my_name_events(p_since timestamptz)
returns table (cat_id uuid, old_name text, new_name text, by text, at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.cat_id, n.prev_name, n.name, coalesce('@' || p.username, p.nickname), n.created_at
  from public.cat_names n
  join public.cats c on c.id = n.cat_id and c.merged_into is null and not c.hidden
  left join public.profiles p on p.id = n.named_by
  where n.prev_by = auth.uid() and n.named_by is distinct from auth.uid()
    and n.created_at > coalesce(p_since, now() - interval '7 days')
  order by n.created_at desc
  limit 20
$$;
revoke all on function public.my_name_events(timestamptz) from public;
grant execute on function public.my_name_events(timestamptz) to authenticated;

-- Profil: kaç kedinin ismini taşıyorum, kaç isim aldım, kaçını kaybettim ("İsim kralı" = aynı anda 3+).
create or replace function public.my_name_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'held', (select count(*) from public.cats c where c.named_by = auth.uid() and c.merged_into is null and not c.hidden),
    'taken', (select count(*) from public.cat_names n where n.named_by = auth.uid() and n.prev_name is not null),
    'lost', (select count(*) from public.cat_names n where n.prev_by = auth.uid() and n.named_by is distinct from auth.uid())
  )
$$;
revoke all on function public.my_name_stats() from public;
grant execute on function public.my_name_stats() to authenticated;
