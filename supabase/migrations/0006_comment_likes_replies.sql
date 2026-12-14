-- Instagram tarzı yorumlar: beğeni (kalp) ve yanıtlar.
-- 0004_comment_photos.sql ve 0005_cat_matching.sql'den SONRA çalıştırın (dosyalar numara sırasıyla çalıştırılır).
-- Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Çalıştırılmazsa yorumlar beğenisiz ve yanıtsız çalışır.
--
-- Gizlilik kuralları (0001) aynen geçerlidir ve beğenilere de uygulanır:
--   * yorumları ve beğenileri yalnızca o kediyi görmüş kişiler okur,
--   * yorum, yanıt ve beğeniyi yalnızca o kediyi görmüş, misafir olmayan (hesaplı) kişiler yazar,
--   * herkes yalnızca kendi yorumunu ve kendi beğenisini siler.
-- Kötüye kullanıma karşı: bir kişi bir yorumu yalnızca bir kez beğenir; yorum ve beğeni sayısı zamanla sınırlıdır.

-- ---------------------------------------------------------------
-- Yanıtlar: tek seviye (Instagram gibi). Yanıta yanıt, ana yorumun altına "@ad" ile eklenir.
-- Ana yorum silinince yanıtları da silinir.
-- ---------------------------------------------------------------
alter table public.comments add column if not exists parent_id uuid references public.comments on delete cascade;
create index if not exists comments_parent on public.comments (parent_id) where parent_id is not null;

create or replace function public.comments_check_parent()
returns trigger language plpgsql as $$
declare p record;
begin
  if new.parent_id is null then return new; end if;
  select cat_id, parent_id into p from public.comments where id = new.parent_id;
  if not found then raise exception 'parent_not_found'; end if;
  if p.cat_id <> new.cat_id then raise exception 'parent_other_cat'; end if;
  if p.parent_id is not null then raise exception 'reply_depth'; end if;
  return new;
end $$;
drop trigger if exists comments_parent on public.comments;
-- Yalnızca yazarken ve parent_id değişirse denetlenir: kedi birleştirmede (0005 merge_cats) yorumlar
-- ve yanıtları birlikte yeni kediye taşınır, satır satır denetim bunu bozardı.
create trigger comments_parent before insert or update of parent_id on public.comments
  for each row execute function public.comments_check_parent();

-- ---------------------------------------------------------------
-- Beğeniler: (yorum, kişi) başına tek satır.
-- ---------------------------------------------------------------
create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments on delete cascade,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create index if not exists comment_likes_user on public.comment_likes (user_id, created_at desc);
alter table public.comment_likes enable row level security;

drop policy if exists "comment likes read by sighters" on public.comment_likes;
create policy "comment likes read by sighters" on public.comment_likes for select to authenticated
  using (exists (select 1 from public.comments c join public.sightings s on s.cat_id = c.cat_id
                 where c.id = comment_likes.comment_id and s.user_id = auth.uid()));

drop policy if exists "comment likes insert by registered sighters" on public.comment_likes;
create policy "comment likes insert by registered sighters" on public.comment_likes for insert to authenticated
  with check (
    user_id = auth.uid()
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and exists (select 1 from public.comments c join public.sightings s on s.cat_id = c.cat_id
                where c.id = comment_likes.comment_id and s.user_id = auth.uid())
  );

drop policy if exists "own comment likes delete" on public.comment_likes;
create policy "own comment likes delete" on public.comment_likes for delete to authenticated using (user_id = auth.uid());

revoke all on public.comment_likes from anon;
grant select, insert, delete on public.comment_likes to authenticated;

-- ---------------------------------------------------------------
-- Kötüye kullanım sınırı (sayılar istemcideki src/lib/comments.ts ile aynıdır):
--   yorum/yanıt: 10 dakikada en çok 15, günde en çok 100;
--   beğeni: 10 dakikada en çok 120.
-- Sayım tüm satırlarda yapılsın diye fonksiyon sahibinin yetkisiyle çalışır.
-- ---------------------------------------------------------------
create or replace function public.comments_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.comments
      where user_id = new.user_id and created_at > now() - interval '10 minutes') >= 15
     or (select count(*) from public.comments
         where user_id = new.user_id and created_at > now() - interval '1 day') >= 100 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists comments_rate on public.comments;
create trigger comments_rate before insert on public.comments
  for each row execute function public.comments_rate_limit();

create or replace function public.comment_likes_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.comment_likes
      where user_id = new.user_id and created_at > now() - interval '10 minutes') >= 120 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists comment_likes_rate on public.comment_likes;
create trigger comment_likes_rate before insert on public.comment_likes
  for each row execute function public.comment_likes_rate_limit();

-- ---------------------------------------------------------------
-- Görünüm: yanıt bağlantısı, beğeni sayısı ve "ben beğendim mi".
-- Çağıranın yetkileriyle çalışır; kediyi görmemiş biri hiçbir satır göremez.
-- Kullanıcı adı girişi (0002_usernames.sql) kuruluysa yazar adı "@kullanıcıadı" olur.
-- ---------------------------------------------------------------
do $$
declare author text := 'p.nickname';
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles' and column_name = 'username') then
    author := $a$coalesce('@' || p.username, p.nickname)$a$;
  end if;
  execute 'drop view if exists public.comments_public';
  execute format($v$
    create view public.comments_public with (security_invoker = true) as
      select cm.id, cm.cat_id, cm.user_id, %s as author_nickname,
             cm.body, cm.tags, cm.created_at, cm.photo_path, cm.parent_id,
             (select count(*) from public.comment_likes l where l.comment_id = cm.id)::int as like_count,
             exists (select 1 from public.comment_likes l where l.comment_id = cm.id and l.user_id = auth.uid()) as liked_by_me
      from public.comments cm left join public.profiles p on p.id = cm.user_id
  $v$, author);
end $$;
revoke all on public.comments_public from anon;
grant select on public.comments_public to authenticated;
