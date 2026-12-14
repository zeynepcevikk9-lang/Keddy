-- Benzer kediler, çift kayıtlar ve puan şişirmeye karşı kurallar.
-- Supabase panelinde SQL Editor'e yapıştırıp çalıştırın (0001 → 0002 → 0003 → 0004 → 0005 sırasıyla).
-- Çalıştırılmazsa uygulama eskisi gibi çalışır; renk etiketi ve "yanlış / çift kayıt" bildirimi gizli kalır.
--
-- Ne ekler:
--   * cats.coat: renk/desen etiketi (tekir, siyah, beyaz, sarı, ...). "Bu kedi mi?" listesini daraltır.
--   * Görme kuralları (sunucuda zorunlu):
--       - aynı kişi aynı kediyi 30 dakikada bir kez kaydedebilir (seviye/görev şişirilemez),
--       - görme zamanı sunucu saatidir (geçmiş tarihli görmeyle bağ seviyesi kazanılamaz),
--       - görme yeri kedinin ~1 km yakınında olmalı (uzaktan kedi "görüp" yorumlara erişilemez),
--       - kişi başına günde en çok 100 görme ve 30 yeni kedi.
--   * Bildirim ve birleştirme: "Bu kedi zaten kayıtlı" / "Kedi değil" / "Uygunsuz fotoğraf".
--       - Yalnızca hesaplı ve o kediyi görmüş kişiler bildirir, günde en çok 10 bildirim.
--       - 3 farklı kişi aynı çifti bildirince yeni kayıt eskisine birleşir (görmeler, yorumlar, takma adlar taşınır).
--       - Yeni kaydı açan kişi kendi kaydını bildirirse hemen birleşir/gizlenir (kendi hatasını düzeltir).
--       - 3 farklı kişi "kedi değil / uygunsuz" derse kedi haritadan gizlenir.
--       - Her zaman yeni kayıt eskisine katılır; ilk keşfedenin adı ve kedinin adı korunur.

-- ---------------------------------------------------------------
-- Kedi sütunları
-- ---------------------------------------------------------------
alter table public.cats add column if not exists coat text;
alter table public.cats drop constraint if exists cats_coat_check;
alter table public.cats add constraint cats_coat_check
  check (coat is null or coat in ('tabby','black','white','ginger','grey','blackWhite','calico','tortie','cream','other'));
alter table public.cats add column if not exists merged_into uuid references public.cats on delete set null;
alter table public.cats add column if not exists hidden boolean not null default false;

-- İstemci (authenticated/anon rolü) bu alanları kendisi belirleyemez; günlük yeni kedi sınırı.
create or replace function public.cats_insert_guard()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.merged_into := null;
    new.hidden := false;
    if (select count(*) from public.cats c
        where c.first_discoverer = auth.uid() and c.created_at > now() - interval '1 day') >= 30 then
      raise exception 'keddy:rate_limit';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists cats_guard on public.cats;
create trigger cats_guard before insert on public.cats
  for each row execute function public.cats_insert_guard();

-- Renk etiketi: ilk keşfeden her zaman, kediyi görmüş biri ise etiket boşken ekleyebilir.
create or replace function public.set_cat_coat(p_cat uuid, p_coat text)
returns void language plpgsql security definer set search_path = public as $$
declare c public.cats;
begin
  select * into c from public.cats where id = p_cat;
  if c.id is null or c.merged_into is not null or c.hidden then raise exception 'keddy:cat_gone'; end if;
  if not exists (select 1 from public.sightings s where s.cat_id = p_cat and s.user_id = auth.uid()) then
    raise exception 'keddy:need_sighting';
  end if;
  if c.coat is not null and c.first_discoverer is distinct from auth.uid() then
    raise exception 'keddy:bad_report';
  end if;
  update public.cats set coat = p_coat where id = p_cat;
end $$;
revoke all on function public.set_cat_coat(uuid, text) from public;
grant execute on function public.set_cat_coat(uuid, text) to authenticated;

