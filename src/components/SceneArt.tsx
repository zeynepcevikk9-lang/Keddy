import { useContext } from 'react';
import { type SceneName, sceneImage } from '../data/sceneArt';
import { useNow } from '../hooks';
import { LangContext } from '../i18n';
import { scenePart } from '../lib/dayPart';
import { PhotoCredit } from './PhotoCredit';
import './sceneart.css';

/** Ekranın saate göre değişen İstanbul görseli; bulunduğu kutuyu doldurur, köşesinde künye düğmesi durur. */
export function SceneArt({ name, focus }: { name: SceneName; focus?: string }) {
  const { lang } = useContext(LangContext);
  const img = sceneImage(name, scenePart(useNow()));
  return (
    <div className="scene-art">
      <img src={import.meta.env.BASE_URL + img.src} alt={img.alt[lang === 'tr' ? 'tr' : 'en']} style={{ objectPosition: focus ?? img.focus }} />
      <PhotoCredit credit={img.credit} className="on-photo" />
    </div>
  );
}

/** Sayfa başı: ekranın kendi görseli ve altında başlık. */
export function PageHero({ title, scene }: { title: string; scene: SceneName }) {
  return (
    <section className="page-hero">
      <div className="page-hero-pic"><SceneArt name={scene} /></div>
      <h1 className="display">{title}</h1>
    </section>
  );
}
