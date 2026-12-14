import { logoMark } from '../lib/logo';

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

/** Başlıktaki işaret: küçük boyutta yuvarlak kedi logosu + "Keddy" yazısı. */
export function Wordmark({ size = 26 }: { size?: number }) {
  return (
    <span className="wordmark">
      <svg
        width={size}
        height={size}
        viewBox="20 20 472 472"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: logoMark(undefined, undefined, { ring: false }) }}
      />
      <span className="brand">Keddy</span>
    </span>
  );
}