-- ---------------------------------------------------------------
-- Görme kuralları
-- ---------------------------------------------------------------
create or replace function public.sightings_guard()
returns trigger language plpgsql as $$
declare c public.cats;
begin
  if current_user not in ('authenticated', 'anon') then
    return new; -- yönetici/içe aktarma betikleri serbest
  end if;
  new.created_at := now();
  new.user_id := auth.uid();
  select * into c from public.cats where id = new.cat_id;
  -- Eski bir bağlantıdan birleşmiş kediye görme gelirse hayatta kalan kediye yazılır.
  if c.merged_into is not null then
    select * into c from public.cats where id = c.merged_into;
    new.cat_id := c.id;
  end if;
  if c.id is null or c.hidden then
    raise exception 'keddy:cat_gone';
  end if;
  if abs(new.lat - c.lat) > 0.009 or abs(new.lng - c.lng) > 0.012 then -- ~1 km
    raise exception 'keddy:too_far';
  end if;
  if exists (select 1 from public.sightings s
             where s.user_id = new.user_id and s.cat_id = new.cat_id
               and s.created_at > now() - interval '30 minutes') then
    raise exception 'keddy:cooldown';
  end if;
  if (select count(*) from public.sightings s
      where s.user_id = new.user_id and s.created_at > now() - interval '1 day') >= 100 then
    raise exception 'keddy:rate_limit';
  end if;
  return new;
end $$;
-- Adı "sightings_guard": tetikleyiciler ada göre sırayla çalışır, hücreye yuvarlamadan (sightings_snap) önce.
drop trigger if exists sightings_guard on public.sightings;
create trigger sightings_guard before insert on public.sightings
  for each row execute function public.sightings_guard();

-- Görmeler sonradan değiştirilemez (zaten güncelleme kuralı yok; açıkça kapatılır).
revoke update on public.sightings from anon, authenticated;

-- ---------------------------------------------------------------
-- Bildirimler
-- ---------------------------------------------------------------
create table if not exists public.cat_reports (
  id uuid primary key default gen_random_uuid(),
  cat_id uuid not null references public.cats on delete cascade,      -- bildirilen kayıt (çift kayıtta YENİ olan)
  reporter uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('duplicate', 'not_a_cat', 'inappropriate')),
  duplicate_of uuid references public.cats on delete cascade,         -- çift kayıtta ESKİ olan
  created_at timestamptz not null default now(),
  unique (cat_id, reporter),
  check ((kind = 'duplicate') = (duplicate_of is not null)),
  check (duplicate_of is null or duplicate_of <> cat_id)
);
create index if not exists cat_reports_reporter on public.cat_reports (reporter, created_at desc);
alter table public.cat_reports enable row level security;
-- Herkes yalnızca kendi bildirimlerini görür; yazma yalnızca report_cat() ile.
drop policy if exists "own reports read" on public.cat_reports;
create policy "own reports read" on public.cat_reports for select to authenticated using (reporter = auth.uid());
revoke insert, update, delete on public.cat_reports from anon, authenticated;

