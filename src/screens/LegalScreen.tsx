import { useContext, useEffect, useRef } from 'react';
import { navigate } from '../AppContext';
import { CatDoodle } from '../components/CatDetails';
import { CONTACT, LEGAL_UPDATED, PRIVACY, TERMS } from '../data/legal';
import { LangMenu } from '../components/LangMenu';
import { LangContext, useT } from '../i18n';

/** Gizlilik politikası (#/privacy) ve kullanım koşulları (#/terms). Giriş yapmadan da açılır. */
export function LegalScreen({ doc }: { doc: 'privacy' | 'terms' }) {
  const t = useT();
  const { lang } = useContext(LangContext);
  const d = doc === 'privacy' ? PRIVACY : TERMS;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
    document.title = `${d.title[lang]} · Keddy`;
    return () => {
      document.title = 'Keddy';
    };
  }, [d, lang]);
  const back = () => (history.length > 1 ? history.back() : navigate('/'));
  const date = new Date(`${LEGAL_UPDATED}T12:00:00`).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="legal" ref={ref} role="dialog" aria-modal="true" aria-labelledby="legal-title">
      <div className="legal-top">
        <button className="btn btn-ghost btn-small" onClick={back}>‹ {t('legal.back')}</button>
        <a className="legal-switch" href={doc === 'privacy' ? '#/terms' : '#/privacy'}>
          {doc === 'privacy' ? t('legal.terms') : t('legal.privacy')}
        </a>
        <LangMenu />
      </div>
      <article className="legal-body">
        <span className="kicker">Keddy</span>
        <h1 id="legal-title">{d.title[lang]}</h1>
        <p className="muted small">{t('legal.updated', { date })}</p>
        <p className="legal-intro">{d.intro[lang]}</p>
        {d.sections.map((s) => (
          <section key={s.title.en}>
            <h2>{s.title[lang]}</h2>
            {s.body.map((p) => (
              <p key={p.en}>{p[lang]}</p>
            ))}
          </section>
        ))}
        <section>
          <h2>{t('legal.contact')}</h2>
          {CONTACT.email && (
            <p>
              <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            </p>
          )}
          <p>
            <a href={CONTACT.issues} target="_blank" rel="noopener noreferrer">{t('legal.contactIssues')}</a>
          </p>
        </section>
      </article>
    </div>
  );
}

/** Bilinmeyen adres (#/olmayan-sayfa). */
export function NotFound() {
  const t = useT();
  return (
    <div className="page notfound">
      <div className="notfound-card">
        <CatDoodle pose="peek" />
        <h1>{t('notfound.title')}</h1>
        <p className="muted">{t('notfound.body')}</p>
        <a className="btn btn-primary" href="#/map">{t('notfound.home')}</a>
      </div>
    </div>
  );
}
