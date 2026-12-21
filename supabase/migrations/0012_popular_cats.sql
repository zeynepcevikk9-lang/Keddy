-- 0012: Popüler kediler ("Haftanın konuşulan kedileri", "Ayın popüler kedisi").
-- Sayım sunucuda yapılır; uygulama yalnızca kedi kimliği ve SAYI alır (kim yazdı, kim gördü, nerede dönmez).
-- 0001 → 0011 sonrasında çalıştırın (0005 gizleme/katılma, 0006 beğeniler gerekir). Tekrar çalıştırmak güvenlidir.
-- Çalıştırılmazsa uygulama bu bölümleri göstermez.
--
-- Puan (p_days gün içinde, İstanbul günü):
--   yorum      : her yorum/yanıt 2 puan; aynı kişinin aynı kediye aynı gün yazdıklarından en çok 3'ü sayılır
--   kişi       : yorum yazan her farklı kişi 3 puan
--   beğeni     : o kedinin yorumlarına gelen her beğeni 1 puan (kendi yorumunu beğenmek sayılmaz)
--   görme      : her farklı kişi-gün görmesi 2 puan
-- Gizlenmiş ya da başka kayda katılmış kediler listelenmez.

create or replace function public.popular_cats(p_days integer default 7, p_limit integer default 5)
returns table (cat_id uuid, comments integer, people integer, likes integer, sightings integer, score integer)
language sql stable security definer set search_path = public as $$
  with since as (
    select now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 62)) as t
  ),
  per_day as (
    select c.cat_id, c.user_id, least(count(*), 3)::integer as n
    from public.comments c, since
    where c.created_at >= since.t
    group by c.cat_id, c.user_id, (c.created_at at time zone 'Europe/Istanbul')::date
  ),
  cm as (
    select cat_id, sum(n)::integer as comments, count(distinct user_id)::integer as people
    from per_day group by cat_id
  ),
  lk as (
    select c.cat_id, count(*)::integer as likes
    from public.comment_likes l
    join public.comments c on c.id = l.comment_id, since
    where l.created_at >= since.t and l.user_id <> c.user_id
    group by c.cat_id
  ),
  sg as (
    select s.cat_id, count(distinct (s.user_id, (s.created_at at time zone 'Europe/Istanbul')::date))::integer as sightings
    from public.sightings s, since
    where s.created_at >= since.t
    group by s.cat_id
  ),
  allc as (
    select x.cat_id from cm x union select cat_id from lk union select cat_id from sg
  )
  select a.cat_id,
         coalesce(cm.comments, 0), coalesce(cm.people, 0), coalesce(lk.likes, 0), coalesce(sg.sightings, 0),
         (coalesce(cm.comments, 0) * 2 + coalesce(cm.people, 0) * 3 + coalesce(lk.likes, 0) + coalesce(sg.sightings, 0) * 2)::integer as score
  from allc a
  join public.cats k on k.id = a.cat_id and k.merged_into is null and not k.hidden
  left join cm on cm.cat_id = a.cat_id
  left join lk on lk.cat_id = a.cat_id
  left join sg on sg.cat_id = a.cat_id
  order by score desc, coalesce(cm.comments, 0) desc, k.created_at desc
  limit least(greatest(coalesce(p_limit, 5), 1), 20)
$$;

revoke all on function public.popular_cats(integer, integer) from public;
grant execute on function public.popular_cats(integer, integer) to anon, authenticated;
