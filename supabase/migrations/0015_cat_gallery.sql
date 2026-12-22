-- Keddy (0015): kedi başına fotoğraf galerisi.
-- 0001-0013'ten SONRA Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Birden çok kez çalıştırmak zararsızdır.
-- (0014 takip özelliğine ayrıldı; 0015 ondan bağımsızdır, önce ya da sonra çalıştırılabilir.)
-- Çalıştırılmazsa uygulama eskisi gibi yalnızca kapak fotoğrafını gösterir.
--
-- Ne yapar:
--   * Bir kediyi görenlerin görme fotoğrafları kedinin kartında kaydırmalı galeride görünür.
--   * Görmeler tablosu yine yalnızca sahibine açıktır (0001). Galeri cat_gallery() ile okunur ve
--     yalnızca fotoğraf yolu ile GÜN döner: kim çekti, saat ve konum dönmez.
--   * Herkes kendi fotoğrafını galeriden gizleyip yeniden gösterebilir (set_photo_hidden).
--   * Bu dosya çalıştırılmadan ÖNCE çekilmiş fotoğraflar gizli başlar: o fotoğraflar çekilirken
--     yalnızca kapak fotoğrafının görüneceği söylenmişti. Sahibi isterse tek dokunuşla gösterir.
--   * Hesabı olan herkes başkasının fotoğrafını bildirebilir (report_photo, günde 20);
--     3 farklı kişi bildirince fotoğraf galeriden kalkar.
--   * Bir kişiden en çok 4 fotoğraf görünür (galeri tek kişinin albümüne dönmesin), toplam en çok 40.
--   * Kedi kontrolü değişmedi: galeriye yalnızca yakalarken çekilen ve telefonda kedi kontrolünden
--     geçen görme fotoğrafları girer; ayrı bir yükleme yolu yoktur.

-- Var olan görmeler gizli (true) başlar, yeni görmeler görünür (false).
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'sightings' and column_name = 'gallery_hidden') then
    alter table public.sightings add column gallery_hidden boolean not null default true;
    alter table public.sightings alter column gallery_hidden set default false;
  end if;
end $$;

create table if not exists public.photo_reports (
  sighting_id uuid not null references public.sightings on delete cascade,
  reporter uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (sighting_id, reporter)
);
create index if not exists photo_reports_reporter on public.photo_reports (reporter, created_at);
alter table public.photo_reports enable row level security;
-- Kural yok: tabloya yalnızca aşağıdaki güvenli fonksiyonlar yazar ve okur.
revoke all on public.photo_reports from anon, authenticated;

-- ---------------------------------------------------------------
-- Galeri: kapak önce, sonra en yeniler. Kendi fotoğrafların (gizliler dahil, en çok 30) da gelir ki
-- yönetebilesin; gizli olanları yalnızca sen görürsün.
-- ---------------------------------------------------------------
create or replace function public.cat_gallery(p_cat uuid, p_limit integer default 40)
returns table (id uuid, photo_path text, day date, mine boolean, is_cover boolean, hidden boolean)
language sql stable security definer set search_path = public as $$
  with k as (
    select c.id, c.photo_path from public.cats c
    where c.id = p_cat and c.merged_into is null and not c.hidden
  ),
  shots as (
    select s.id, s.photo_path, s.user_id, s.created_at, s.gallery_hidden,
           (select count(*) from public.photo_reports r where r.sighting_id = s.id) as reports,
           s.photo_path = k.photo_path as is_cover
    from public.sightings s join k on k.id = s.cat_id
    where s.photo_path is not null
  ),
  visible as (
    select x.*, row_number() over (partition by x.user_id order by x.is_cover desc, x.created_at desc) as nth
    from shots x
    where (not x.gallery_hidden or x.is_cover) and x.reports < 3
  ),
  picked as (
    select v.id, v.photo_path, v.created_at, coalesce(v.user_id = auth.uid(), false) as mine, v.is_cover, v.gallery_hidden as hidden
    from visible v
    where v.nth <= 4 or v.is_cover
    union
    -- Kendi fotoğrafların: gizli ya da 4 sınırını aşan olsa da sana görünür.
    select m.id, m.photo_path, m.created_at, true, m.is_cover, m.gallery_hidden
    from (select x.* from shots x where x.user_id = auth.uid() order by x.created_at desc limit 30) m
  ),
  one_per_path as (
    -- Aynı fotoğraf iki görmede durmasın (eski içe aktarmalar); kapak her zaman ilk sırada.
    select distinct on (p.photo_path) p.* from picked p order by p.photo_path, p.is_cover desc, p.created_at desc
  ),
  cover_only as (
    -- Kapak fotoğrafı bir görmeye bağlı değilse (eski kayıt) yine ilk karede görünür.
    select null::uuid as id, k.photo_path, null::timestamptz as created_at, false as mine, true as is_cover, false as hidden
    from k
    where k.photo_path is not null and not exists (select 1 from one_per_path o where o.photo_path = k.photo_path)
  )
  select a.id, a.photo_path, (a.created_at at time zone 'Europe/Istanbul')::date, a.mine, a.is_cover, a.hidden
  from (select * from one_per_path union all select * from cover_only) a
  order by a.is_cover desc, a.created_at desc nulls last
  limit least(greatest(coalesce(p_limit, 40), 1), 60)