-- Birleştirme (yalnızca report_cat çağırır; dışarıya açık değil).
create or replace function public.merge_cats(p_duplicate uuid, p_survivor uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.sightings set cat_id = p_survivor where cat_id = p_duplicate;
  update public.comments set cat_id = p_survivor where cat_id = p_duplicate;
  insert into public.bonds (user_id, cat_id, nickname)
    select user_id, p_survivor, nickname from public.bonds where cat_id = p_duplicate
    on conflict (user_id, cat_id) do update
      set nickname = coalesce(public.bonds.nickname, excluded.nickname);
  delete from public.bonds where cat_id = p_duplicate;
  update public.cats set merged_into = p_survivor where merged_into = p_duplicate;
  update public.cats s set
      sighter_count = (select count(distinct user_id) from public.sightings where cat_id = p_survivor),
      photo_path = coalesce(s.photo_path, d.photo_path),
      coat = coalesce(s.coat, d.coat)
    from public.cats d
    where s.id = p_survivor and d.id = p_duplicate;
  update public.cats set merged_into = p_survivor, sighter_count = 0 where id = p_duplicate;
end $$;
revoke all on function public.merge_cats(uuid, uuid) from public, anon, authenticated;

-- Bildirim: 'recorded' (kaydedildi), 'merged' (birleşti) ya da 'hidden' (gizlendi) döner.
create or replace function public.report_cat(p_cat uuid, p_kind text, p_duplicate_of uuid default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  a public.cats;
  b public.cats;
  dup public.cats;
  keep public.cats;
  n int;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'keddy:need_account';
  end if;
  if p_kind not in ('duplicate', 'not_a_cat', 'inappropriate') then raise exception 'keddy:bad_report'; end if;
  if (select count(*) from public.cat_reports r where r.reporter = me and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'keddy:rate_limit';
  end if;
  select * into a from public.cats where id = p_cat for update;
  if a.id is null or a.merged_into is not null or a.hidden then raise exception 'keddy:cat_gone'; end if;
  if not exists (select 1 from public.sightings s where s.cat_id = p_cat and s.user_id = me) then
    raise exception 'keddy:need_sighting';
  end if;

  if p_kind = 'duplicate' then
    if p_duplicate_of is null or p_duplicate_of = p_cat then raise exception 'keddy:bad_report'; end if;
    select * into b from public.cats where id = p_duplicate_of for update;
    if b.id is null or b.merged_into is not null or b.hidden then raise exception 'keddy:cat_gone'; end if;
    if abs(a.lat - b.lat) > 0.0055 or abs(a.lng - b.lng) > 0.0072 then raise exception 'keddy:too_far'; end if; -- ~600 m
    -- Her zaman yeni kayıt eskisine katılır.
    if (a.created_at, a.id) < (b.created_at, b.id) then keep := a; dup := b; else keep := b; dup := a; end if;
    if exists (select 1 from public.cat_reports where cat_id = dup.id and reporter = me) then
      raise exception 'keddy:already_reported';
    end if;
    insert into public.cat_reports (cat_id, reporter, kind, duplicate_of) values (dup.id, me, 'duplicate', keep.id);
    select count(distinct reporter) into n from public.cat_reports
      where cat_id = dup.id and kind = 'duplicate' and duplicate_of = keep.id;
    if n >= 3 or dup.first_discoverer = me then
      perform public.merge_cats(dup.id, keep.id);
      return 'merged';
    end if;
    return 'recorded';
  end if;

  if exists (select 1 from public.cat_reports where cat_id = p_cat and reporter = me) then
    raise exception 'keddy:already_reported';
  end if;
  insert into public.cat_reports (cat_id, reporter, kind) values (p_cat, me, p_kind);
  select count(distinct reporter) into n from public.cat_reports
    where cat_id = p_cat and kind in ('not_a_cat', 'inappropriate');
  if n >= 3 or a.first_discoverer = me then
    update public.cats set hidden = true where id = p_cat;
    return 'hidden';
  end if;
  return 'recorded';
end $$;
revoke all on function public.report_cat(uuid, text, uuid) from public;
grant execute on function public.report_cat(uuid, text, uuid) to authenticated;

-- Birleşmiş bir kedinin güncel kimliği (eski bağlantılar için). Gizli kediler için null.
create or replace function public.resolve_cat(p_cat uuid)
returns uuid language sql stable security definer set search_path = public as $$
  with recursive chain(id, merged_into, hidden, depth) as (
    select id, merged_into, hidden, 0 from public.cats where id = p_cat
    union all
    select c.id, c.merged_into, c.hidden, chain.depth + 1
    from public.cats c join chain on c.id = chain.merged_into
    where chain.depth < 20
  )
  select case when hidden then null else id end from chain where merged_into is null limit 1
$$;
grant execute on function public.resolve_cat(uuid) to anon, authenticated;

-- ---------------------------------------------------------------
-- Görünüm: birleşmiş ve gizlenmiş kediler listelenmez; renk etiketi eklenir.
-- Kullanıcı adı girişi (0002_usernames.sql) kuruluysa keşfeden adı "@kullanıcıadı" olarak kalır.
-- ---------------------------------------------------------------
do $$
declare who text := 'p.nickname';
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles' and column_name = 'username') then
    who := 'coalesce(''@'' || p.username, p.nickname)';
  end if;
  execute format($v$
    create or replace view public.cats_public with (security_invoker = true) as
      select c.id, c.name, c.area, c.lat, c.lng, c.photo_path, c.first_discoverer,
             %s as first_discoverer_nickname, c.sighter_count, c.created_at, c.coat
      from public.cats c left join public.profiles p on p.id = c.first_discoverer
      where c.merged_into is null and not c.hidden
  $v$, who);
end $$;

-- Yorum fotoğrafları kedinin klasöründe durur; birleşmiş kedinin fotoğraflarını
-- hayatta kalan kediyi görenler açabilsin.
drop policy if exists "comment photos read by sighters" on storage.objects;
create policy "comment photos read by sighters" on storage.objects for select to authenticated
  using (
    bucket_id = 'comment-photos'
    and exists (select 1 from public.sightings s
                where s.user_id = auth.uid()
                  and s.cat_id = case when (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                                      then public.resolve_cat(((storage.foldername(name))[2])::uuid) end)
  );
