-- 0011: Yorumlar herkese açılır.
-- Önceden bir kedinin yorumlarını yalnızca o kediyi kendisi de yakalamış kişiler okuyup yazabiliyordu;
-- yeni kaydedilen bir kediye (ör. tek görmesi olan "Şükrü") bu yüzden kimse yorum yazamıyordu.
-- Artık giriş yapmış herkes okur; hesabı olan (misafir olmayan) herkes yazar, beğenir, fotoğraf ekler.
-- Kedinin konumu ve fotoğrafı zaten cats_public'te herkese açık; yorum sınırları (0006) aynen kalır.
-- 0001 → 0009 (ve varsa 0010) sonrasında çalıştırın. Tekrar çalıştırmak güvenlidir.

-- Uygulama bu fonksiyonu yoklar: varsa yorum alanını kediyi görmemiş kişilere de açar.
create or replace function public.comments_open() returns boolean
language sql immutable as $$ select true $$;
grant execute on function public.comments_open() to anon, authenticated;

-- Gizlenmiş ya da başka bir kayda katılmış kedilere yeni yorum yazılmasın.
create or replace function public.cat_open_for_comments(cat uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.cats c where c.id = cat and c.merged_into is null and not c.hidden)
$$;
revoke all on function public.cat_open_for_comments(uuid) from public;
grant execute on function public.cat_open_for_comments(uuid) to authenticated;

-- Yorumlar
drop policy if exists "comments read by sighters" on public.comments;
drop policy if exists "comments read by signed in" on public.comments;
create policy "comments read by signed in" on public.comments for select to authenticated
  using (true);

drop policy if exists "comments insert by registered sighters" on public.comments;
drop policy if exists "comments insert by registered users" on public.comments;
create policy "comments insert by registered users" on public.comments for insert to authenticated
  with check (
    user_id = auth.uid()
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and public.cat_open_for_comments(cat_id)
  );

-- Beğeniler
drop policy if exists "comment likes read by sighters" on public.comment_likes;
drop policy if exists "comment likes read by signed in" on public.comment_likes;
create policy "comment likes read by signed in" on public.comment_likes for select to authenticated
  using (true);

drop policy if exists "comment likes insert by registered sighters" on public.comment_likes;
drop policy if exists "comment likes insert by registered users" on public.comment_likes;
create policy "comment likes insert by registered users" on public.comment_likes for insert to authenticated
  with check (
    user_id = auth.uid()
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and exists (select 1 from public.comments c where c.id = comment_likes.comment_id)
  );

-- Yorum fotoğrafları (gizli depo; imzalı bağlantıyla açılır)
drop policy if exists "comment photos read by sighters" on storage.objects;
drop policy if exists "comment photos read by signed in" on storage.objects;
create policy "comment photos read by signed in" on storage.objects for select to authenticated
  using (bucket_id = 'comment-photos');

drop policy if exists "comment photos upload by registered sighters" on storage.objects;
drop policy if exists "comment photos upload by registered users" on storage.objects;
create policy "comment photos upload by registered users" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'comment-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.cat_open_for_comments(((storage.foldername(name))[2])::uuid)
  );
