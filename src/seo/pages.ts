// Google'da bulunabilen rehber sayfaları. Uygulama tek sayfadır ve adresleri # ile değişir; Google # sonrasını ayrı
// sayfa saymaz. Bu yüzden semtler, rotalar ve "İstanbul ve kedileri" yazısı derlemede düz HTML olarak da üretilir
// (vite.config.ts). İçerik uygulamayla aynı kaynaktan gelir: src/data/guide.ts, photoSpots.ts, story.ts.
//
// Gizlilik: bu sayfalarda tek tek kediler, kedi sayısı, koordinat ya da harita bağlantısı YOKTUR (tests/seo.test.ts).

import { HOODS, ROUTES, hoodById, routeArea, routeMeters, routeMinutes, type Hood, type WalkRoute } from '../data/guide';
import { PHOTO_SPOTS } from '../data/photoSpots';
import { hoodPhoto, routePhoto, PHOTOS, type PlacePhoto } from '../data/placePhotos';
import { STORY, STORY_LEAD, STORY_SOURCES, STORY_TITLE } from '../data/story';
import { exploreEn, exploreTr } from '../locales/explore';
import { CAT_BODY, CAT_TAIL, CAT_VIEWBOX } from '../lib/logo';
import { PASSPORT_STOPS } from '../lib/passport';
import { CANONICAL_SITE, HOME_DESCRIPTION } from './site';
import { PAGE_CSS } from './pageCss';
import { DIRS, ROUTE_SLUGS, type Slug } from './slugs';

export type Lang = 'tr' | 'en';
const LANGS: Lang[] = ['tr', 'en'];

export type SeoPage = {
  lang: Lang;
  /** Site köküne göre adres, sonunda / ile: 'semtler/galata/' */
  path: string;
  /** Aynı sayfanın iki dildeki adresi (hreflang). */
  alternates: Slug;
  title: string;
  description: string;
  html: string;
};

type Options = {
  /** Uygulamanın kök yolu ('/' ya da '/Keddy/'). */
  base: string;
  /** Derlenen yazı tipi dosyaları için @font-face kuralları. */
  fontCss?: string;
};

type Draft = Omit<SeoPage, 'html'> & {
  h1: string;
  kicker?: string;
  lead: string;
  photo: PlacePhoto | null;
  crumbs: { name: string; path: string }[];
  body: string;
  /** Uygulamada açılacak ekran (# sonrası). */
  appHash: string;
  ld: Record<string, unknown>;
};

const T = {
  tr: {
    hoods: 'Semtler',
    routes: 'Rotalar',
    guide: 'İstanbul sokak kedileri',
    hoodsTitle: 'İstanbul’da kedilerle gezilecek semtler',
    hoodsLead: 'Sokak kedileriyle ünlü semtler: kısa hikâyeleri, nasıl gidileceği ve çevredeki yürüyüş rotaları.',
    routesTitle: 'İstanbul yürüyüş rotaları',
    routesLead: 'Kedili sokaklardan, Boğaz kıyısından ve tarihî semtlerden geçen, kendi başına yürüyebileceğin rotalar.',
    spots: 'Kedili fotoğraf için güzel köşeler',
    otherRoutes: 'Diğer rotalar',
    otherHoods: 'Aynı yakadaki diğer semtler',
    allRoutes: 'Bütün rotalar',
    allHoods: 'Bütün semtler',
    catRoutes: 'Kedili yürüyüş rotaları',
    time: 'Süre',
    distance: 'Yürüyüş',
    stops: 'Durak',
    level: 'Zorluk',
    hoodOf: 'Rotanın semti',
    openApp: 'Keddy’de aç',
    appLine: 'Sokakta gördüğün kediyi fotoğrafla, kartını koleksiyonuna ekle. Ücretsiz, reklamsız.',
    privacy: 'Keddy kedilerin tam yerini paylaşmaz.',
    about: 'Keddy uygulaması',
    legal: 'Gizlilik',
    help: 'Yaralı kedi için yardım',
    crumbs: 'Sayfa yolu',
    menu: 'Rehber',
  },
  en: {
    hoods: 'Neighbourhoods',
    routes: 'Routes',
    guide: 'Istanbul street cats',
    hoodsTitle: 'Istanbul neighbourhoods to explore with cats',
    hoodsLead: 'Neighbourhoods known for their street cats: short stories, how to get there and walking routes nearby.',
    routesTitle: 'Istanbul walking routes',
    routesLead: 'Self-guided walks through cat-filled lanes, along the Bosphorus and across the historic quarters.',
    spots: 'Good corners for a cat photo',
    otherRoutes: 'Other routes',
    otherHoods: 'More neighbourhoods on this side',
    allRoutes: 'All routes',
    allHoods: 'All neighbourhoods',
    catRoutes: 'Walking routes with cats',
    time: 'Time',
    distance: 'Walking',
    stops: 'Stops',
    level: 'Difficulty',
    hoodOf: 'Neighbourhood',
    openApp: 'Open in Keddy',
    appLine: 'Photograph the cats you meet and add their cards to your collection. Free, no ads.',
    privacy: 'Keddy never shares a cat’s exact location.',
    about: 'The Keddy app',
    legal: 'Privacy',
    help: 'Help for an injured cat',
    crumbs: 'Breadcrumb',
    menu: 'Guide',
  },
} as const;

