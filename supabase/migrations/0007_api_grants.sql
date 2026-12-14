-- Uygulamanın tablolara erişim izinleri (GRANT).
-- 0001-0006'dan SONRA Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Birden çok kez çalıştırmak zararsızdır.
--
-- Neden gerekli:
--   Supabase, 2026'dan itibaren açılan yeni projelerde public şemadaki tabloları uygulamaya
--   (anon / authenticated rollerine) otomatik açmıyor. İzin verilmezse site her tabloda
--   "permission denied for table cats" alır: harita boş kalır, kedi eklenemez.
--   Eski projelerde bu izinler zaten vardı; bu dosya orada bir şey değiştirmez.
--
-- Kimin neyi göreceğini RLS kuralları (0001-0006) belirlemeye devam eder; burada yalnızca
-- uygulamanın kullandığı işlemlere kapı açılır, fazlasına değil:
--   * kullanıcı adı sütununa istemci yazamaz (0002), görmeler değiştirilemez (0005),
--     raporlar yalnızca report_cat() ile yazılır (0005).

-- Herkese açık okumalar (giriş yapmamış ziyaretçi dahil).
grant select on public.profiles, public.cats, public.cats_public to anon, authenticated;

-- Profil: yalnızca takma ad (0002 ile aynı).
grant insert (id, nickname), update (id, nickname) on public.profiles to authenticated;

-- Kediler: ekleme. Değişiklik ve birleştirme yalnızca güvenli fonksiyonlarla.
grant insert on public.cats to authenticated;

-- Görmeler: okuma ve ekleme; değiştirme/silme yok.
grant select, insert on public.sightings to authenticated;

-- Bağ (kediye verdiğin takma ad): okuma, ekleme, güncelleme (upsert), silme.
grant select, insert, update, delete on public.bonds to authenticated;

-- Yorumlar: okuma, yazma, kendi yorumunu silme. Görünüm üzerinden okuma.
grant select, insert, delete on public.comments to authenticated;
grant select on public.comments_public to authenticated;

-- Beğeniler (0006 ile aynı).
grant select, insert, delete on public.comment_likes to authenticated;

-- Raporlar: yalnızca kendi raporunu okuma.
grant select on public.cat_reports to authenticated;
