-- Keddy (0014): kedi takibi. Bir kediyi takip edersin; başkası onu yeniden görünce uygulamada rozet/bildirim çıkar.
-- 0001-0013'ten SONRA Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Birden çok kez çalıştırmak zararsızdır.
-- Çalıştırılmazsa uygulama takip düğmesini göstermez; geri kalan her şey eskisi gibi çalışır.
--
-- Gizlilik:
--   * Takip listesini yalnızca sahibi görür (RLS). Kimin hangi kediyi takip ettiği kimseye gösterilmez.
--   * followed_cats() yalnızca SAYI ve SAATE YUVARLANMIŞ zaman döner. Kimin gördüğü, fotoğrafı ve konumu dönmez.
--   * Kişinin kendi görmeleri ve yorumları "yeni" sayılmaz.
--
-- "Yeniden görüldü" = takipten (ya da son bakıştan, seen_at) sonra başka biri kediyi yakaladı
-- ya da "Şu an burada" etiketli bir yorum yazdı.

create table if not exists public.cat_follows (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  cat_id uuid not null references public.cats on delete cascade,
  created_at timestamptz not null default now(),
  -- kullanıcının bu kedinin haberlerine en son baktığı an (kedi kartını açınca güncellenir)
  seen_at timestamptz not null default now(),
  primary key (user_id, cat_id)
);
create index if not exists cat_follows_cat on public.cat_follows (cat_id);

alter table public.cat_follows enable row level security;
drop policy if exists "own follows" on public.cat_follows;
create policy "own follows" on public.cat_follows for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, delete on public.cat_follows to authenticated;
grant update (seen_at) on public.cat_follows to authenticated;

-- Kişi başı en çok 200 kedi; gizlenmiş ya da birleşmiş bir kayıt takip edilemez.
create or replace function public.cat_follows_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Birleştirmede taşınan takip (cat_follows_move içinden) olduğu gibi kalır; sınır uygulanmaz.
  if pg_trigger_depth() > 1 then return new; end if;
  if exists (select 1 from public.cats c where c.id = new.cat_id and (c.merged_into is not null or c.hidden)) then
    raise exception 'keddy:cat_gone';
  end if;
  if (select count(*) from public.cat_follows f where f.user_id = new.user_id) >= 200 then
    raise exception 'keddy:follow_limit';
  end if;
  -- istemci geçmiş/gelecek bir zaman yazamaz
  new.created_at := now();
  new.seen_at := now();
  return new;
end $$;
drop trigger if exists cat_follows_guard on public.cat_follows;
create trigger cat_follows_guard before insert on public.cat_follows
  for each row execute function public.cat_follows_guard();

-- Son bakış ileriye alınabilir ama gelecek bir zamana ya da geriye çekilemez.
create or replace function public.cat_follows_seen()
returns trigger language plpgsql set search_path = public as $$
begin
  new.seen_at := greatest(old.seen_at, least(new.seen_at, now()));
  return new;
end $$;
drop trigger if exists cat_follows_seen on public.cat_follows;
create trigger cat_follows_seen before update on public.cat_follows
  for each row execute function public.cat_follows_seen();

-- Çift kayıt birleşince (0005 merge_cats) takipler yaşayan kayda taşınır.
create or replace function public.cat_follows_move()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.cat_follows (user_id, cat_id, created_at, seen_at)
    select user_id, new.merged_into, created_at, seen_at from public.cat_follows where cat_id = new.id
    on conflict (user_id, cat_id) do nothing;
  delete from public.cat_follows where cat_id = new.id;
  return new;
end $$;
drop trigger if exists cats_follows_move on public.cats;
create trigger cats_follows_move after update of merged_into on public.cats
  for each row when (new.merged_into is not null and new.merged_into is distinct from old.merged_into)
  execute function public.cat_follows_move();

-- Takip edilen kediler ve haberleri. Yalnızca çağıranın kendi takipleri.
--   fresh     : son bakıştan sonra kediyi gören/"burada" diyen FARKLI kişi sayısı (kendisi hariç)
--   last_seen : başka birinin en son gördüğü zaman, SAATE yuvarlanmış (yoksa null)
create or replace function public.followed_cats()
returns table (cat_id uuid, followed_at timestamptz, seen_at timestamptz, fresh integer, last_seen timestamptz)
language sql stable security definer set search_path = public as $$
  with mine as (
    select f.cat_id, f.created_at, f.seen_at from public.cat_follows f
    join public.cats c on c.id = f.cat_id and c.merged_into is null and not c.hidden
    where f.user_id = auth.uid()
  ),
  ev as (
    select s.cat_id, s.user_id, s.created_at from public.sightings s
      join mine m on m.cat_id = s.cat_id
      where s.user_id <> auth.uid() and s.created_at >= m.created_at - interval '30 days'
    union all
    select k.cat_id, k.user_id, k.created_at from public.comments k
      join mine m on m.cat_id = k.cat_id
      where k.user_id <> auth.uid() and 'here_now' = any (k.tags) and k.created_at >= m.created_at - interval '30 days'
  )
  select m.cat_id, m.created_at, m.seen_at,
         (select count(distinct e.user_id)::integer from ev e where e.cat_id = m.cat_id and e.created_at > m.seen_at),
         (select date_trunc('hour', max(e.created_at)) from ev e where e.cat_id = m.cat_id)
  from mine m
  order by m.created_at desc
$$;
revoke all on function public.followed_cats() from public, anon;
grant execute on function public.followed_cats() to authenticated;
