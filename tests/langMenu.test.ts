import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LangContext, type Lang } from '../src/i18n';
import { Flag, LangMenu, LANGS } from '../src/components/LangMenu';

const render = (lang: Lang) =>
  renderToStaticMarkup(createElement(LangContext.Provider, { value: { lang, setLang: () => {} } }, createElement(LangMenu)));

describe('dil menüsü', () => {
  it('kapalıyken yalnız seçili dilin bayrağını gösterir ve adını söyler', () => {
    expect(render('tr')).toContain('aria-label="Dil: Türkçe"');
    expect(render('en')).toContain('aria-label="Language: English"');
    for (const { id } of LANGS) {
      const html = render(id);
      expect(html).toContain(renderToStaticMarkup(createElement(Flag, { lang: id })));
      expect(html).toContain('aria-expanded="false"');
      expect(html.match(/class="flag"/g)).toHaveLength(1);
    }
  });
  it('bayraklar emoji değil, çizimdir', () => {
    for (const { id } of LANGS) expect(render(id)).not.toMatch(/[\u{1F1E6}-\u{1F1FF}]/u);
  });
});
