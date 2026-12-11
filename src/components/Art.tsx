// Dekoratif çizimler (yer tutucu kedi silüetleri, İstanbul silueti).

export function CatSilhouette({ size = 120, eyes = '#FFB98A', body = '#4A3B63' }: { size?: number; eyes?: string; body?: string }) {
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

/** Masaüstünde uygulama çerçevesinin arkasında duran gece İstanbul silueti. */
export function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path
        fill="#F8DCCB"
        d="M0 260 V200 H60 V185 H90 V200 H140 V170 C140 150 175 135 190 135 C205 135 240 150 240 170 V200 H260 V120 L264 100 L268 120 V200 H300 V175 H340 V200 H380 V150 C380 125 430 105 455 105 C480 105 530 125 530 150 V200 H545 V95 L549 70 L553 95 V200 H600 V180 H640 V200 H700 V60 L712 20 L724 60 V200 H760 V185 H800 V200 H860 V160 C860 140 890 128 905 128 C920 128 950 140 950 160 V200 H965 V110 L969 88 L973 110 V200 H1010 V178 H1060 V200 H1120 V140 C1120 118 1160 102 1180 102 C1200 102 1240 118 1240 140 V200 H1255 V118 L1259 96 L1263 118 V200 H1310 V185 H1360 V200 H1440 V260 Z"
      />
      <g fill="#FFB98A" opacity=".55">
        <rect x="705" y="80" width="4" height="6" />
        <rect x="715" y="80" width="4" height="6" />
        <rect x="310" y="182" width="5" height="5" />
        <rect x="1020" y="186" width="5" height="5" />
        <rect x="616" y="188" width="5" height="5" />
      </g>
    </svg>
  );
}

/** Yeni kart ekranındaki ışık hüzmeleri ve yıldızlar. */
export function Rays() {
  return (
    <svg className="rays" viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <g stroke="#FFB98A" strokeOpacity=".12" strokeWidth="22">
        <line x1="195" y1="420" x2="195" y2="-40" />
        <line x1="195" y1="420" x2="420" y2="-20" />
        <line x1="195" y1="420" x2="560" y2="200" />
        <line x1="195" y1="420" x2="560" y2="600" />
        <line x1="195" y1="420" x2="400" y2="900" />
        <line x1="195" y1="420" x2="-10" y2="900" />
        <line x1="195" y1="420" x2="-170" y2="600" />
        <line x1="195" y1="420" x2="-170" y2="200" />
        <line x1="195" y1="420" x2="-30" y2="-20" />
      </g>
      <path className="spark" d="M60 150 l4 12 12 4 -12 4 -4 12 -4 -12 -12 -4 12 -4z" fill="#FFB98A" />
      <path className="spark s2" d="M330 120 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z" fill="#FF96B0" />
      <path className="spark s3" d="M340 470 l4 12 12 4 -12 4 -4 12 -4 -12 -12 -4 12 -4z" fill="#FFB98A" />
      <path className="spark" d="M40 560 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z" fill="#FF96B0" />
    </svg>
  );
}

export function PawIcon({ size = 40, color = '#FFB98A' }: { size?: number; color?: string }) {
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
