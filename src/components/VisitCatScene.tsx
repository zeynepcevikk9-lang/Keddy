// Uğrayan kedinin çizimi ve üç sahnesi. Hareketlerin hepsi visitcat.css'te; burada yalnızca süre, ses ve dokunuş var.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { feelKnock, feelVisitMeow } from '../lib/feel';
import type { VisitScene } from '../lib/visitCat';
import './visitcat.css';

/** Sahnenin tamamı (ms); visitcat.css'teki --life ile aynı kaynaktan gelir. */
const LIFE: Record<VisitScene, number> = { knock: 4200, yarn: 5000, stretch: 4200 };
/** Patinin cama değdiği anlar (ms): vk-knock karelerindeki vuruşlar. */
const KNOCKS = [1260, 1680, 2520];
const HAPPY_MS = 1300;

/** Bej patili, koyu kahve kedi. Koyu gövde alt menüyle aynı renkte: menünün arkasından uzanıyor gibi durur. */
function Kitty() {
  return (
    <g className="vk-cat">
      <g className="vk-tail">
        <path className="vk-rim" d="M112 160C150 154 156 128 146 112c-5-9 0-18 8-18" />
        <path className="vk-tail-in" d="M112 160C150 154 156 128 146 112c-5-9 0-18 8-18" />
        <path className="vk-tail-tip" d="M146 111c-5-9 0-17 8-17" />
      </g>
      <g className="vk-body">
        <path className="vk-fur" d="M36 172c-2-34 10-62 44-62s46 28 44 62z" />
        <path className="vk-cream" d="M62 112c0 24 6 38 18 38s18-14 18-38z" />
      </g>
      <g className="vk-head">
        <path className="vk-fur" d="M33 70c-3-13-4-31 0-45 1-5 5-6 9-3l19 13c12-3 26-3 38 0l19-13c4-3 8-2 9 3 4 14 3 32 0 45 3 27-17 46-47 46S30 97 33 70z" />
        <path className="vk-ear" d="M40 45c-1-6-1-10 0-14 9 5 13 8 16 11-7 0-12 1-16 3zM120 45c1-6 1-10 0-14-9 5-13 8-16 11 7 0 12 1 16 3z" />
        <path className="vk-cream" d="M80 42c4 0 5 9 6 20 1 9 6 13 14 17 6 4 8 10 6 16-4 10-14 16-26 16s-22-6-26-16c-2-6 0-12 6-16 8-4 13-8 14-17 1-11 2-20 6-20z" />
        <path className="vk-whisk" d="M41 84l-19-4M41 91l-18 4M119 84l19-4M119 91l18 4" />
        <g className="vk-eyes">
          <ellipse className="vk-cream" cx="56" cy="67" rx="11.5" ry="12.5" />
          <ellipse className="vk-cream" cx="104" cy="67" rx="11.5" ry="12.5" />
          <g className="vk-pupils">
            <ellipse className="vk-dark" cx="57.5" cy="67.5" rx="8.6" ry="10.4" />
            <ellipse className="vk-dark" cx="102.5" cy="67.5" rx="8.6" ry="10.4" />
            <path className="vk-cream" d="M57.4 62.6a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0M102.4 62.6a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0M53 73a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0M98 73a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0" />
          </g>
        </g>
        <path className="vk-shut" d="M46 69q10 -11 20 0M94 69q10 -11 20 0" />
        <path className="vk-nose" d="M74.5 82.5c0-2 2.5-3 5.5-3s5.5 1 5.5 3c0 2.5-3.5 5-5.5 5s-5.5-2.5-5.5-5z" />
        <path className="vk-mouth" d="M80 87.5v3.5M80 91c-1.5 4.5-8.5 5-10.5 .8M80 91c1.5 4.5 8.5 5 10.5 .8" />
        <g className="vk-yawn">
          <path className="vk-dark" d="M70 92c4-3 16-3 20 0 2 10-3 16-10 16s-12-6-10-16z" />
          <path className="vk-nose" d="M74 102c2-4 10-4 12 0-1 4-3 6-6 6s-5-2-6-6z" />
        </g>
      </g>
      <g className="vk-collar">
        <path d="M54 117q26 13 52 0" />
        <circle cx="80" cy="126" r="5" />
      </g>
    </g>
  );
}