const label = (lang: Lang, key: keyof typeof exploreTr) => (lang === 'tr' ? exploreTr : exploreEn)[key];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Betik içine gömülen JSON: metindeki "</script>" etiketi kapatamasın. */
export const jsonLd = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

const absolute = (path: string) => CANONICAL_SITE + path;

export const hoodPath = (id: string, lang: Lang) => `${DIRS.hoods[lang]}${id}/`;
export const routePath = (id: string, lang: Lang) => `${DIRS.routes[lang]}${ROUTE_SLUGS[id][lang]}/`;
const both = (f: (lang: Lang) => string): Slug => ({ tr: f('tr'), en: f('en') });

function duration(min: number, lang: Lang): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const [H, M] = lang === 'tr' ? ['sa', 'dk'] : ['h', 'min'];
  return [h ? `${h} ${H}` : '', m ? `${m} ${M}` : ''].filter(Boolean).join(' ');
}

const km = (route: WalkRoute, lang: Lang) =>
  `${(routeMeters(route) / 1000).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', { maximumFractionDigits: 1 })} km`;

/** Arama sonucunda kesilmeden görünsün diye cümle sınırında kısaltır. */
export function clip(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
  if (sentence > 70) return `${cut.slice(0, sentence)}.`;
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '')}…`;
}

// ---- Parçalar ----

function card(href: string, title: string, sub: string, photo: PlacePhoto | null, base: string): string {
  const img = photo
    ? `<img src="${base}${photo.src}" alt="" loading="lazy" width="112" height="84"${photo.focus ? ` style="object-position:${photo.focus}"` : ''}>`
    : '';
  return `<li><a class="card" href="${base}${href}">${img}<span><strong>${esc(title)}</strong><small>${esc(sub)}</small></span></a></li>`;
}

const hoodCard = (h: Hood, lang: Lang, base: string) => card(hoodPath(h.id, lang), h.name, h.tagline[lang], hoodPhoto(h.id), base);
const routeCard = (r: WalkRoute, lang: Lang, base: string) =>
  card(routePath(r.id, lang), r.title[lang], `${routeArea(r)} · ${duration(routeMinutes(r), lang)} · ${km(r, lang)}`, routePhoto(r), base);

const cards = (items: string[]) => `<ul class="cards">${items.join('')}</ul>`;
const section = (title: string, inner: string) => `<section><h2>${esc(title)}</h2>${inner}</section>`;

const itemList = (items: { name: string; path: string }[]) => ({
  '@type': 'ItemList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: absolute(it.path) })),
});

const ISTANBUL = { '@type': 'City', name: 'İstanbul', sameAs: 'https://tr.wikipedia.org/wiki/%C4%B0stanbul' };

// ---- Sayfalar ----

function guideDraft(lang: Lang, base: string): Draft {
  const t = T[lang];
  const catRoutes = ROUTES.filter((r) => r.themes.includes('cats'));
  const title = lang === 'tr' ? 'İstanbul sokak kedileri: hikâyeleri ve semtleri' : 'Istanbul street cats: their story and where to meet them';
  const description =
    lang === 'tr'
      ? 'İstanbul’un sokak kedileri neden bu kadar ünlü? Gli ve Tombili’nin hikâyesi, kedileriyle bilinen semtler ve kedili yürüyüş rotaları.'
      : 'Why are Istanbul’s street cats so famous? The story of Gli and Tombili, the neighbourhoods known for their cats and walks to meet them.';
  return {
    lang,
    path: DIRS.guide[lang],
    alternates: DIRS.guide,
    title: `${title} · Keddy`,
    description,
    h1: title,
    kicker: STORY_TITLE[lang],
    lead: STORY_LEAD[lang],
    photo: PHOTOS['sultanahmet-kedi'],
    crumbs: [{ name: t.guide, path: DIRS.guide[lang] }],
    body:
      STORY.map((p) => section(p.title[lang], `<p>${esc(p.body[lang])}</p>`)).join('') +
      section(t.hoodsTitle, cards(HOODS.map((h) => hoodCard(h, lang, base)))) +
      section(t.catRoutes, cards(catRoutes.map((r) => routeCard(r, lang, base)))) +
      `<p class="note">${esc(STORY_SOURCES[lang])}</p>`,
    appHash: '#/explore/story',
    ld: {
      '@type': 'Article',
      headline: title,
      description,
      inLanguage: lang,
      image: absolute(PHOTOS['sultanahmet-kedi'].src),
      mainEntityOfPage: absolute(DIRS.guide[lang]),
      author: { '@type': 'Organization', name: 'Keddy', url: CANONICAL_SITE },
      publisher: { '@type': 'Organization', name: 'Keddy', url: CANONICAL_SITE },
    },
  };
}

function hoodsDraft(lang: Lang, base: string): Draft {
  const t = T[lang];
  const side = (s: Hood['side']) =>
    section(label(lang, `explore.${s}`), cards(HOODS.filter((h) => h.side === s).map((h) => hoodCard(h, lang, base))));
  return {
    lang,
    path: DIRS.hoods[lang],
    alternates: DIRS.hoods,
    title: `${t.hoodsTitle} · Keddy`,
    description: t.hoodsLead,
    h1: t.hoodsTitle,
    lead: t.hoodsLead,
    photo: null,
    crumbs: [{ name: t.hoods, path: DIRS.hoods[lang] }],
    body: side('europe') + side('asia'),
    appHash: '#/explore/all/hoods',
    ld: {
      '@type': 'CollectionPage',
      name: t.hoodsTitle,
      description: t.hoodsLead,
      inLanguage: lang,
      mainEntity: itemList(HOODS.map((h) => ({ name: h.name, path: hoodPath(h.id, lang) }))),
    },
  };
}

function routesDraft(lang: Lang, base: string): Draft {
  const t = T[lang];
  return {
    lang,
    path: DIRS.routes[lang],
    alternates: DIRS.routes,
    title: lang === 'tr' ? `${t.routesTitle}: ${ROUTES.length} gezi rotası · Keddy` : `${t.routesTitle}: ${ROUTES.length} self-guided walks · Keddy`,
    description: t.routesLead,
    h1: t.routesTitle,
    lead: t.routesLead,
    photo: null,
    crumbs: [{ name: t.routes, path: DIRS.routes[lang] }],
    body: cards(ROUTES.map((r) => routeCard(r, lang, base))),
    appHash: '#/explore/all/routes',
    ld: {
      '@type': 'CollectionPage',
      name: t.routesTitle,
      description: t.routesLead,
      inLanguage: lang,
      mainEntity: itemList(ROUTES.map((r) => ({ name: r.title[lang], path: routePath(r.id, lang) }))),
    },
  };
}

function hoodDraft(hood: Hood, lang: Lang, base: string): Draft {
  const t = T[lang];
  const note = PASSPORT_STOPS.find((s) => s.id === hood.id)?.note[lang];
  const spots = PHOTO_SPOTS.filter((s) => s.hood === hood.id);
  const routes = ROUTES.filter((r) => r.hood === hood.id);
  const others = HOODS.filter((h) => h.side === hood.side && h.id !== hood.id);
  const photo = hoodPhoto(hood.id);
  const description = clip(`${hood.tagline[lang]}. ${note ?? ''} ${hood.story[lang]}`);
  const path = hoodPath(hood.id, lang);
  return {
    lang,
    path,
    alternates: both((l) => hoodPath(hood.id, l)),
    title: lang === 'tr' ? `${hood.name} sokak kedileri ve semt rehberi · Keddy` : `${hood.name} street cats and neighbourhood guide · Keddy`,
    description,
    h1: hood.name,
    kicker: label(lang, `explore.${hood.side}`),
    lead: hood.tagline[lang],
    photo,
    crumbs: [
      { name: t.hoods, path: DIRS.hoods[lang] },
      { name: hood.name, path },
    ],
    body:
      `<p>${esc(hood.story[lang])}</p>` +
      (note ? `<blockquote><strong>${esc(label(lang, 'explore.catNote'))}</strong><p>${esc(note)}</p></blockquote>` : '') +
      section(label(lang, 'explore.tips'), `<ul>${hood.tips.map((x) => `<li>${esc(x[lang])}</li>`).join('')}</ul>`) +
      section(label(lang, 'explore.getThere'), `<p>${esc(hood.transport[lang])}</p>`) +
      (spots.length
        ? section(t.spots, `<dl>${spots.map((s) => `<dt>${esc(s.name[lang])}</dt><dd>${esc(s.frame[lang])} <em>${esc(label(lang, `spots.${s.light}`))}.</em></dd>`).join('')}</dl>`)
        : '') +
      (routes.length ? section(label(lang, 'explore.routesHere'), cards(routes.map((r) => routeCard(r, lang, base)))) : '') +
      section(t.otherHoods, cards(others.map((h) => hoodCard(h, lang, base)))),
    appHash: `#/explore/hood/${hood.id}`,
    ld: {
      '@type': 'TouristDestination',
      name: hood.name,
      description: hood.story[lang],
      url: absolute(path),
      ...(photo && { image: absolute(photo.src) }),
      containedInPlace: ISTANBUL,
    },
  };
}

