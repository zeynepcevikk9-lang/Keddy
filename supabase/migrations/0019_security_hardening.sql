-- 0019: Güvenlik sıkılaştırması (23 Aralık 2026 denetimi).
-- 0001 → 0018 sonrasında Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Uygulamanın eski ve yeni sürümü bu dosyayla da, bu dosya olmadan da çalışır.
--
-- Ne kapatır (hepsi uygulamayı kullanmadan, doğrudan sunucuya istek atarak yapılabiliyordu):
--   1. Yorum ve beğenide geçmiş/gelecek tarih yazma: sayı sınırı hiç işlemiyor, yorum listenin tepesinde kalabiliyordu.
--   2. Misafirin takma adını "@baskasi" yapıp başka bir kullanıcı gibi görünmesi; takma adda küfür.
--   3. "admin", "keddy_destek" gibi resmî görünen ya da küfürlü kullanıcı adları.
--   4. Kedi/görme kaydına başkasının fotoğrafını (yolunu) bağlama.
--   5. Yeni açılmış üç hesapla başkasının kedisini, fotoğrafını ya da yorumunu gizletme: bildirim için hesap en az 24 saatlik olmalı.
--   6. İlk bulanın, başkalarının da topladığı bir kediyi tek başına gizlemesi ya da birleştirmesi.
--   7. Aynı anda gönderilen isteklerle sayı sınırlarını aşma (giriş denemesi dahil).
--   8. Sınırsız fotoğraf yükleyip depoyu doldurma: kişi başına günde 150 kedi, 120 yorum fotoğrafı.
--   9. Gizlenmiş kedilerin ve gizlenmiş yorumların fotoğraflarının sunucudan okunabilmesi.
--  10. Semt alanında küfür; süzgece birkaç yaygın yazım ("siqtir", "kahbe" ...).

