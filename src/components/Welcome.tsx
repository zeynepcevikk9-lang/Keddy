import { useContext, useState } from 'react';
import { LangContext, useT } from '../i18n';
import { SkylineLine } from './Art';
import { LogoMark } from './Logo';

const KEY = 'catstanbul.welcomed';

/** İlk açılışta bir kez görünen kısa karşılama: dil seçimi ve üç sokak kuralı. */
export function Welcome() {
  const t = useT();
  const { lang, setLang } = useContext(LangContext);
  const [open, setOpen] = useState(() => !localStorage.getItem(KEY));
  if (!open) return null;
  const close = () => {
    localStorage.setItem(KEY, '1');
    // seçilen dil kalıcı olsun (ilk açılışta tarayıcı dilinden tahmin edilmişti)
    setLang(lang);
    setOpen(false);
  };
  return (
    <div className="welcome-backdrop">
      <section className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
        <div className="welcome-art" aria-hidden="true">
          <SkylineLine />
          <LogoMark size={76} className="welcome-mark" />
        </div>
        <div className="welcome-hello">
          <span className="welcome-brand">Keddy</span> Merhaba · Hello
        </div>
        <div className="welcome-langs" role="group" aria-label={t('profile.language')}>
          <button className={`chip ${lang === 'tr' ? 'chip-amber' : ''}`} aria-pressed={lang === 'tr'} onClick={() => setLang('tr')}>
            Türkçe
          </button>
          <button className={`chip ${lang === 'en' ? 'chip-amber' : ''}`} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
            English
          </button>
        </div>
        <h1 id="welcome-title">{t('welcome.title')}</h1>
        <p className="muted">{t('welcome.body')}</p>
        <ul className="welcome-rules">
          <li>{t('welcome.rule1')}</li>
          <li>{t('welcome.rule2')}</li>
          <li>{t('welcome.rule3')}</li>
        </ul>
        <button className="btn btn-primary" onClick={close} autoFocus>
          {t('welcome.start')}
        </button>
      </section>
    </div>
  );
}
