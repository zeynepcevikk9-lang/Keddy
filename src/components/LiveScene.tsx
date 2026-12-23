import type { DayPart } from '../lib/dayPart';
import './livescene.css';

const FILE: Record<DayPart, string> = { morning: 'sabah', day: 'gun', evening: 'aksam', night: 'gece' };

function Gull({ i }: { i: number }) {
  return (
    <span className={`ls-gull g${i}`}>
      <svg viewBox="0 0 40 16">
        <path d="M0 7C6 1 13 1 20 8 27 1 34 1 40 7 33 5 26 6 20 11 14 6 7 5 0 7Z" />
      </svg>
    </span>
  );
}

const windows = (y: number, n: number, x0: number, dx: number, w: number, h: number) =>
  Array.from({ length: n }, (_, i) => <rect key={i} className="ls-win" x={x0 + i * dx} y={y} width={w} height={h} rx=".6" />);

const FERRY = (
  <>
    <path d="M96 9h13l-1.5 15H95z" fill="#D2A044" />
    <path d="M96 9h13l-.4 4H95.7z" fill="#26304A" />
    <path d="M62 14h20l3 10H60z" className="ls-deck" />
    {windows(16.5, 4, 64, 5, 3.4, 4)}
    <path d="M34 24h112l5 11H27z" className="ls-deck" />
    {windows(26.5, 17, 36, 6.3, 4.2, 5)}
    <path d="M14 35h152l5 11H8z" className="ls-deck2" />
    {windows(37.5, 22, 20, 6.5, 4.3, 5)}
    <path d="M2 45h178c-3 8-8 13-14 15H16C9 58 4 52 2 45z" fill="#26304A" />
    <path d="M2 45h178l-.8 2H2.6z" fill="#BF5A48" />
    <path d="M50 24V6M150 35V16" stroke="#DDD4C7" strokeWidth="1" />
    <path d="M150 16h8v5h-8z" fill="#BF5A48" />
  </>
);

function Ferry() {
  return (
    <span className="ls-ferry">
      <svg viewBox="0 0 184 100">
        <g className="ls-refl" transform="matrix(1 0 0 -.55 0 93)">{FERRY}</g>
        {FERRY}
        <path className="ls-foam" d="M-2 59c30 3 150 3 176 0 6-1 10 0 12 1-30 5-160 5-188-1z" />
      </svg>
    </span>
  );
}

/**
 * Karaköy ve Galata, günün o anki ışığında: gökyüzü, şehir ve deniz ayrı katmanlar (gerçek fotoğraftan,
 * bkz. CREDITS.md). Bulutlar ve martılar şehrin arkasından, vapur önünden geçer. Yalnızca süs.
 */
export function LiveScene({ part }: { part: DayPart }) {
  const src = (n: string) => `${import.meta.env.BASE_URL}photos/sahne/${n}.webp`;
  const night = part === 'night';
  return (
    <div className={`ls ls-${part}`} aria-hidden="true">
      {night && <div className="ls-stars" />}
      {part !== 'day' && <div className="ls-light" />}
      <div className="ls-cloud" style={{ backgroundImage: `url(${src('bulut')})` }} />
      {!night && [1, 2, 3].map((i) => <Gull key={i} i={i} />)}
      <div className="ls-pan">
        <img src={src(`sehir-${FILE[part]}`)} alt="" />
        {night && (
          <>
            <img src={src('kule')} alt="" />
            <img src={src('isik-a')} alt="" />
            <img className="ls-twinkle" src={src('isik-b')} alt="" />
          </>
        )}
        <img src={src(`su-${FILE[part]}`)} alt="" />
        {night ? <img className="ls-lamps" src={src('yansima')} alt="" /> : <img className="ls-glint" src={src('pirilti')} alt="" />}
      </div>
      <Ferry />
      {!night && <Gull i={4} />}
      <div className="ls-shade" />
    </div>
  );
}