$$;
revoke all on function public.cat_gallery(uuid, integer) from public;
grant execute on function public.cat_gallery(uuid, integer) to authenticated;

-- Kendi fotoğrafını galeride göster / gizle.
create or replace function public.set_photo_hidden(p_sighting uuid, p_hidden boolean)
returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'keddy:need_account'; end if;
  update public.sightings set gallery_hidden = coalesce(p_hidden, true)
   where id = p_sighting and user_id = auth.uid();
  if not found then raise exception 'keddy:not_yours'; end if;
  return coalesce(p_hidden, true);
end $$;
revoke all on function public.set_photo_hidden(uuid, boolean) from public;
grant execute on function public.set_photo_hidden(uuid, boolean) to authenticated;

-- Başkasının fotoğrafını bildir. 'recorded' ya da (3. farklı kişide) 'hidden' döner.
create or replace function public.report_photo(p_sighting uuid)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  owner uuid;
  n int;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'keddy:need_account';
  end if;
  select s.user_id into owner from public.sightings s
    join public.cats c on c.id = s.cat_id and c.merged_into is null and not c.hidden
   where s.id = p_sighting and s.photo_path is not null;
  if owner is null then raise exception 'keddy:cat_gone'; end if;
  if owner = me then raise exception 'keddy:not_yours'; end if;
  if exists (select 1 from public.photo_reports where sighting_id = p_sighting and reporter = me) then
    raise exception 'keddy:already_reported';
  end if;
  if (select count(*) from public.photo_reports r where r.reporter = me and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'keddy:rate_limit';
  end if;
  insert into public.photo_reports (sighting_id, reporter) values (p_sighting, me);
  select count(*) into n from public.photo_reports where sighting_id = p_sighting;
  return case when n >= 3 then 'hidden' else 'recorded' end;
end $$;
revoke all on function public.report_photo(uuid) from public;
grant execute on function public.report_photo(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Hesap silme (0009) güncellemesi: kapak başka birinin fotoğrafına geçerken yalnızca galeride
-- GÖRÜNÜR ve bildirimle kaldırılmamış fotoğraflar seçilir (gizlenmiş bir fotoğraf kapak olmasın).
-- ---------------------------------------------------------------
create or replace function public.delete_my_account(really boolean default false)
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if not really then
    return true;
  end if;

  update public.cats c
     set photo_path = (
       select s.photo_path from public.sightings s
        where s.cat_id = c.id and s.user_id <> me and s.photo_path is not null
          and not s.gallery_hidden
          and (select count(*) from public.photo_reports r where r.sighting_id = s.id) < 3
        order by s.created_at desc limit 1)
   where c.photo_path like me::text || '/%';

  update public.cats c
     set sighter_count = greatest(0, c.sighter_count - 1)
   where exists (select 1 from public.sightings s where s.cat_id = c.id and s.user_id = me);

  delete from auth.users where id = me;
  return true;
end $$;
revoke all on function public.delete_my_account(boolean) from public, anon;
grant execute on function public.delete_my_account(boolean) to authenticated;