-- ---------------------------------------------------------------
-- 0. Kişi başına sıra: aynı kişinin aynı tabloya aynı anda gelen eklemeleri tek tek işlenir.
-- Adı "a0_" ile başlar: tetikleyiciler ada göre sırayla çalışır, sayım yapanlardan önce kilit alınır.
-- ---------------------------------------------------------------
create or replace function public.keddy_user_lock()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || auth.uid()::text, 0));
  end if;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['sightings', 'cats', 'comments', 'comment_likes', 'cat_follows'] loop
    execute format('drop trigger if exists a0_user_lock on public.%I', t);
    execute format('create trigger a0_user_lock before insert on public.%I for each row execute function public.keddy_user_lock()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------
-- 1. Yorum ve beğeni: zaman sunucu saati; boş metin ve etiket yığını yok
-- ---------------------------------------------------------------
create or replace function public.comments_client_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  new.created_at := now();
  new.body := regexp_replace(new.body, '^\s+|\s+$', '', 'g');
  new.tags := (select coalesce(array_agg(distinct x), '{}') from unnest(new.tags) x);
  return new;
end $$;
drop trigger if exists comments_client_guard on public.comments;
create trigger comments_client_guard before insert on public.comments
  for each row execute function public.comments_client_guard();

create or replace function public.comment_likes_client_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then new.created_at := now(); end if;
  return new;
end $$;
drop trigger if exists comment_likes_client_guard on public.comment_likes;
create trigger comment_likes_client_guard before insert on public.comment_likes
  for each row execute function public.comment_likes_client_guard();

-- ---------------------------------------------------------------
-- 10. Küfür listesi (0017'deki fonksiyonun aynısı; exact ve prefix listelerine ek yazımlar)
-- ---------------------------------------------------------------
-- Küfür ya da hakaret var mı? (hasBadWords ile aynı adımlar)
create or replace function public.keddy_has_bad_words(p text)
returns boolean language plpgsql immutable set search_path = public as $$
declare
  l_exact constant text[] := array['amk', 'amq', 'aq', 'mk', 'mq', 'oc', 'skm', 'amını', 'amın', 'ipne', 'pust', 'mal', 'malsin', 'malsın', 'malmisin', 'malmısın', 'sex', 'seks', 'dick', 'cock', 'pusy', 'niger', 'niga', 'fag', 'rape', 'twat', 'penis', 'vagina', 'kys', 'dumb', 'moron', 'morons', 'gotune', 'gotunu', 'gotun', 'fck', 'fuk']; -- text-filter:exact
  l_exact_tr constant text[] := array['göt', 'götü', 'götüm', 'götün', 'götüne', 'götünü', 'götüme', 'götler', 'götoş', 'sik', 'sikis', 'sikiş', 'sikin', 'sikini', 'sikine', 'sıktır']; -- text-filter:exact_tr
  l_prefix constant text[] := array['orospu', 'orosbu', 'oruspu', 'orspu', 'amcik', 'amcık', 'aminak', 'amınak', 'aminis', 'amınıs', 'amına', 'amnako', 'amnak', 'yarak', 'yarag', 'dalyarak', 'hasikt', 'asiktir', 'sktr', 'sktir', 'pezeven', 'pezevek', 'yavsak', 'gotver', 'gotlek', 'kaltak', 'surtuk', 'fahise', 'kerhane', 'kahpe', 'gavat', 'tasak', 'ibne', 'kevase', 'godos', 'avradini', 'avradını', 'boktan', 'gebersin', 'geberin', 'salak', 'aptal', 'gerizekal', 'gerzek', 'serefsiz', 'namusuz', 'haysiyetsiz', 'dangalak', 'ahmak', 'embesil', 'beyinsiz', 'lavuk', 'hoduk', 'andaval', 'denyo', 'soysuz', 'fuck', 'motherf', 'bitch', 'shit', 'cunt', 'whore', 'slut', 'porn', 'fagot', 'nigers', 'hitler', 'rapist', 'ashole', 'bastard', 'wanker', 'retard', 'idiot', 'stupid', 'siqt', 'kahbe', 'salaq', 'ibine']; -- text-filter:prefix
  l_prefix_tr constant text[] := array['sikt', 'siker', 'sikey', 'sikec', 'sikim', 'sikik', 'sikiyo', 'sikise', 'sikişe', 'sikişm', 'sıktir', 'piç']; -- text-filter:prefix_tr
  l_contains constant text[] := array['orospu', 'pezevenk', 'hasiktir', 'sikeyim', 'amcik', 'amcık', 'gerizekal', 'fuck']; -- text-filter:contains
  l_phrases constant text[] := array['amina ko', 'amına ko', 'amina so', 'amına so', 'geri zekal', 'ana avrat', 'anani si', 'ananı si', 'ananizi si', 'ananızı si', 'got ver', 'got lale', 'it oglu it', 'kill yourself']; -- text-filter:phrases
  l_leet constant text[] := array['pic', 'got']; -- text-filter:leet
  dotted boolean;
  part text; tok text; before text; w text; h text; m text; joined text;
  pieces text[]; words text[]; extra text[];
  run text; is_leet boolean;
begin
  foreach dotted in array array[false, true] loop
    exit when dotted and strpos(coalesce(p, ''), 'I') = 0;
    words := '{}'; extra := '{}'; run := '';
    foreach part in array regexp_split_to_array(public.keddy_soften(p, dotted), '\s+') loop
      tok := regexp_replace(part, '^[@#]+', '');
      if tok = '' then continue; end if;
      is_leet := false;
      if char_length(regexp_replace(tok, '[^a-zçğöşüı]', '', 'g')) >= 2 then
        before := regexp_replace(tok, '[0-9]+$', '');
        tok := regexp_replace(translate(before, '013457@$', 'oieastas'), '!(?=[a-zçğöşüı])', 'i', 'g');
        is_leet := tok <> before;
      end if;
      -- "s*ktir", "a*k": yıldız herhangi bir harf yerine geçer.
      if not dotted and tok ~ '[a-zçğöşüı]\*+[a-zçğöşüı]' then
        m := public.keddy_squeeze(btrim(regexp_replace(tok, '[^a-zçğöşüı*]', '', 'g'), '*'));
        h := public.keddy_plain(m);
        if exists (select 1 from unnest(l_exact_tr) b where b like replace(m, '*', '_'))
           or exists (select 1 from unnest(l_exact) b where b like replace(h, '*', '_'))
           or exists (select 1 from unnest(l_prefix_tr) b where char_length(m) >= char_length(b)
                      and char_length(replace(left(m, char_length(b)), '*', '')) >= 2
                      and b like replace(left(m, char_length(b)), '*', '_'))
           or exists (select 1 from unnest(l_prefix) b where char_length(h) >= char_length(b)
                      and char_length(replace(left(h, char_length(b)), '*', '')) >= 2
                      and b like replace(left(h, char_length(b)), '*', '_')) then
          return true;
        end if;
      end if;
      pieces := array_remove(regexp_split_to_array(tok, '[^a-zçğöşüı]+'), '');
      if cardinality(pieces) = 0 then continue; end if;
      foreach w in array pieces loop
        w := public.keddy_squeeze(w);
        words := words || w;
        if is_leet and not dotted and w = any (l_leet) then return true; end if;
      end loop;
      joined := array_to_string(pieces, '');
      if cardinality(pieces) >= 2 and char_length(joined) >= 3
         and not exists (select 1 from unnest(pieces) x where char_length(x) > 3) then
        extra := extra || public.keddy_squeeze(joined);
      end if;
      if char_length(joined) = 1 then
        run := run || joined;
      else
        if char_length(run) >= 3 then extra := extra || public.keddy_squeeze(run); end if;
        run := '';
      end if;
    end loop;
    if char_length(run) >= 3 then extra := extra || public.keddy_squeeze(run); end if;

    foreach w in array words || extra loop
      h := public.keddy_plain(w);
      if exists (select 1 from unnest(l_prefix_tr) b where left(w, char_length(b)) = b)
         or exists (select 1 from unnest(l_prefix) b where left(h, char_length(b)) = b) then return true; end if;
      if not dotted and (w = any (l_exact_tr) or h = any (l_exact)
         or exists (select 1 from unnest(l_contains) b where strpos(h, b) > 0)) then return true; end if;
    end loop;
    if not dotted then
      h := ' ' || public.keddy_plain(array_to_string(words, ' ')) || ' ';
      if exists (select 1 from unnest(l_phrases) b where strpos(h, ' ' || b) > 0) then return true; end if;
    end if;
  end loop;
  return false;
end $$;

create or replace function public.cats_text_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.name is distinct from old.name)
     and (public.keddy_has_bad_words(new.name) or public.keddy_has_contact(new.name)) then
    raise exception 'keddy:bad_name';
  end if;
  if public.keddy_area_is_address(new.area) or public.keddy_has_bad_words(new.area) then new.area := null; end if;
  return new;
end $$;

-- ---------------------------------------------------------------
-- 3. Kullanıcı adı: resmî görünen ve küfürlü adlar yeni kayıtta alınamaz (src/lib/username.ts usernameBlocked ile aynı).
-- Var olan hesaplara dokunmaz.
-- ---------------------------------------------------------------
create or replace function public.keddy_username_blocked(p text)
returns boolean language sql immutable set search_path = public as $$
  select s = any (array['admin', 'administrator', 'yonetici', 'moderator', 'mod', 'keddy', 'keddyapp', 'catstanbul', 'destek', 'support', 'yardim', 'help', 'resmi', 'official', 'sistem', 'system', 'root', 'guvenlik', 'security']) -- username:reserved
      or s ~ 'keddy.*(admin|destek|support|yardim|help|resmi|official|ekip|team)|(admin|destek|support|yardim|help|resmi|official|ekip|team).*keddy' -- username:pattern
      -- "mk_34" gibi baş harfler serbest: kısa kısaltmalar kullanıcı adında küfür sayılmaz.
      or public.keddy_has_bad_words(regexp_replace(lower(p), '(^|_)(mk|mq|oc|aq)(?=_|[0-9]|$)', '\1', 'g'))
  from (select translate(regexp_replace(replace(lower(p), '_', ''), '[0-9]+$', ''), '0134', 'oiea') as s) x
$$;

create or replace function public.username_available(name text)
returns boolean language sql stable security definer set search_path = public as $$
  select lower(name) ~ '^[a-z0-9_]{3,20}$'
     and not public.keddy_username_blocked(name)
     and not exists (select 1 from public.profiles where username = lower(name))
     and not exists (select 1 from auth.users where lower(email) = lower(name) || '@users.catstanbul.invalid');
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Kayıt tetikleyicisi (0008) adı yazarken de uygulanır: uygulamayı atlayıp doğrudan kayıt olan da alamaz.
create or replace function public.profiles_username_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.username is not null and (tg_op = 'INSERT' or new.username is distinct from old.username)
     and public.keddy_username_blocked(new.username) then
    raise exception 'keddy:username_blocked';
  end if;
  return new;
end $$;
drop trigger if exists profiles_username_guard on public.profiles;
create trigger profiles_username_guard before insert or update of username on public.profiles
  for each row execute function public.profiles_username_guard();

-- ---------------------------------------------------------------
-- 2. Takma ad (kullanıcı adı olmayanlarda görünür): "@" ve özel simge yok, küfür yok, başkasının adı yok
-- ---------------------------------------------------------------
create or replace function public.profiles_nickname_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.nickname is null or (tg_op = 'UPDATE' and new.nickname is not distinct from old.nickname) then return new; end if;
  new.nickname := btrim(regexp_replace(new.nickname, '\s+', ' ', 'g'));
  if public.keddy_name_problem(replace(new.nickname, '_', ' '), 24) is not null
     or public.keddy_has_bad_words(new.nickname) or public.keddy_has_contact(new.nickname)
     or public.keddy_username_blocked(replace(new.nickname, ' ', '_')) then
    raise exception 'keddy:bad_nickname';
  end if;
  if exists (select 1 from public.profiles p where p.id <> new.id
             and (p.username = lower(replace(new.nickname, ' ', '_')) or lower(p.nickname) = lower(new.nickname))) then
    raise exception 'keddy:nickname_taken';
  end if;
  return new;
end $$;
drop trigger if exists profiles_nickname_guard on public.profiles;
create trigger profiles_nickname_guard before insert or update of nickname on public.profiles
  for each row execute function public.profiles_nickname_guard();
-- Daha önce "@..." yazılmış takma adlar kalkar (kullanıcı adları etkilenmez).
update public.profiles set nickname = null where nickname like '%@%';

-- ---------------------------------------------------------------
-- 4. Fotoğraf yolu yalnızca kişinin kendi klasöründen olabilir
-- ---------------------------------------------------------------
create or replace function public.own_photo_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and new.photo_path is not null
     and (split_part(new.photo_path, '/', 1) is distinct from auth.uid()::text
          or new.photo_path !~ '^[0-9a-f-]{36}/[A-Za-z0-9-]{1,64}\.(jpg|webp)$') then
    raise exception 'keddy:not_yours';
  end if;
  return new;
end $$;
drop trigger if exists cats_own_photo on public.cats;
create trigger cats_own_photo before insert on public.cats for each row execute function public.own_photo_guard();
drop trigger if exists sightings_own_photo on public.sightings;
create trigger sightings_own_photo before insert on public.sightings for each row execute function public.own_photo_guard();

-- ---------------------------------------------------------------
-- 5. Bildirim için hesap en az 24 saatlik olmalı (kendi açtığı kedi kaydını düzeltmek serbest)
-- ---------------------------------------------------------------
create or replace function public.reporter_age_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from auth.users u where u.id = new.reporter and u.created_at > now() - interval '24 hours') then
    if tg_table_name = 'cat_reports' then
      if exists (select 1 from public.cats c where c.id = new.cat_id and c.first_discoverer = new.reporter) then return new; end if;
    end if;
    raise exception 'keddy:account_new';
  end if;
  return new;
