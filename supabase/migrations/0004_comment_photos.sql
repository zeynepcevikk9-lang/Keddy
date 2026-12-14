-- Fotoğraflı yorumlar.
-- Not: kullanıcı adı girişi (0002_usernames.sql) varsa ondan SONRA çalıştırın; dosyalar numara sırasıyla çalıştırılır.
-- Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Çalıştırılmazsa yorumlar yalnızca metinle çalışır.
--
-- Mevcut yorum kuralları (0001) aynen korunur:
--   * yorumları yalnızca o kediyi görmüş kişiler okur,
--   * yalnızca o kediyi görmüş, misafir olmayan (hesaplı) kişiler yazar,
--   * herkes yalnızca kendi yorumunu siler.
-- Fotoğraflar AYRI ve GİZLİ bir depoda durur; aynı kural depoda da uygulanır
-- (fotoğrafı yalnızca o kediyi görmüş kişiler açabilir, bağlantılar 1 saat geçerlidir).

alter table public.comments add column if not exists photo_path text;

-- Yalnızca fotoğraftan oluşan yorum da geçerli olsun (eski kural: metin ya da etiket zorunlu).
-- (0001'deki adsız kural Postgres'te "comments_check" adını alır; ad farklıysa da tanımından bulunur.)
do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.comments'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) like '%cardinality(tags)%'
             and pg_get_constraintdef(oid) not like '%photo_path%'
  loop
    execute format('alter table public.comments drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.comments drop constraint if exists comments_has_content;
alter table public.comments add constraint comments_has_content
  check (char_length(body) > 0 or cardinality(tags) > 0 or photo_path is not null);

-- Fotoğraf yolu: <kullanıcı>/<kedi>/<rastgele>.jpg|webp ve yorumun sahibine ve kedisine ait olmalı.
create or replace function public.comments_check_photo()
returns trigger language plpgsql as $$
begin
  if new.photo_path is not null and (
       new.photo_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webp)$'
       or split_part(new.photo_path, '/', 1) <> new.user_id::text
       or split_part(new.photo_path, '/', 2) <> new.cat_id::text) then
    raise exception 'invalid photo_path';
  end if;
  return new;
end $$;
drop trigger if exists comments_photo on public.comments;
create trigger comments_photo before insert or update of photo_path on public.comments
  for each row execute function public.comments_check_photo();

-- Görünüme fotoğraf sütunu eklenir (sütun sona eklendiği için "create or replace" yeterli).
-- Kullanıcı adı girişi (0002_usernames.sql) kuruluysa yazar adı "@kullanıcıadı" olarak kalır.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles' and column_name = 'username') then
    execute $v$
      create or replace view public.comments_public with (security_invoker = true) as
        select cm.id, cm.cat_id, cm.user_id, coalesce('@' || p.username, p.nickname) as author_nickname,
               cm.body, cm.tags, cm.created_at, cm.photo_path
        from public.comments cm left join public.profiles p on p.id = cm.user_id
    $v$;
  else
    execute $v$
      create or replace view public.comments_public with (security_invoker = true) as
        select cm.id, cm.cat_id, cm.user_id, p.nickname as author_nickname,
               cm.body, cm.tags, cm.created_at, cm.photo_path
        from public.comments cm left join public.profiles p on p.id = cm.user_id
    $v$;
  end if;
end $$;

-- Gizli depo: en çok 1 MB, yalnızca JPEG/WebP (fotoğraflar tarayıcıda küçültülür, EXIF/GPS silinir).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comment-photos', 'comment-photos', false, 1048576, array['image/jpeg','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg','image/webp'];

drop policy if exists "comment photos read by sighters" on storage.objects;
create policy "comment photos read by sighters" on storage.objects for select to authenticated
  using (
    bucket_id = 'comment-photos'
    and exists (select 1 from public.sightings s
                where s.cat_id::text = (storage.foldername(name))[2] and s.user_id = auth.uid())
  );

drop policy if exists "comment photos upload by registered sighters" on storage.objects;
create policy "comment photos upload by registered sighters" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'comment-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and exists (select 1 from public.sightings s
                where s.cat_id::text = (storage.foldername(name))[2] and s.user_id = auth.uid())
  );

drop policy if exists "comment photos delete own" on storage.objects;
create policy "comment photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'comment-photos' and (storage.foldername(name))[1] = auth.uid()::text);
