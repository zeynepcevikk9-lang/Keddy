-- 0018: "Şimdi İstanbul'da" satırı: son 24 saatte başkalarının gördüğü kediler.
-- 0001 → 0017 sonrasında çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Çalıştırılmazsa uygulama bu satırda yalnızca yeni eklenen kedileri gösterir.
--
-- Gizlilik: kimin gördüğü, konum ve saat dönmez; yalnızca kedi kimliği ve kaba bir zaman ('soon' / 'today').
--   * Son 30 dakikadaki görmeler listelenmez (kimse canlı izlenemesin).
--   * Yalnızca en az iki kişinin gördüğü kediler listelenir (tek kişinin gezdiği yer anlaşılmasın).
--   * Çağıranın kendi görmeleri sayılmaz. Gizlenmiş ya da katılmış kediler listelenmez.

create or replace function public.recent_activity(p_limit integer default 5)
returns table (cat_id uuid, bucket text)
language sql stable security definer set search_path = public as $$
  with seen as (
    select s.cat_id, max(s.created_at) as at
    from public.sightings s
    where s.created_at >= now() - interval '24 hours'
      and s.created_at < now() - interval '30 minutes'
      and s.user_id is distinct from auth.uid()
    group by s.cat_id
  )
  select seen.cat_id,
         case when seen.at >= now() - interval '3 hours' then 'soon' else 'today' end
  from seen
  join public.cats k on k.id = seen.cat_id and k.merged_into is null and not k.hidden
  where (select count(distinct x.user_id) from public.sightings x where x.cat_id = seen.cat_id) >= 2
  order by seen.at desc
  limit least(greatest(coalesce(p_limit, 5), 1), 10)
$$;

revoke all on function public.recent_activity(integer) from public;
grant execute on function public.recent_activity(integer) to anon, authenticated;
