-- 0019: "Haftanın kedi kaşifi" sıralaması ve kullanıcı adında küfür / taklit engeli.
-- 0001 → 0018 sonrasında çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Çalıştırılmazsa uygulama eskisi gibi çalışır: Görevler'de sıralama görünmez.
--
-- Kurallar:
--   * Listeye yalnızca "Katıl" diyen, kullanıcı adı olan kişiler girer; istediği an çıkar.
--   * Hafta İstanbul saatiyle pazartesi 00:00'da başlar, zaman sunucunundur (0005).
--   * Aynı kedi haftada bir kez sayılır; bir günde ilk kez görülen en çok 10 kedi sayılır.
--   * Fotoğrafsız görmeler, gizlenen ("kedi değil") ve katılmış kediler sayılmaz.
--   * Dönen bilgi yalnızca sıra, kullanıcı adı ve kedi sayısıdır; yer, saat, fotoğraf ve kullanıcı kimliği dönmez.

create table if not exists public.board_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now()
);
alter table public.board_members enable row level security;
-- Politika yok: tabloya yalnızca aşağıdaki işlevler dokunur, kimin katıldığı listelenemez.
revoke all on public.board_members from anon, authenticated;

create index if not exists sightings_created_at on public.sightings (created_at);

-- Kullanıcı adı listede görünebilir mi? Alt çizgiler boşluk da sayılır, hiç yokmuş gibi de bakılır.
create or replace function public.keddy_username_ok(p text)
returns boolean language sql immutable set search_path = public as $$
  select p is not null
     and not public.keddy_has_bad_words(p)
     and not public.keddy_has_bad_words(replace(p, '_', ' '))
     and not public.keddy_has_bad_words(replace(p, '_', ''))
$$;
revoke all on function public.keddy_username_ok(text) from public, anon, authenticated;

-- Bir haftanın sayımı (yalnızca katılanlar). Eşitlikte o sayıya önce ulaşan üstte.
create or replace function public.board_week(p_from timestamptz)
returns table (user_id uuid, username text, cats integer, place integer)
language sql stable security definer set search_path = public as $$
  with firsts as (
    select s.user_id, s.cat_id, min(s.created_at) as at
    from public.sightings s
    join public.board_members m on m.user_id = s.user_id
    join public.cats k on k.id = s.cat_id and k.merged_into is null and not k.hidden
    where s.created_at >= p_from and s.created_at < p_from + interval '7 days'
      and s.photo_path is not null
    group by s.user_id, s.cat_id
  ), daily as (
    select f.*, row_number() over (partition by f.user_id, (f.at at time zone 'Europe/Istanbul')::date order by f.at, f.cat_id) as n
    from firsts f
  ), totals as (
    select d.user_id, count(*)::integer as cats, max(d.at) as reached
    from daily d where d.n <= 10 group by d.user_id
  )
  select t.user_id, p.username, t.cats, (row_number() over (order by t.cats desc, t.reached, p.username))::integer
  from totals t join public.profiles p on p.id = t.user_id
  where public.keddy_username_ok(p.username)
$$;
revoke all on function public.board_week(timestamptz) from public, anon, authenticated;

create or replace function public.week_board()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  monday timestamptz := date_trunc('week', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
begin
  return (
    with b as (select * from public.board_week(monday))
    select jsonb_build_object(
      'joined', exists (select 1 from public.board_members m where m.user_id = me),
      'top', coalesce((select jsonb_agg(jsonb_build_object('place', b.place, 'username', b.username, 'cats', b.cats, 'me', b.user_id is not distinct from me) order by b.place) from b where b.place <= 10), '[]'::jsonb),
      'me', (select jsonb_build_object('place', b.place, 'cats', b.cats) from b where b.user_id = me),
      'champion', (select w.username from public.board_week(monday - interval '7 days') w where w.place = 1)
    )
  );
end $$;
revoke all on function public.week_board() from public;
grant execute on function public.week_board() to anon, authenticated;

create or replace function public.set_board_member(p_on boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  uname text;
begin
  if me is null then raise exception 'keddy:not_signed_in'; end if;
  if not coalesce(p_on, false) then
    delete from public.board_members where user_id = me;
    return;
  end if;
  select username into uname from public.profiles where id = me;
  if uname is null then raise exception 'keddy:no_username'; end if;
  if not public.keddy_username_ok(uname) then raise exception 'keddy:bad_username'; end if;
  insert into public.board_members (user_id) values (me) on conflict do nothing;
end $$;
revoke all on function public.set_board_member(boolean) from public, anon;
grant execute on function public.set_board_member(boolean) to authenticated;

-- Yeni hesaplarda küfürlü ya da Keddy'yi taklit eden ad alınamaz. Var olan hesaplar etkilenmez.
create or replace function public.username_available(name text)
returns boolean language sql stable security definer set search_path = public as $$
  select lower(name) ~ '^[a-z0-9_]{3,20}$'
     and lower(name) not in ('keddy', 'admin', 'moderator', 'destek', 'support', 'yonetici') -- username:reserved
     and public.keddy_username_ok(lower(name))
     and not exists (select 1 from public.profiles where username = lower(name))
     and not exists (select 1 from auth.users where lower(email) = lower(name) || '@users.catstanbul.invalid');
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;
