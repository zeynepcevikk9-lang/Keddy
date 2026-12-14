import { logoMark, type LogoTone } from '../lib/logo';

/** Keddy kedi başı işareti (src/lib/logo.ts ile aynı çizim). */
export function LogoMark({ size = 32, tone = 'blue', className }: { size?: number; tone?: LogoTone; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
      // statik, kendi ürettiğimiz SVG içeriği
      dangerouslySetInnerHTML={{ __html: logoMark(tone) }}
    />
  );
}

/** İşaret + "Keddy" yazısı. */
export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span className="wordmark">
      <LogoMark size={size} />
      <span className="brand">Keddy</span>
    </span>
  );
}
