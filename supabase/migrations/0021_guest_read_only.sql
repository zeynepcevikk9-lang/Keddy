-- 0021: Misafir (hesap açmamış, anonim) kullanıcı yalnızca bakar.
-- 0001 → 0020 sonrasında Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Tekrar çalıştırmak güvenlidir.
--
-- NE ZAMAN: yeni arayüz canlıya yüklendikten HEMEN SONRA. Önce çalıştırılırsa eski arayüzdeki misafir kedi
-- fotoğraflayıp en sonda anlamsız bir hata görür. Yeni arayüz bu dosya olmadan da çalışır.
--
-- Misafir: harita, kedi kartları, galeri, Keşfet ve yorumları OKUR.
-- Hesap ister: kedi ekleme, görme kaydı, fotoğraf yükleme, takip, takma ad ve renk etiketi.
-- (Yorum, beğeni, bildirme ve isim değiştirme zaten hesap istiyordu: 0011, 0015, 0016, 0017, 0019.)
--
-- Eski misafir verisi silinmez ve değişmez: kartlarını görmeye devam eder, fotoğrafını gizleyebilir, takibi
-- bırakabilir, hesabını silebilir. Hesap açınca kimlik aynı kalır, hepsi yeni hesabına geçer.

create or replace function public.keddy_is_guest()
returns boolean language sql stable set search_path = public as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
$$;
revoke all on function public.keddy_is_guest() from public;
grant execute on function public.keddy_is_guest() to anon, authenticated;

-- "restrictive": var olan kuralların yerine geçmez, onlara EK şart olur (ikisi de tutmalı).
do $$
declare t text;
begin
  foreach t in array array['cats', 'sightings', 'cat_follows', 'bonds', 'profiles'] loop
    execute format('drop policy if exists "guests cannot insert" on public.%I', t);
    execute format('create policy "guests cannot insert" on public.%I as restrictive for insert to authenticated with check (not public.keddy_is_guest())', t);
  end loop;
  foreach t in array array['bonds', 'profiles'] loop
    execute format('drop policy if exists "guests cannot update" on public.%I', t);
    execute format('create policy "guests cannot update" on public.%I as restrictive for update to authenticated using (not public.keddy_is_guest())', t);
  end loop;
end $$;

drop policy if exists "guests cannot upload" on storage.objects;
create policy "guests cannot upload" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id not in ('cat-photos', 'comment-photos') or not public.keddy_is_guest());

-- Renk etiketi (0005'teki işlev + hesap şartı)
create or replace function public.set_cat_coat(p_cat uuid, p_coat text)
returns void language plpgsql security definer set search_path = public as $$
declare c public.cats;
begin
  if public.keddy_is_guest() then raise exception 'keddy:need_account'; end if;
  select * into c from public.cats where id = p_cat;
  if c.id is null or c.merged_into is not null or c.hidden then raise exception 'keddy:cat_gone'; end if;
  if not exists (select 1 from public.sightings s where s.cat_id = p_cat and s.user_id = auth.uid()) then
    raise exception 'keddy:need_sighting';
  end if;
  if c.coat is not null and c.first_discoverer is distinct from auth.uid() then
    raise exception 'keddy:bad_report';
  end if;
  update public.cats set coat = p_coat where id = p_cat;
end $$;
revoke all on function public.set_cat_coat(uuid, text) from public;
grant execute on function public.set_cat_coat(uuid, text) to authenticated;
