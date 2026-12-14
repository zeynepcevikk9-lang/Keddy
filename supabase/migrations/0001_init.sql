-- Catstanbul ilk şema (Supabase / Postgres)
-- Supabase panelinde SQL Editor'e yapıştırıp çalıştırın ya da `supabase db push` kullanın.
-- Gerekli panel ayarları README'de: Anonim giriş, E-posta, Google sağlayıcısı, "Manual linking".

-- ---------------------------------------------------------------
-- Konum gizliliği: koordinatlar ~150 m'lik ızgara hücresinin merkezine yuvarlanır.
-- İstemci de aynısını yapar (src/lib/geo.ts); sunucu bunu zorunlu kılar.
-- ---------------------------------------------------------------
create or replace function public.snap_coords()
returns trigger language plpgsql as $$
begin
  new.lat := round(((floor(new.lat / 0.00135) + 0.5) * 0.00135)::numeric, 6)::double precision;
  new.lng := round(((floor(new.lng / 0.0018) + 0.5) * 0.0018)::numeric, 6)::double precision;
  return new;
end $$;

-- ---------------------------------------------------------------
-- Profiller (takma ad + seviye; seviye istemcide görmelerden hesaplanır)
-- ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text unique check (char_length(nickname) between 2 and 24),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles readable" on public.profiles for select using (true);
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------------
-- Kediler: her gerçek kedi tek bir ortak karakter
-- ---------------------------------------------------------------
create table public.cats (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  area text check (char_length(area) <= 40),
  lat double precision not null check (lat between 40.7 and 41.6),   -- İstanbul il sınırı (kaba)
  lng double precision not null check (lng between 27.9 and 29.95),
  photo_path text,
  first_discoverer uuid references auth.users on delete set null default auth.uid(),
  sighter_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index cats_lat_lng on public.cats (lat, lng);
create trigger cats_snap before insert or update of lat, lng on public.cats
  for each row execute function public.snap_coords();

create or replace function public.cats_force_discoverer()
returns trigger language plpgsql as $$
begin
  new.first_discoverer := auth.uid();
  new.sighter_count := 0;
  new.created_at := now();
  return new;
end $$;
create trigger cats_discoverer before insert on public.cats
  for each row execute function public.cats_force_discoverer();

alter table public.cats enable row level security;
create policy "cats readable" on public.cats for select using (true);
-- Misafir (anonim) kullanıcılar da kedi keşfedebilir.
create policy "cats insert" on public.cats for insert to authenticated with check (first_discoverer = auth.uid());
-- Güncelleme/silme ilk sürümde yok (isim oylaması sonraki sürüm).

-- ---------------------------------------------------------------
-- Görmeler: yalnızca sahibi görür
-- ---------------------------------------------------------------
create table public.sightings (
  id uuid primary key default gen_random_uuid(),
  cat_id uuid not null references public.cats on delete cascade,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  lat double precision not null,
  lng double precision not null,
  photo_path text,
  created_at timestamptz not null default now()
);
create index sightings_cat on public.sightings (cat_id);
create index sightings_user on public.sightings (user_id);
create trigger sightings_snap before insert on public.sightings
  for each row execute function public.snap_coords();

alter table public.sightings enable row level security;
create policy "own sightings read" on public.sightings for select to authenticated using (user_id = auth.uid());
create policy "own sightings insert" on public.sightings for insert to authenticated with check (user_id = auth.uid());

-- Farklı kişi sayısı ("doğrulandı" rozeti için). RLS'i aşması gerektiği için security definer.
create or replace function public.bump_sighter_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.sightings s
    where s.cat_id = new.cat_id and s.user_id = new.user_id and s.id <> new.id
  ) then
    update public.cats set sighter_count = sighter_count + 1 where id = new.cat_id;
  end if;
  return new;
end $$;
create trigger sightings_count after insert on public.sightings
  for each row execute function public.bump_sighter_count();

-- ---------------------------------------------------------------
-- Bağ: kullanıcıya özel takma ad
-- ---------------------------------------------------------------
create table public.bonds (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  cat_id uuid not null references public.cats on delete cascade,
  nickname text check (char_length(nickname) <= 24),
  primary key (user_id, cat_id)
);
alter table public.bonds enable row level security;
create policy "own bonds" on public.bonds for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------
-- Yorumlar: yalnızca o kediyi görmüş kişiler okur ve yazar; yazmak için hesap gerekir
-- ---------------------------------------------------------------
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  cat_id uuid not null references public.cats on delete cascade,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  body text not null default '' check (char_length(body) <= 280),
  tags text[] not null default '{}'
    check (tags <@ array['here_now','looks_hungry','fed_today','looks_healthy']::text[]),
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or cardinality(tags) > 0)
);
create index comments_cat on public.comments (cat_id, created_at desc);
alter table public.comments enable row level security;

create policy "comments read by sighters" on public.comments for select to authenticated
  using (exists (select 1 from public.sightings s where s.cat_id = comments.cat_id and s.user_id = auth.uid()));
create policy "comments insert by registered sighters" on public.comments for insert to authenticated
  with check (
    user_id = auth.uid()
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and exists (select 1 from public.sightings s where s.cat_id = comments.cat_id and s.user_id = auth.uid())
  );
create policy "own comments delete" on public.comments for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------
-- Görünümler (çağıranın yetkileriyle çalışır)
-- ---------------------------------------------------------------
create view public.cats_public with (security_invoker = true) as
  select c.id, c.name, c.area, c.lat, c.lng, c.photo_path, c.first_discoverer,
         p.nickname as first_discoverer_nickname, c.sighter_count, c.created_at
  from public.cats c left join public.profiles p on p.id = c.first_discoverer;

create view public.comments_public with (security_invoker = true) as
  select cm.id, cm.cat_id, cm.user_id, p.nickname as author_nickname, cm.body, cm.tags, cm.created_at
  from public.comments cm left join public.profiles p on p.id = cm.user_id;

-- ---------------------------------------------------------------
-- Fotoğraf deposu: herkes okuyabilir, herkes yalnızca kendi klasörüne yükler
-- (Fotoğraflar tarayıcıda küçültülür; yeniden kodlama EXIF/GPS bilgisini siler.)
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cat-photos', 'cat-photos', true, 2097152, array['image/jpeg','image/webp'])
on conflict (id) do nothing;

create policy "cat photos upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'cat-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "cat photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'cat-photos' and (storage.foldername(name))[1] = auth.uid()::text);
