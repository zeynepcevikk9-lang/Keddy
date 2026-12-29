/**
 * Semt/rota kartlarının fotoğrafsız hali: çizim yok. Semt tonunda düz, yumuşak pastel zemin
 * ve üstünde çok soluk İznik çini deseni (dergi/seyahat rehberi sade dili).
 * Gerçek fotoğraf varsa kart onu gösterir, bu yalnızca zemin olarak kalır.
 */
export function Scene({ tint, className, label }: { variant?: 'dusk'; tint?: string; className?: string; label?: string; seed?: number; tower?: boolean }) {
  return (
    <div
      className={`scene scene-tile ${className ?? ''}`}
      style={tint ? { ['--hue' as string]: tint } : undefined}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="scene-pat" />
    </div>
  );
}
