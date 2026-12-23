-- 0017: Yorumlarda küfür/hakaret, açık adres ve telefon numarası süzgeci, yorum bildirme, semt alanında açık adres temizliği.
-- 0001 → 0016 sonrasında Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Çalıştırılmazsa uygulama kendi süzgeciyle yetinir (kötü yorumu göndermez ve göstermez), "Bildir" gizli kalır.
--
-- Ne yapar:
--   * Yeni yorum küfür, hakaret, kapı numaralı adres, koordinat ya da harita bağlantısı içeriyorsa reddedilir
--     (keddy:bad_words / keddy:address); telefon numarası, IBAN, WhatsApp bağlantısı ya da e-posta içeriyorsa da
--     (keddy:contact). Sosyal medya hesabı serbesttir. Kurallar ve listeler src/lib/textFilter.ts ile birebir aynıdır.
--   * ESKİ yorumlardan süzgece takılanlar silinmez, GİZLENİR: yalnızca yazan görür. Yanlış gizlenen bir yorumu açmak için:
--       update public.comments set hidden = false where id = '...';
--   * Hesabı olan herkes başkasının yorumunu bildirebilir (günde 20); 3 farklı kişi bildirince yorum gizlenir (galerideki kural).
--   * Gizli yorumlar popüler kedi sayımına girmez.
--   * Kedi isimleri de aynı süzgeçten geçer (0016'daki listeye ek olarak).
--   * Kedinin "semt" alanına yazılmış sokak/kapı numarası silinir; yerine ilçe adı görünür. Kedi koordinatları 0001'den beri
--     ~150 m'lik karenin merkezine yuvarlanır; bu değişmedi.

-- ---------------------------------------------------------------
-- Süzgeç yardımcıları
-- ---------------------------------------------------------------
-- Görünmez karakterler, benzer Kiril harfleri, aksanlar temizlenir; Türkçe küçük harf (ç ğ ı ö ş ü kalır).
create or replace function public.keddy_soften(p text, p_dotted boolean default false)
returns text language sql immutable set search_path = public as $$
  select translate(
    lower(translate(
      case when p_dotted then replace(s, 'I', 'i') else s end,
      'IİÇĞÖŞÜÂÎÛÉÈËÁÀÄÓÒÍÌÚÙÑ', 'ıiçğöşüâîûéèëáàäóòíìúùñ')),
    'âîûéèëáàäóòíìúùñ', 'aiueeeaaaooiiuun')
  from (select translate(
          regexp_replace(normalize(coalesce(p, ''), NFKC), U&'[\00AD\200B-\200F\2060\FEFF]', '', 'g'),
          'АВЕКМОРСТУХаекорстухіІ', 'ABEKMOPCTYXaekopctyxii') as s) x
$$;
create or replace function public.keddy_plain(p text)
returns text language sql immutable set search_path = public as $$ select translate(p, 'çğöşü', 'cgosu') $$;
create or replace function public.keddy_squeeze(p text)
returns text language sql immutable set search_path = public as $$ select regexp_replace(p, '([^*])\1+', '\1', 'g') $$;

-- Küfür ya da hakaret var mı? (hasBadWords ile aynı adımlar)
create or replace function public.keddy_has_bad_words(p text)
returns boolean language plpgsql immutable set search_path = public as $$
declare
  l_exact constant text[] := array['amk', 'amq', 'aq', 'mk', 'mq', 'oc', 'skm', 'amını', 'amın', 'ipne', 'pust', 'mal', 'malsin', 'malsın', 'malmisin', 'malmısın', 'sex', 'seks', 'dick', 'cock', 'pusy', 'niger', 'niga', 'fag', 'rape', 'twat', 'penis', 'vagina', 'kys', 'dumb', 'moron', 'morons', 'gotune', 'gotunu', 'gotun']; -- text-filter:exact
  l_exact_tr constant text[] := array['göt', 'götü', 'götüm', 'götün', 'götüne', 'götünü', 'götüme', 'götler', 'götoş', 'sik', 'sikis', 'sikiş', 'sikin', 'sikini', 'sikine', 'sıktır']; -- text-filter:exact_tr
  l_prefix constant text[] := array['orospu', 'orosbu', 'oruspu', 'orspu', 'amcik', 'amcık', 'aminak', 'amınak', 'aminis', 'amınıs', 'amına', 'amnako', 'amnak', 'yarak', 'yarag', 'dalyarak', 'hasikt', 'asiktir', 'sktr', 'sktir', 'pezeven', 'pezevek', 'yavsak', 'gotver', 'gotlek', 'kaltak', 'surtuk', 'fahise', 'kerhane', 'kahpe', 'gavat', 'tasak', 'ibne', 'kevase', 'godos', 'avradini', 'avradını', 'boktan', 'gebersin', 'geberin', 'salak', 'aptal', 'gerizekal', 'gerzek', 'serefsiz', 'namusuz', 'haysiyetsiz', 'dangalak', 'ahmak', 'embesil', 'beyinsiz', 'lavuk', 'hoduk', 'andaval', 'denyo', 'soysuz', 'fuck', 'motherf', 'bitch', 'shit', 'cunt', 'whore', 'slut', 'porn', 'fagot', 'nigers', 'hitler', 'rapist', 'ashole', 'bastard', 'wanker', 'retard', 'idiot', 'stupid']; -- text-filter:prefix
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

-- Kapı numaralı adres, koordinat ya da harita bağlantısı var mı?
create or replace function public.keddy_has_address(p text)
returns boolean language sql immutable set search_path = public as $$
  select s ~ '(maps\.app\.goo\.gl|goo\.gl/maps|google\.[a-z.]{2,6}/maps|maps\.google|maps\.apple\.com|openstreetmap\.org|yandex\.[a-z.]{2,6}/(maps|harita)|waze\.com)'
      or s ~ '4[01][.,][0-9]{3,}[^0-9]{1,6}2[789][.,][0-9]{3,}'
      or s ~ '\y(sokak|sokagi|sok|sk|cadde|caddesi|cad|cd|bulvari|blv|apartmani|apt|mahallesi|mah|mh)\y.{0,30}\yno\y\s*[:.]?\s*[0-9]'
      or s ~ '\yno\s*[:.]?\s*[0-9]{1,4}\y.{0,20}\y(sokak|sokagi|sok|sk|cadde|caddesi|cad|cd|bulvari|blv|apartmani|apt|mahallesi|mah|mh)\y'
      or s ~ '\y(sokak|sokagi|sok|sk|caddesi|cad|cd)\y\.?\s*[0-9]{1,4}\s*(/\s*[0-9]+|$|[,.])'
  from (select translate(public.keddy_plain(public.keddy_soften(p)), 'ı', 'i') as s) x
$$;
-- Telefon numarası, IBAN, WhatsApp bağlantısı ya da e-posta var mı? Sosyal medya hesabı serbesttir.
create or replace function public.keddy_has_contact(p text)
returns boolean language sql immutable set search_path = public as $$
  select s ~ '(^|[^0-9])((\+|00)?[^0-9a-z:]{0,3}90)?[^0-9a-z:]{0,3}0?[^0-9a-z:]{0,3}5([^0-9a-z:]{0,3}[0-9]){9}([^0-9]|$)' -- text-filter:contact
      or s ~ '(^|[^0-9])((\+|00)?[^0-9a-z:]{0,3}90[^0-9a-z:]{0,3})?0?[^0-9a-z:]{0,3}[2-4][0-9]{2}[^0-9a-z:]{0,3}[0-9]{3}[^0-9a-z:]{0,3}[0-9]{2}[^0-9a-z:]{0,3}[0-9]{2}([^0-9]|$)' -- text-filter:contact
      or s ~ '\+[^0-9a-z:]{0,3}[1-9]([^0-9a-z:]{0,3}[0-9]){7,}' -- text-filter:contact
      or s ~ '(^|[^0-9a-z_.])[0-9]{10,}' -- text-filter:contact
      or s ~ '(^|[^a-z])tr[^0-9a-z:]{0,3}[0-9]{2}([^0-9a-z:]{0,3}[0-9]){20}' -- text-filter:contact
      or s ~ '(wa\.me|whatsapp\.com)/' -- text-filter:contact
      or s ~ '[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]{2,}' -- text-filter:contact
  from (select translate(public.keddy_plain(public.keddy_soften(p)), 'ı', 'i') as s) x
$$;
create or replace function public.keddy_area_is_address(p text)
returns boolean language sql immutable set search_path = public as $$
  select public.keddy_has_address(p) or public.keddy_has_contact(p)
      or translate(public.keddy_plain(public.keddy_soften(p)), 'ı', 'i')
         ~ '\y(sokak|sokagi|sok|sk|apt|apartman|apartmani|daire)\y|\yno\s*[:.]?\s*[0-9]|[0-9]+\s*/\s*[0-9]+'
$$;

-- null (uygun), 'bad_words', 'address' ya da 'contact'.
create or replace function public.keddy_text_problem(p text)
returns text language sql immutable set search_path = public as $$
  select case when public.keddy_has_bad_words(p) then 'bad_words' when public.keddy_has_address(p) then 'address'
              when public.keddy_has_contact(p) then 'contact' end
$$;

-- ---------------------------------------------------------------
-- Yorumlar: yeni yorum süzgeci, gizleme
-- ---------------------------------------------------------------
alter table public.comments add column if not exists hidden boolean not null default false;

create or replace function public.comments_text_guard()
returns trigger language plpgsql set search_path = public as $$
declare problem text := public.keddy_text_problem(new.body);
begin
  if problem is not null then raise exception 'keddy:%', problem; end if;
  new.hidden := false;
  return new;
end $$;
drop trigger if exists comments_text_guard on public.comments;
create trigger comments_text_guard before insert on public.comments
  for each row execute function public.comments_text_guard();

-- Gizli yorumu yalnızca yazan görür.
drop policy if exists "comments read by signed in" on public.comments;
create policy "comments read by signed in" on public.comments for select to authenticated
  using (not hidden or user_id = auth.uid());

create or replace view public.comments_public with (security_invoker = true) as
  select cm.id, cm.cat_id, cm.user_id, coalesce('@' || p.username, p.nickname) as author_nickname,
         cm.body, cm.tags, cm.created_at, cm.photo_path, cm.parent_id,
         (select count(*) from public.comment_likes l where l.comment_id = cm.id)::int as like_count,
         exists (select 1 from public.comment_likes l where l.comment_id = cm.id and l.user_id = auth.uid()) as liked_by_me,
         cm.hidden
  from public.comments cm left join public.profiles p on p.id = cm.user_id;
revoke all on public.comments_public from anon;
grant select on public.comments_public to authenticated;

-- Var olan yorumlar: süzgece takılanlar gizlenir (silinmez).
update public.comments set hidden = true where not hidden and public.keddy_text_problem(body) is not null;

-- ---------------------------------------------------------------
-- Yorum bildirme (report_photo ile aynı kurallar)
-- ---------------------------------------------------------------
create table if not exists public.comment_reports (
  comment_id uuid not null references public.comments on delete cascade,
  reporter uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter)
);
create index if not exists comment_reports_reporter on public.comment_reports (reporter, created_at);
alter table public.comment_reports enable row level security;
-- Kural yok: tabloya yalnızca aşağıdaki güvenli fonksiyon yazar ve okur.
revoke all on public.comment_reports from anon, authenticated;

