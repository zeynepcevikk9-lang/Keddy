-- Yorum haberleri: yorumun beğenilince ya da yanıtlanınca Keddy'yi açtığında görürsün.
-- 0021_guest_read_only.sql'den SONRA, Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. İki kez çalıştırmak zararsızdır.
-- Çalıştırılmazsa uygulama eskisi gibi çalışır, yalnızca bu haberler çıkmaz.
--
-- Yalnızca çağıranın kendi yorumlarına gelenler döner: tür, kedi, kimden (kullanıcı adı) ve zaman. Yorum metni dönmez.
-- Kendi beğenin ve yanıtın, gizlenmiş yorumlar ve gizlenmiş/birleştirilmiş kediler haber olmaz.
-- Yanıta yanıt ana yorumun altına "@ad" ile yazıldığı için (0006), "@ad" ile başlayan yanıt o kişiye de haberdir.
create or replace function public.my_comment_events(p_since timestamptz)
returns table (kind text, cat_id uuid, cat_name text, by text, at timestamptz)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as id, (select username from public.profiles where id = auth.uid()) as username),
  since as (select greatest(coalesce(p_since, '-infinity'), now() - interval '30 days') as t),
  ev as (
    select 'like' as kind, c.cat_id, l.user_id as who, l.created_at as at
    from public.comments c
    join public.comment_likes l on l.comment_id = c.id
    where c.user_id = (select id from me) and not c.hidden
      and l.user_id <> c.user_id and l.created_at > (select t from since)
    union all
    select 'reply', r.cat_id, r.user_id, r.created_at
    from public.comments r
    join public.comments p on p.id = r.parent_id
    where r.user_id <> (select id from me) and not r.hidden and r.created_at > (select t from since)
      and (p.user_id = (select id from me)
           or lower(split_part(r.body, ' ', 1)) = lower('@' || (select username from me)))
  )
  select ev.kind, ev.cat_id, k.name, coalesce('@' || p.username, p.nickname), ev.at
  from ev
  join public.cats k on k.id = ev.cat_id and k.merged_into is null and not k.hidden
  left join public.profiles p on p.id = ev.who
  order by ev.at desc
  limit 50
$$;
revoke all on function public.my_comment_events(timestamptz) from public, anon;
grant execute on function public.my_comment_events(timestamptz) to authenticated;