end $$;
revoke all on function public.reporter_age_guard() from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['cat_reports', 'photo_reports', 'comment_reports'] loop
    execute format('drop trigger if exists reporter_age_guard on public.%I', t);
    execute format('create trigger reporter_age_guard before insert on public.%I for each row execute function public.reporter_age_guard()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------
-- 6. report_cat (0005): ilk bulan tek başına yalnızca kendisinden başka kimsenin görmediği kaydı gizler/birleştirir.
-- Başkaları da gördüyse onun bildirimi de üç kişiden biri sayılır. Gerisi aynı.
-- ---------------------------------------------------------------
create or replace function public.report_cat(p_cat uuid, p_kind text, p_duplicate_of uuid default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  a public.cats;
  b public.cats;
  dup public.cats;
  keep public.cats;
  n int;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'keddy:need_account';
  end if;
  if p_kind not in ('duplicate', 'not_a_cat', 'inappropriate') then raise exception 'keddy:bad_report'; end if;
  if (select count(*) from public.cat_reports r where r.reporter = me and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'keddy:rate_limit';
  end if;
  select * into a from public.cats where id = p_cat for update;
  if a.id is null or a.merged_into is not null or a.hidden then raise exception 'keddy:cat_gone'; end if;
  if not exists (select 1 from public.sightings s where s.cat_id = p_cat and s.user_id = me) then
    raise exception 'keddy:need_sighting';
  end if;

  if p_kind = 'duplicate' then
    if p_duplicate_of is null or p_duplicate_of = p_cat then raise exception 'keddy:bad_report'; end if;
    select * into b from public.cats where id = p_duplicate_of for update;
    if b.id is null or b.merged_into is not null or b.hidden then raise exception 'keddy:cat_gone'; end if;
    if abs(a.lat - b.lat) > 0.0055 or abs(a.lng - b.lng) > 0.0072 then raise exception 'keddy:too_far'; end if; -- ~600 m
    -- Her zaman yeni kayıt eskisine katılır.
    if (a.created_at, a.id) < (b.created_at, b.id) then keep := a; dup := b; else keep := b; dup := a; end if;
    if exists (select 1 from public.cat_reports where cat_id = dup.id and reporter = me) then
      raise exception 'keddy:already_reported';
    end if;
    insert into public.cat_reports (cat_id, reporter, kind, duplicate_of) values (dup.id, me, 'duplicate', keep.id);
    select count(distinct reporter) into n from public.cat_reports
      where cat_id = dup.id and kind = 'duplicate' and duplicate_of = keep.id;
    if n >= 3 or (dup.first_discoverer = me and dup.sighter_count <= 1) then
      perform public.merge_cats(dup.id, keep.id);
      return 'merged';
    end if;
    return 'recorded';
  end if;

  if exists (select 1 from public.cat_reports where cat_id = p_cat and reporter = me) then
    raise exception 'keddy:already_reported';
  end if;
  insert into public.cat_reports (cat_id, reporter, kind) values (p_cat, me, p_kind);
  select count(distinct reporter) into n from public.cat_reports
    where cat_id = p_cat and kind in ('not_a_cat', 'inappropriate');
  if n >= 3 or (a.first_discoverer = me and a.sighter_count <= 1) then
    update public.cats set hidden = true where id = p_cat;
    return 'hidden';
  end if;
  return 'recorded';
end $$;
revoke all on function public.report_cat(uuid, text, uuid) from public;
grant execute on function public.report_cat(uuid, text, uuid) to authenticated;

-- ---------------------------------------------------------------
-- 7. Giriş denemesi sınırı (0008): aynı ada gelen eş zamanlı denemeler sıraya girer. Gerisi aynı.
-- ---------------------------------------------------------------
create or replace function public.login_email(login text, password text)
returns text language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  name text := lower(trim(both from coalesce(login, '')));
  headers json := nullif(current_setting('request.headers', true), '')::json;
  ip text := trim(split_part(coalesce(headers ->> 'cf-connecting-ip', headers ->> 'x-forwarded-for', ''), ',', 1));
  user_fails int;
  ip_fails int;
  u_email text;
  u_hash text;
begin
  name := regexp_replace(name, '^@+', '');
  if name !~ '^[a-z0-9_]{3,20}$' or password is null or length(password) > 200 then
    return null;
  end if;

  -- Aynı ada gelen denemeler sıraya girer: aynı anda gönderilen istekler sınırı aşamaz.
  perform pg_advisory_xact_lock(hashtextextended('login:' || name, 0));

  delete from public.login_attempts where at < now() - interval '1 day';
  select count(*) filter (where key = 'u:' || name), count(*) filter (where ip <> '' and key = 'ip:' || ip)
    into user_fails, ip_fails
    from public.login_attempts where at > now() - interval '15 minutes';
  if user_fails >= 8 or ip_fails >= 30 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  select u.email, u.encrypted_password into u_email, u_hash
    from auth.users u join public.profiles p on p.id = u.id
   where p.username = name;
  if u_email is null then
    select u.email, u.encrypted_password into u_email, u_hash
      from auth.users u where lower(u.email) = name || '@users.catstanbul.invalid';
  end if;

  if u_email is not null and coalesce(u_hash, '') <> '' and u_hash = crypt(password, u_hash) then
    return u_email;
  end if;

  insert into public.login_attempts (key) values ('u:' || name);
  if ip <> '' then
    insert into public.login_attempts (key) values ('ip:' || ip);
  end if;
  return null;
end $$;
revoke all on function public.login_email(text, text) from public;
grant execute on function public.login_email(text, text) to anon, authenticated;

-- ---------------------------------------------------------------
-- 8. Depo: kişi başına günlük yükleme sınırı
-- ---------------------------------------------------------------
create or replace function public.photo_quota_ok(p_bucket text)
returns boolean language sql stable security definer set search_path = public as $$
  select count(*) < case p_bucket when 'cat-photos' then 150 else 120 end
  from storage.objects o
  where o.bucket_id = p_bucket and o.name like auth.uid()::text || '/%' and o.created_at > now() - interval '1 day'
$$;
revoke all on function public.photo_quota_ok(text) from public, anon;
grant execute on function public.photo_quota_ok(text) to authenticated;

drop policy if exists "cat photos upload own folder" on storage.objects;
create policy "cat photos upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'cat-photos' and (storage.foldername(name))[1] = auth.uid()::text and public.photo_quota_ok('cat-photos'));

drop policy if exists "comment photos upload by registered users" on storage.objects;
create policy "comment photos upload by registered users" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'comment-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.cat_open_for_comments(((storage.foldername(name))[2])::uuid)
    and public.photo_quota_ok('comment-photos')
  );

-- ---------------------------------------------------------------
-- 9. Gizlenmiş içerik sunucudan da okunamasın
-- ---------------------------------------------------------------
drop policy if exists "cats readable" on public.cats;
create policy "cats readable" on public.cats for select using (not hidden);

-- Yorum fotoğrafı: kendininki ya da GÖREBİLDİĞİN bir yorumun fotoğrafı (yorumların kendi kuralı burada da işler).
create index if not exists comments_photo_path on public.comments (photo_path) where photo_path is not null;
drop policy if exists "comment photos read by signed in" on storage.objects;
create policy "comment photos read by signed in" on storage.objects for select to authenticated
  using (
    bucket_id = 'comment-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text
         or exists (select 1 from public.comments c where c.photo_path = storage.objects.name))
  );