/** Menünün üstüne dayanan pati. */
const Mitt = ({ side }: { side: 'l' | 'r' }) => (
  <g className={`vk-mitt vk-mitt-${side}`}>
    <path className="vk-paw" d={side === 'l' ? 'M36 162v-7c0-8 6-13 14-13s14 5 14 13v7z' : 'M96 162v-7c0-8 6-13 14-13s14 5 14 13v7z'} />
    <path className="vk-toes" d={side === 'l' ? 'M46 152v7M54 152v7' : 'M106 152v7M114 152v7'} />
  </g>
);

export function VisitCatScene({ scene, onDone }: { scene: VisitScene; onDone: () => void }) {
  const [happy, setHappy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  // Kedi alt menünün tam üst kenarından çıkar (yükseklik telefonun güvenli alanına göre değişir).
  useLayoutEffect(() => {
    const bar = document.querySelector<HTMLElement>('.k-tabbar-wrap');
    if (bar && box.current) box.current.style.bottom = `${bar.offsetHeight}px`;
  }, []);

  useEffect(() => {
    const timers = [window.setTimeout(() => done.current(), happy ? HAPPY_MS : LIFE[scene])];
    if (!happy && scene === 'knock') for (const at of KNOCKS) timers.push(window.setTimeout(feelKnock, at));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [scene, happy]);

  const pet = () => {
    if (happy) return;
    setHappy(true);
    feelVisitMeow();
  };

  return (
    <div ref={box} className={`visit-cat vk-${scene}${happy ? ' vk-happy' : ''}`} style={{ ['--life' as string]: `${LIFE[scene]}ms` }} aria-hidden="true">
      {scene === 'yarn' && (
        <div className="vk-play">
          <i className="vk-thread" />
          <svg className="vk-ball" width="46" height="46" viewBox="0 0 46 46">
            <circle className="vk-ball-in" cx="23" cy="23" r="20.5" />
            <path className="vk-strand" d="M6 16c10-6 24-6 34 2M3.5 25c11-8 27-8 39 1M7 35c9-7 22-8 32-2M14 5c-5 11-4 26 3 36M25 3c-6 12-6 28 1 39M35 7c-5 9-5 22 0 30" />
          </svg>
        </div>
      )}
      <svg className="vk-svg" viewBox="0 0 164 160" onPointerDown={pet}>
        <g className="vk-rise">
          <Kitty />
          <Mitt side="l" />
          <Mitt side="r" />
          {scene === 'knock' && (
            <g className="vk-glass">
              <path className="vk-taps" d="M9 96l-6-5M27 86v-8M45 96l6-5" />
              <g className="vk-knocker">
                <path className="vk-fur" d="M50 164c-14-6-28-22-31-44l17-3c3 14 12 24 26 30z" />
                <circle className="vk-paw" cx="27" cy="110" r="16" />
                <path className="vk-pad" d="M18.5 116c0-5 4-8 8.5-8s8.5 3 8.5 8c0 4-4 5-8.5 5s-8.5-1-8.5-5zM15.5 105a2.7 3.4 0 1 0 5.4 0 2.7 3.4 0 1 0-5.4 0M24.3 101.5a2.7 3.4 0 1 0 5.4 0 2.7 3.4 0 1 0-5.4 0M33.1 105a2.7 3.4 0 1 0 5.4 0 2.7 3.4 0 1 0-5.4 0" />
              </g>
            </g>
          )}
          {happy && <path className="vk-heart" d="M136 40c-10-7-13-11-13-16a6.5 6.5 0 0 1 13-2 6.5 6.5 0 0 1 13 2c0 5-3 9-13 16z" />}
        </g>
      </svg>
    </div>
  );
}
