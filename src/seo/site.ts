// Google için sabitler: kalıcı adres, giriş sayfasının başlığı/açıklaması ve Search Console doğrulaması.

/**
 * Keddy'nin kalıcı adresi. Uygulama başka adreslerde de yayında (eski adres, GitHub Pages); hepsi canonical olarak
 * burayı gösterir ki Google aynı içeriği üç ayrı site sanmasın.
 */
export const CANONICAL_SITE = 'https://keddy.com.tr/';

/**
 * Search Console "HTML etiketi" yöntemiyle verilen kod: <meta name="google-site-verification" content="BURASI" />.
 * Gizli değildir. Boşken etiket basılmaz. DNS ile doğrulandıysa gerekmez.
 */
export const GOOGLE_VERIFICATION = '';

export const HOME_TITLE = 'Keddy: İstanbul sokak kedileri haritası ve koleksiyonu';
export const HOME_DESCRIPTION =
  'İstanbul’un sokak kedilerini keşfet, fotoğrafla, kendi koleksiyonunu oluştur. Semt semt kedi rehberi ve kedili yürüyüş rotaları. Ücretsiz ve reklamsız.';
