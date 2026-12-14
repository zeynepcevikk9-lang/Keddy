-- Kedi saati: bir kedinin günün hangi saatlerinde görüldüğü (İstanbul saatiyle).
-- Not: 0002 numarası kullanıcı adı girişine (0002_usernames.sql) ayrıldı; dosyalar numara sırasıyla çalıştırılır.
-- Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Çalıştırılmazsa uygulama
-- yalnızca kullanıcının kendi görmelerinden saat gösterir.
--
-- Gizlilik:
-- * Görmeler tablosu (sightings) yalnızca sahibine açıktır; bu fonksiyon yalnızca saat başına SAYI döndürür,
--   kim, hangi gün, hangi konum bilgisi dönmez.
-- * Yalnızca en az 2 farklı kişinin gördüğü ("doğrulandı") kedilerin saati paylaşılır.
-- * Aynı kişinin aynı gün aynı saatteki görmeleri tek sayılır.

create or replace function public.cat_hours(p_cat uuid default null)
returns table (cat_id uuid, hour integer, n integer)
language sql stable security definer set search_path = public as $$
  select s.cat_id,
         extract(hour from s.created_at at time zone 'Europe/Istanbul')::integer as hour,
         count(distinct (s.user_id, (s.created_at at time zone 'Europe/Istanbul')::date))::integer as n
  from public.sightings s
  join public.cats c on c.id = s.cat_id
  where c.sighter_count >= 2
    and (p_cat is null or s.cat_id = p_cat)
  group by 1, 2
$$;

revoke all on function public.cat_hours(uuid) from public;
grant execute on function public.cat_hours(uuid) to anon, authenticated;