function routeDraft(route: WalkRoute, lang: Lang, base: string): Draft {
  const t = T[lang];
  const hood = route.hood ? hoodById(route.hood) : undefined;
  const photo = routePhoto(route);
  const path = routePath(route.id, lang);
  const mins = duration(routeMinutes(route), lang);
  // Önce aynı semttekiler, sonra aynı temadakiler.
  const near = ROUTES.filter((r) => r.id !== route.id && !!r.hood && r.hood === route.hood);
  const alike = ROUTES.filter((r) => r.id !== route.id && !near.includes(r) && r.themes[0] === route.themes[0]);
  const stats: [string, string][] = [
    [t.time, `~${mins}`],
    [t.distance, `~${km(route, lang)}`],
    [t.stops, String(route.stops.length)],
    [t.level, label(lang, `explore.level.${route.level}`)],
  ];
  const facts = lang === 'tr' ? `${route.stops.length} durak, yaklaşık ${km(route, lang)}, ${mins}.` : `${route.stops.length} stops, about ${km(route, lang)}, ${mins}.`;
  const hasFerry = route.stops.some((s) => s.by === 'ferry');
  return {
    lang,
    path,
    alternates: both((l) => routePath(route.id, l)),
    title: lang === 'tr' ? `${route.title.tr} · Yürüyüş rotası · Keddy` : `${route.title.en} · Istanbul walk · Keddy`,
    description: `${clip(route.summary[lang], 125)} ${facts}`,
    h1: route.title[lang],
    kicker: routeArea(route),
    lead: route.summary[lang],
    photo,
    crumbs: [
      { name: t.routes, path: DIRS.routes[lang] },
      { name: route.title[lang], path },
    ],
    body:
      `<dl class="stats">${stats.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` +
      section(
        label(lang, 'explore.routeStops'),
        `<ol class="stops">${route.stops
          .map((s) => `<li><strong>${esc(s.name)}</strong>${s.by === 'ferry' ? ` <em>${esc(label(lang, 'explore.byFerry'))}</em>` : ''}<p>${esc(s.note[lang])}</p></li>`)
          .join('')}</ol>${hasFerry ? `<p class="note">${esc(label(lang, 'explore.ferryNote'))}</p>` : ''}`,
      ) +
      (hood ? section(t.hoodOf, cards([hoodCard(hood, lang, base)])) : '') +
      section(t.otherRoutes, cards([...near, ...alike].slice(0, 4).map((r) => routeCard(r, lang, base)))),
    appHash: `#/explore/route/${route.id}`,
    ld: {
      '@type': 'TouristTrip',
      name: route.title[lang],
      description: route.summary[lang],
      url: absolute(path),
      ...(photo && { image: absolute(photo.src) }),
      itinerary: {
        '@type': 'ItemList',
        numberOfItems: route.stops.length,
        itemListElement: route.stops.map((s, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Place', name: s.name } })),
      },
    },
  };
}

// ---- Şablon ----

const hreflangLinks = (alt: Slug) =>
  [...LANGS.map((l) => [l, alt[l]] as const), ['x-default', alt.tr] as const]
    .map(([l, p]) => `<link rel="alternate" hreflang="${l}" href="${absolute(p)}" />`)
    .join('\n');

function render(d: Draft, { base, fontCss = '' }: Options): SeoPage {
  const t = T[d.lang];
  const other: Lang = d.lang === 'tr' ? 'en' : 'tr';
  const url = absolute(d.path);
  const credit = d.photo && d.photo.credit.replace(/^Foto: /, d.lang === 'tr' ? 'Foto: ' : 'Photo: ');
  const crumbLd = {
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Keddy', path: '' }, ...d.crumbs].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: absolute(c.path) })),
  };
  const nav = [
    [DIRS.guide[d.lang], t.guide],
    [DIRS.hoods[d.lang], t.hoods],
    [DIRS.routes[d.lang], t.routes],
  ]
    .map(([p, name]) => `<a href="${base}${p}"${p === d.path ? ' aria-current="page"' : ''}>${esc(name)}</a>`)
    .join('');
  const html = `<!doctype html>
<html lang="${d.lang}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="#E2D9CC" />
<title>${esc(d.title)}</title>
<meta name="description" content="${esc(d.description)}" />
<link rel="canonical" href="${url}" />
${hreflangLinks(d.alternates)}
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml" />
<link rel="icon" href="${base}favicon-32.png" type="image/png" sizes="32x32" />
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="Keddy" />
<meta property="og:title" content="${esc(d.title)}" />
<meta property="og:description" content="${esc(d.description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${absolute('og.png')}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:locale" content="${d.lang === 'tr' ? 'tr_TR' : 'en_GB'}" />
<meta property="og:locale:alternate" content="${d.lang === 'tr' ? 'en_GB' : 'tr_TR'}" />
<meta name="twitter:card" content="summary_large_image" />
<style>${fontCss}${PAGE_CSS}</style>
${jsonLd({ '@context': 'https://schema.org', '@graph': [d.ld, crumbLd] })}
</head>
<body>
<header>
<a class="brand" href="${base}"><svg viewBox="${CAT_VIEWBOX}" aria-hidden="true"><path d="${CAT_BODY}" fill="currentColor"/><path d="${CAT_TAIL}" fill="none" stroke="currentColor" stroke-width="26" stroke-linecap="round"/></svg>Keddy</a>
<nav aria-label="${esc(t.menu)}">${nav}</nav>
<a class="lang" href="${base}${d.alternates[other]}" hreflang="${other}" lang="${other}">${other === 'en' ? 'English' : 'Türkçe'}</a>
</header>
<main>
${d.crumbs.length > 1 ? `<nav class="crumbs" aria-label="${esc(t.crumbs)}"><a href="${base}${d.crumbs[0].path}">${esc(d.crumbs[0].name)}</a></nav>` : ''}
${d.kicker ? `<p class="kicker">${esc(d.kicker)}</p>` : ''}
<h1>${esc(d.h1)}</h1>
<p class="lead">${esc(d.lead)}</p>
${d.photo ? `<figure><img src="${base}${d.photo.src}" alt="${esc(d.photo.alt[d.lang])}" width="900" height="600"${d.photo.focus ? ` style="object-position:${d.photo.focus}"` : ''}><figcaption>${esc(d.photo.alt[d.lang])}. ${esc(credit ?? '')}</figcaption></figure>` : ''}
${d.body}
<aside class="app"><p>${esc(t.appLine)}</p><a class="btn" href="${base}${d.appHash}">${esc(t.openApp)}</a></aside>
</main>
<footer><p>${esc(t.privacy)}</p><p><a href="${base}">${esc(t.about)}</a> <a href="${base}#/help">${esc(t.help)}</a> <a href="${base}#/privacy">${esc(t.legal)}</a></p></footer>
</body>
</html>
`;
  return { lang: d.lang, path: d.path, alternates: d.alternates, title: d.title, description: d.description, html };
}

export function seoPages(opts: Options): SeoPage[] {
  return LANGS.flatMap((lang) => [
    guideDraft(lang, opts.base),
    hoodsDraft(lang, opts.base),
    routesDraft(lang, opts.base),
    ...HOODS.map((h) => hoodDraft(h, lang, opts.base)),
    ...ROUTES.map((r) => routeDraft(r, lang, opts.base)),
  ]).map((d) => render(d, opts));
}

/** Google'a bütün sayfaları ve dil eşlerini bildiren site haritası. */
export function sitemapXml(pages: Pick<SeoPage, 'path' | 'alternates'>[]): string {
  const url = (p: Pick<SeoPage, 'path' | 'alternates'>) =>
    `  <url>\n    <loc>${absolute(p.path)}</loc>\n${[...LANGS.map((l) => [l, p.alternates[l]] as const), ['x-default', p.alternates.tr] as const]
      .map(([l, path]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${absolute(path)}"/>\n`)
      .join('')}  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>\n    <loc>${CANONICAL_SITE}</loc>\n  </url>
${pages.map(url).join('\n')}
</urlset>
`;
}

export const ROBOTS_TXT = `User-agent: *
Allow: /

Sitemap: ${CANONICAL_SITE}sitemap.xml
`;

/** Giriş sayfası (index.html) için yapısal veri: Google'daki site adı ve uygulama bilgisi. */
export function homeJsonLd(): string {
  return jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: 'Keddy', url: CANONICAL_SITE, inLanguage: ['tr', 'en'], description: HOME_DESCRIPTION },
      { '@type': 'Organization', name: 'Keddy', url: CANONICAL_SITE, logo: `${CANONICAL_SITE}icon-512.png` },
    ],
  });
}

/**
 * index.html'de uygulama yüklenene kadar duran düz içerik. Açılış animasyonunun altında kalır, React ilk çizimde siler;
 * JavaScript çalışmazsa (noscript) görünür. Arama motorları rehber sayfalarının bağlantılarını buradan da bulur.
 */
export function homeFallback(base: string): string {
  const links = (lang: Lang) =>
    [DIRS.guide, DIRS.hoods, DIRS.routes]
      .map((d, i) => `<li><a href="${base}${d[lang]}">${esc([T[lang].guide, T[lang].hoodsTitle, T[lang].routesTitle][i])}</a></li>`)
      .join('');
  return `<main class="boot"><h1>Keddy: İstanbul’un sokak kedileri</h1><p>${esc(HOME_DESCRIPTION)}</p><ul>${links('tr')}</ul><ul lang="en">${links('en')}</ul></main>`;
}
