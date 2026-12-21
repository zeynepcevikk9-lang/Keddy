-- Keddy (0013, eski PR 29): herkes kendi kedi fotoğraflarını listeleyebilsin (hesap silmede fotoğraflar gerçekten silinsin).
-- 0001-0012'den SONRA Supabase panelinde SQL Editor'e yapıştırıp çalıştırın. Birden çok kez çalıştırmak zararsızdır.
--
-- Neden: "Hesabımı sil" (0009) önce kişinin cat-photos/<kendi id>/ klasörünü Storage API ile listeleyip siler.
-- Storage, listelemek ve silmek için okuma (select) kuralı ister; cat-photos'ta yalnızca yükleme ve silme kuralı
-- vardı. Liste boş dönüyor, silme sessizce hiçbir şey yapmıyordu: hesap silinse de fotoğraflar herkese açık
-- adresinde kalıyordu (canlı sitede denendi).
-- Bu kural yalnızca kişinin KENDİ klasörünü açar. Kova zaten herkese açık (fotoğraflar adresleriyle
-- görülebiliyor); başkasının klasörünü listelemek yine kapalı.

drop policy if exists "cat photos read own folder" on storage.objects;
create policy "cat photos read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'cat-photos' and (storage.foldername(name))[1] = auth.uid()::text);
