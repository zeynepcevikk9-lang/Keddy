import { useContext, useEffect, useState } from 'react';
import type { SceneImage } from '../data/sceneArt';
import { LangContext } from '../i18n';
import { isCalm } from '../lib/motion';
import { PhotoCredit } from './PhotoCredit';
import './photostack.css';

const TURN_MS = 6000;

/**
 * Keşfet'in üstü: saate göre değişen gerçek İstanbul fotoğrafları. Üstteki yavaşça yakınlaşır, sonra bir kart gibi kayıp gider ve
 * altından yenisi gelir. Yalnızca transform ve opacity oynar. "Animasyonları azalt" açıksa tek fotoğraf sabit durur.
 */
export function PhotoStack({ photos }: { photos: SceneImage[] }) {
  const { lang } = useContext(LangContext);
  const L = lang === 'tr' ? 'tr' : 'en';
  const [turn, setTurn] = useState(0);
  const moving = photos.length > 1 && !isCalm();
  useEffect(() => {
    if (!moving) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setTurn((n) => n + 1);
    }, TURN_MS);
    return () => window.clearInterval(id);
  }, [moving]);
  const at = (n: number) => photos[n % photos.length];
  const now = at(turn);
  // Alttan üste: sıradaki (önden yüklensin), şimdiki, giden.
  const layers = moving ? [turn + 1, turn, turn - 1].filter((n) => n >= 0) : [turn];
  return (
    <>
      <div className="ps">
        {layers.map((n) => (
          <div key={n} className={`ps-card${n === turn ? (turn ? ' in' : '') : n < turn ? ' out' : ' next'}${n % 2 ? ' odd' : ''}`} aria-hidden={n === turn ? undefined : true}>
            <img src={import.meta.env.BASE_URL + at(n).src} alt={n === turn ? at(n).alt[L] : ''} style={{ objectPosition: at(n).focus }} />
          </div>
        ))}
        <div className="ps-shade" />
      </div>
      <div className="ps-foot">
        <span className="ps-place">
          {now.place[L]}
          {moving && (
            <span className="ps-dots" aria-hidden="true">
              {photos.map((p, i) => <i key={p.src} className={i === turn % photos.length ? 'on' : ''} />)}
            </span>
          )}
        </span>
        <PhotoCredit key={now.src} credit={now.credit} />
      </div>
    </>
  );
}
