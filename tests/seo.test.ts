import { describe, expect, it } from 'vitest';
import { HOODS, ROUTES } from '../src/data/guide';
import { PHOTO_SPOTS } from '../src/data/photoSpots';
import { clip, homeFallback, homeJsonLd, jsonLd, ROBOTS_TXT, seoPages, sitemapXml } from '../src/seo/pages';
import { CANONICAL_SITE, HOME_DESCRIPTION, HOME_TITLE } from '../src/seo/site';
import { ROUTE_SLUGS } from '../src/seo/slugs';

const pages = seoPages({ base: '/' });
const paths = new Set(pages.map((p) => p.path));
const attrs = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1]);

describe('Google rehber sayfaları', () => {
  it('her semt ve rota iki dilde ayrı sayfadır', () => {
    expect(Object.keys(ROUTE_SLUGS).sort()).toEqual(ROUTES.map((r) => r.id).sort());
    expect(pages).toHaveLength(2 * (3 + HOODS.length + ROUTES.length));
    expect(paths.size).toBe(pages.length);
    for (const p of paths) expect(p).toMatch(/^([a-z0-9-]+\/)+$/);
  });

  it('başlık ve açıklama dolu, benzersiz ve arama sonucuna sığacak uzunlukta', () => {
    for (const key of ['title', 'description'] as const) expect(new Set(pages.map((p) => p[key])).size, key).toBe(pages.length);
    for (const p of pages) {
      expect(p.title.length, p.title).toBeLessThanOrEqual(80);
      expect(p.description.length, p.description).toBeGreaterThanOrEqual(60);
      expect(p.description.length, p.description).toBeLessThanOrEqual(170);
      expect(attrs(p.html, /<h1>(.*?)<\/h1>/g)).toHaveLength(1);
    }
    expect(HOME_TITLE.length).toBeLessThanOrEqual(60);
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  it('canonical kendisini, hreflang karşılıklı olarak iki dili gösterir', () => {
    for (const p of pages) {
      expect(p.html).toContain(`<link rel="canonical" href="${CANONICAL_SITE}${p.path}" />`);
      expect(p.alternates[p.lang]).toBe(p.path);
      const twin = pages.find((x) => x.path === p.alternates[p.lang === 'tr' ? 'en' : 'tr'])!;
      expect(twin.alternates).toEqual(p.alternates);
    }
  });

  it('sayfa içi bağlantılar var olan sayfalara gider', () => {
    for (const p of pages)
      for (const href of attrs(p.html, /<a [^>]*href="\/([^"#]*)"/g)) expect(href === '' || paths.has(href), `${p.path} → ${href}`).toBe(true);
  });

  it('konum gizliliği: koordinat, harita bağlantısı ya da kedi sayfası yok', () => {
    const points = [...ROUTES.flatMap((r) => r.stops), ...PHOTO_SPOTS].flatMap((s) => [s.lat, s.lng].map(String));
    for (const p of pages) {
      for (const n of points) if (n.length > 5) expect(p.html.includes(n), `${p.path} ${n}`).toBe(false);
      expect(p.html).not.toMatch(/latitude|longitude|geo:|openstreetmap|google\.com\/maps|#\/(map|cat)\b|cat-photos|supabase/i);
    }
  });

  it('yapısal veri geçerli JSON ve betikten taşmaz', () => {
    for (const html of [...pages.map((p) => p.html), homeJsonLd()]) {
      const [ld] = attrs(html, /<script type="application\/ld\+json">(.*?)<\/script>/g);
      expect(JSON.parse(ld)['@graph'].length).toBe(2);
    }
    expect(jsonLd({ a: '</script>' })).not.toContain('</script></script>');
  });

  it('site haritası bütün sayfaları, robots.txt site haritasını içerir', () => {
    const locs = attrs(sitemapXml(pages), /<loc>(.*?)<\/loc>/g);
    expect(locs.sort()).toEqual([CANONICAL_SITE, ...pages.map((p) => CANONICAL_SITE + p.path)].sort());
    expect(ROBOTS_TXT).toContain(`Sitemap: ${CANONICAL_SITE}sitemap.xml`);
  });

  it('başka kök yolda (GitHub Pages) bağlantılar o yolla başlar', () => {
    const sub = seoPages({ base: '/Keddy/' });
    for (const p of sub) for (const href of attrs(p.html, /<(?:a|img) [^>]*(?:href|src)="([^"]*)"/g)) expect(href).toMatch(/^\/Keddy\//);
    expect(homeFallback('/Keddy/')).toContain('href="/Keddy/semtler/"');
  });

  it('uzun açıklama cümle ya da kelime sınırında kısalır', () => {
    expect(clip('kısa')).toBe('kısa');
    expect(clip('a'.repeat(80) + '. ' + 'b '.repeat(80))).toBe('a'.repeat(80) + '.');
    expect(clip('kelime '.repeat(40), 100)).toMatch(/kelime…$/);
  });
});
