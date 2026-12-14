import { BRAND, logoMark } from '../lib/logo';
import { CatSilhouette } from './Art';

/** Keddy damgası (src/lib/logo.ts ile aynı çizim). */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
      // statik, kendi ürettiğimiz SVG içeriği
      dangerouslySetInnerHTML={{ __html: logoMark() }}
    />
  );
}

/** Başlıktaki işaret: küçük boyutta halkasız kedi silüeti + "Keddy" yazısı. */
export function Wordmark({ size = 26 }: { size?: number }) {
  return (
    <span className="wordmark">
      <CatSilhouette size={size} body={BRAND.olive} bg={BRAND.bone} />
      <span className="brand">Keddy</span>
    </span>
  );
}
