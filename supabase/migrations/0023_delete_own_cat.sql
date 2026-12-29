-- 0023: İlk ekleyen kendi kedisini silebilir.
-- 0001 → 0022 sonrasında Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Çalıştırılmazsa uygulama eskisi gibi çalışır: "Bu kediyi sil" düğmesi görünmez.
--
-- Kurallar (delete_my_cat):
--   * Yalnızca kediyi ilk ekleyen, hesabı olan kişi silebilir; günde en çok 10 kedi.
--   * Başka kimse kediyi görmediyse, yorum yazmadıysa ve takip etmiyorsa kedi tamamen silinir ('deleted').
--   * Yoksa kedi diğerleri için kalır ('left'): silen kişinin görmeleri, fotoğrafları, takma adı ve takibi silinir,
--     "ilk bulan" ve "ismi veren" yazıları boşalır, kapak başkasının galeride görünen fotoğrafına geçer
--     (hesap silmedeki kuralın aynısı, 0015). Kedinin adı ve silen kişinin yorumları kalır: altındaki yanıtlar
--     başkalarınındır; herkes kendi yorumunu ayrıca silebilir.
--   * Bu kediye katılmış çift kayıtlar da birlikte silinir (yoksa "merged_into" boşalıp haritada yeniden belirirlerdi).
--
-- Fotoğraf dosyaları SQL'den silinemez (Supabase Storage). Yolları cat_deletions'a yazılır; uygulama
-- my_deleted_photos() ile hâlâ duran dosyaları alıp Storage API ile siler. Bağlantı yarıda koparsa sonra yeniden dener.

create table if not exists public.cat_deletions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists cat_deletions_user on public.cat_deletions (user_id, created_at);
alter table public.cat_deletions enable row level security;
-- Politika yok: tabloya yalnızca aşağıdaki işlevler dokunur.
revoke all on public.cat_deletions from anon, authenticated;

create or replace function public.delete_my_cat(p_cat uuid)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c public.cats;
  v_shared boolean;
  v_photos text[];
begin
  if me is null or public.keddy_is_guest() then raise exception 'keddy:need_account'; end if;
  -- Aynı kişinin aynı anda gönderdiği silmeler sıraya girer (günlük sınır aşılamasın).
  perform pg_advisory_xact_lock(hashtextextended('cat_deletions:' || me::text, 0));

  -- Kilit: bu sırada başkasının görmesi, yorumu ya da takibi araya giremez.
  select * into c from public.cats where id = p_cat for update;
  if c.id is null or c.merged_into is not null or c.hidden then raise exception 'keddy:cat_gone'; end if;
  if c.first_discoverer is distinct from me then raise exception 'keddy:not_your_cat'; end if;
  if (select count(*) from public.cat_deletions d where d.user_id = me and d.created_at > now() - interval '1 day') >= 10 then
    raise exception 'keddy:rate_limit';
  end if;

  v_shared := exists (select 1 from public.sightings s where s.cat_id = p_cat and s.user_id <> me)
    or exists (select 1 from public.comments k where k.cat_id = p_cat and k.user_id <> me)
    or exists (select 1 from public.cat_follows f where f.cat_id = p_cat and f.user_id <> me);

  -- Silinecek dosyalar: yalnızca kişinin kendi klasöründekiler. Yorum fotoğrafları ancak kedi tümüyle silinirse gider.
  select coalesce(array_agg(distinct x.p), '{}') into v_photos from (
    select s.photo_path as p from public.sightings s where s.cat_id = p_cat and s.user_id = me
    union all
    select k.photo_path from public.cats k where k.id = p_cat or k.merged_into = p_cat
    union all
    select k.photo_path from public.comments k where k.cat_id = p_cat and k.user_id = me and not v_shared
  ) x where x.p like me::text || '/%';
  -- "<ad>-k.jpg" fotoğraflarının küçük kopyası da var: "<ad>-k-s.jpg" (src/lib/smallPhoto.ts).
  v_photos := v_photos || array(select regexp_replace(p, '-k\.jpg$', '-k-s.jpg') from unnest(v_photos) p where p like '%-k.jpg');

  if v_shared then
    delete from public.sightings where cat_id = p_cat and user_id = me;
    delete from public.bonds where cat_id = p_cat and user_id = me;
    delete from public.cat_follows where cat_id = p_cat and user_id = me;
    update public.cat_names set named_by = null where cat_id = p_cat and named_by = me;
    update public.cat_names set prev_by = null where cat_id = p_cat and prev_by = me;
    update public.cats k set
        first_discoverer = null,
        named_by = nullif(k.named_by, me),
        sighter_count = (select count(distinct s.user_id) from public.sightings s where s.cat_id = p_cat),
        photo_path = case when k.photo_path like me::text || '/%' then (
          select s.photo_path from public.sightings s
           where s.cat_id = p_cat and s.photo_path is not null and not s.gallery_hidden
             and (select count(*) from public.photo_reports r where r.sighting_id = s.id) < 3
           order by s.created_at desc limit 1) else k.photo_path end
      where k.id = p_cat;
    -- Katılmış çift kayıtlarda da kişinin izi kalmasın.
    update public.cats k set
        first_discoverer = nullif(k.first_discoverer, me),
        named_by = nullif(k.named_by, me),
        photo_path = case when k.photo_path like me::text || '/%' then null else k.photo_path end
      where k.merged_into = p_cat;
  else
    delete from public.cats where merged_into = p_cat;
    delete from public.cats where id = p_cat; -- görme, yorum, takma ad, takip, isim geçmişi ve bildirimler birlikte gider
  end if;

  -- Eski kayıtlardan dosyaları gerçekten silinmiş olanlar temizlenir; son bir gün sınır için tutulur.
  delete from public.cat_deletions d
   where d.user_id = me and d.created_at < now() - interval '1 day'
     and not exists (select 1 from storage.objects o where o.bucket_id in ('cat-photos', 'comment-photos') and o.name = any (d.photos));
  insert into public.cat_deletions (user_id, photos) values (me, v_photos);
  return case when v_shared then 'left' else 'deleted' end;
end $$;
revoke all on function public.delete_my_cat(uuid) from public, anon;
grant execute on function public.delete_my_cat(uuid) to authenticated;

-- Sildiğim kedilerin depoda hâlâ duran dosyaları. Yalnızca çağıranın kendi klasörü.
create or replace function public.my_deleted_photos()
returns table (bucket text, path text)
language sql stable security definer set search_path = public as $$
  select distinct o.bucket_id, o.name
  from public.cat_deletions d
  cross join lateral unnest(d.photos) p
  join storage.objects o on o.name = p and o.bucket_id in ('cat-photos', 'comment-photos')
  where d.user_id = auth.uid() and p like auth.uid()::text || '/%'
$$;
revoke all on function public.my_deleted_photos() from public, anon;
grant execute on function public.my_deleted_photos() to authenticated;
