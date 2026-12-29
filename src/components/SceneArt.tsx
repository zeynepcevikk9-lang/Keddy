import { useContext } from 'react';
import { GATE_PHOTO } from '../data/cityPhotos';
import { type SceneImage, type SceneName, sceneImage } from '../data/sceneArt';
import { useNow } from '../hooks';
import { LangContext } from '../i18n';
import { scenePart } from '../lib/dayPart';
import { PhotoCredit } from './PhotoCredit';
import './sceneart.css';

/** Bulunduğu kutuyu dolduran görsel; köşesinde künye düğmesi durur. */
function Fill({ img }: { img: SceneImage }) {
  const { lang } = useContext(LangContext);
  return (
    <div className="scene-art">
      <img src={import.meta.env.BASE_URL + img.src} alt={img.alt[lang === 'tr' ? 'tr' : 'en']} style={{ objectPosition: img.focus }} />
      <PhotoCredit credit={img.credit} className="on-photo" />
    </div>
  );
}

/** Ekranın saate göre değişen ebru görseli. */
export function SceneArt({ name }: { name: SceneName }) {
  return <Fill img={sceneImage(name, scenePart(useNow()))} />;
}

/** Giriş ekranının saate göre değişen gerçek İstanbul fotoğrafı. */
export function GateArt() {
  return <Fill img={GATE_PHOTO[scenePart(useNow())]} />;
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
