import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LangContext, type Lang } from '../src/i18n';
import { LangMenu, LANGS } from '../src/components/LangMenu';

const render = (lang: Lang) =>
  renderToStaticMarkup(createElement(LangContext.Provider, { value: { lang, setLang: () => {} } }, createElement(LangMenu)));

describe('dil menüsü', () => {
  it('kapalıyken yalnız seçili dilin kodunu (TR / EN) gösterir ve adını söyler', () => {
    expect(render('tr')).toContain('aria-label="Dil: Türkçe"');
    expect(render('en')).toContain('aria-label="Language: English"');
    for (const { id } of LANGS) {
      const html = render(id);
      expect(html.replace(/<[^>]+>/g, '')).toBe(id.toUpperCase());
      expect(html).toContain('aria-expanded="false"');
    }
  });
  it('bayrak göstermez (ne çizim ne emoji)', () => {
    for (const { id } of LANGS) expect(render(id)).not.toMatch(/class="flag"|[\u{1F1E6}-\u{1F1FF}]/u);
  });
});