-- 'recorded' ya da (3. farklı kişide) 'hidden' döner.
create or replace function public.report_comment(p_comment uuid)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  owner uuid;
  n int;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'keddy:need_account';
  end if;
  select c.user_id into owner from public.comments c where c.id = p_comment and not c.hidden for update;
  if owner is null then raise exception 'keddy:comment_gone'; end if;
  if owner = me then raise exception 'keddy:not_yours'; end if;
  if exists (select 1 from public.comment_reports where comment_id = p_comment and reporter = me) then
    raise exception 'keddy:already_reported';
  end if;
  if (select count(*) from public.comment_reports r where r.reporter = me and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'keddy:rate_limit';
  end if;
  insert into public.comment_reports (comment_id, reporter) values (p_comment, me);
  select count(*) into n from public.comment_reports where comment_id = p_comment;
  if n < 3 then return 'recorded'; end if;
  update public.comments set hidden = true where id = p_comment;
  return 'hidden';
end $$;
revoke all on function public.report_comment(uuid) from public;
grant execute on function public.report_comment(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Kedi isimleri aynı süzgeçten de geçsin; semt alanında açık adres kalmasın
-- ---------------------------------------------------------------
create or replace function public.cats_text_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.name is distinct from old.name) 
     and (public.keddy_has_bad_words(new.name) or public.keddy_has_contact(new.name)) then
    raise exception 'keddy:bad_name';
  end if;
  if public.keddy_area_is_address(new.area) then new.area := null; end if;
  return new;
end $$;
drop trigger if exists cats_text_guard on public.cats;
create trigger cats_text_guard before insert or update of name, area on public.cats
  for each row execute function public.cats_text_guard();

update public.cats set area = null where public.keddy_area_is_address(area);

-- ---------------------------------------------------------------
-- Popüler kediler (0012): gizli yorumlar sayılmaz. Gerisi aynı.
-- ---------------------------------------------------------------
create or replace function public.popular_cats(p_days integer default 7, p_limit integer default 5)
returns table (cat_id uuid, comments integer, people integer, likes integer, sightings integer, score integer)
language sql stable security definer set search_path = public as $$
  with since as (
    select now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 62)) as t
  ),
  per_day as (
    select c.cat_id, c.user_id, least(count(*), 3)::integer as n
    from public.comments c, since
    where c.created_at >= since.t and not c.hidden
    group by c.cat_id, c.user_id, (c.created_at at time zone 'Europe/Istanbul')::date
  ),
  cm as (
    select cat_id, sum(n)::integer as comments, count(distinct user_id)::integer as people
    from per_day group by cat_id
  ),
  lk as (
    select c.cat_id, count(*)::integer as likes
    from public.comment_likes l
    join public.comments c on c.id = l.comment_id and not c.hidden, since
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
