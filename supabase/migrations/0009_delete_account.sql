-- Keddy: "Hesabımı sil" (gizlilik politikası ve mağaza kuralları için gerekli).
-- 0001-0008'den SONRA Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Birden çok kez çalıştırmak zararsızdır.
--
-- Uygulama sırası (src/data/supabaseStore.ts deleteAccount):
--   1) delete_my_account(false) ile fonksiyonun kurulu olduğunu sınar (hiçbir şey silmez),
--   2) kullanıcının kendi klasöründeki fotoğrafları Storage API ile siler (cat-photos, comment-photos),
--   3) delete_my_account(true) ile hesabı siler.
-- auth.users satırı silinince profil, görmeler, bağlar, yorumlar, beğeniler ve bildirimler
-- (hepsi "on delete cascade") birlikte silinir. Kullanıcının ilk bulduğu kediler ortak kayıt olduğu için
-- kalır; bulan kişi adı kalkar (first_discoverer -> null) ve kapak fotoğrafı başka birinin fotoğrafına
-- geçer, başka fotoğraf yoksa boşalır.

create or replace function public.delete_my_account(really boolean default false)
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if not really then
    return true;
  end if;

  -- Bu kişinin fotoğrafını kapak olarak kullanan kediler: başka birinin en yeni fotoğrafına geç.
  update public.cats c
     set photo_path = (
       select s.photo_path from public.sightings s
        where s.cat_id = c.id and s.user_id <> me and s.photo_path is not null
        order by s.created_at desc limit 1)
   where c.photo_path like me::text || '/%';

  -- Farklı kişi sayısı bu kişi çıkınca bir azalır.
  update public.cats c
     set sighter_count = greatest(0, c.sighter_count - 1)
   where exists (select 1 from public.sightings s where s.cat_id = c.id and s.user_id = me);

  delete from auth.users where id = me;
  return true;
end $$;

revoke all on function public.delete_my_account(boolean) from public, anon;
grant execute on function public.delete_my_account(boolean) to authenticated;
