// Dekoratif çizimler (yer tutucu kedi silüetleri, İstanbul silueti).

export function CatSilhouette({ size = 120, eyes = '#FFFFFF', body = '#7FA3CC' }: { size?: number; eyes?: string; body?: string }) {
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 100 120" aria-hidden="true">
      <path d="M74 100 C98 104 100 76 88 66" fill="none" stroke={body} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="50" cy="88" rx="28" ry="30" fill={body} />
      <polygon points="32,32 33,6 50,22" fill={body} />
      <polygon points="68,32 67,6 50,22" fill={body} />
      <circle cx="50" cy="42" r="22" fill={body} />
      <ellipse className="eye" cx="42" cy="42" rx="4.2" ry="3.6" fill={eyes} />
      <ellipse className="eye" cx="58" cy="42" rx="4.2" ry="3.6" fill={eyes} />
      <rect x="41.3" y="38.8" width="1.5" height="6.4" rx=".7" fill={body} />
      <rect x="57.3" y="38.8" width="1.5" height="6.4" rx=".7" fill={body} />
    </svg>
  );
}

/** Masaüstünde uygulama çerçevesinin arkasında duran İstanbul silueti. */
export function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path
        fill="#DCE5EB"
        d="M0 260 V200 H60 V185 H90 V200 H140 V170 C140 150 175 135 190 135 C205 135 240 150 240 170 V200 H260 V120 L264 100 L268 120 V200 H300 V175 H340 V200 H380 V150 C380 125 430 105 455 105 C480 105 530 125 530 150 V200 H545 V95 L549 70 L553 95 V200 H600 V180 H640 V200 H700 V60 L712 20 L724 60 V200 H760 V185 H800 V200 H860 V160 C860 140 890 128 905 128 C920 128 950 140 950 160 V200 H965 V110 L969 88 L973 110 V200 H1010 V178 H1060 V200 H1120 V140 C1120 118 1160 102 1180 102 C1200 102 1240 118 1240 140 V200 H1255 V118 L1259 96 L1263 118 V200 H1310 V185 H1360 V200 H1440 V260 Z"
      />
    </svg>
  );
}

/** Yeni kart ekranının üstündeki hafif İznik yıldız deseni. */
export function IznikBand() {
  return <div className="iznik-band" aria-hidden="true" />;
}

/** İnce çizgi İstanbul silueti: kubbeler, minareler, vapur, Galata Kulesi, martılar. */
export function SkylineLine() {
  return (
    <svg className="skyline-line" viewBox="0 0 360 64" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M0 62H360" />
      <path d="M20 62V24l2.5-10 2.5 10v38M21 34h3" />
      <path d="M40 62V48a8 8 0 0 1 16 0v14M52 62V42a20 20 0 0 1 40 0v20M72 22v-4M88 62V48a8 8 0 0 1 16 0v14" />
      <path d="M118 62V20l2.5-10 2.5 10v42M119 30h3" />
      <path d="M150 62c20-4 40-4 60 0M178 58v-6h16v6M186 52v-6" />
      <path d="M248 62V24h16v38M246 24l10-18 10 18M248 34h16M253 44v6M259 44v6" />
      <path d="M300 62V50a10 10 0 0 1 20 0v12M330 62V28l2-8 2 8v34" />
      <path d="M210 30q4-4 8 0q4-4 8 0M286 18q3-3 6 0q3-3 6 0" />
    </svg>
  );
}

export function PawIcon({ size = 40, color = '#2F5D9E' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ flex: 'none' }}>
      <ellipse cx="20" cy="27" rx="9" ry="7.5" fill={color} />
      <ellipse cx="9.5" cy="17" rx="3.6" ry="4.6" fill={color} />
      <ellipse cx="16" cy="10.5" rx="3.6" ry="4.8" fill={color} />
      <ellipse cx="24" cy="10.5" rx="3.6" ry="4.8" fill={color} />
      <ellipse cx="30.5" cy="17" rx="3.6" ry="4.6" fill={color} />
    </svg>
  );
}
