import { useMemo } from 'react';
import { useApp } from '../AppContext';
import { EmptyState, ListEnd } from '../components/CatDetails';
import { PageHero } from '../components/SceneArt';
import { Header } from '../components/Header';
import { StickerTile } from '../components/CatSticker';
import { useT } from '../i18n';
import { useAfterPaint } from '../lib/afterPaint';
import { stickerCats } from '../lib/stickerCats';
import { FollowingList } from '../components/Follow';
import { withNews } from '../lib/follows';
import { InstallHint } from '../components/InstallHint';
import { OutboxPanel, usePending } from '../components/Outbox';

/** İlk karede çizilen çıkartma sayısı. */
const FIRST = 9;

/** Yakaladığın kediler, çıkartma olarak tek ızgarada. #/collection/following: takip edilen kediler. */
export function CollectionScreen({ route = [] }: { route?: string[] }) {
  const t = useT();
  const { cats, sightings, nicknames, follows, followsOn } = useApp();
  // Sekme hemen açılsın: ilk birkaç çıkartma hemen, kalanı ilk kareden sonra eklenir.
  const below = useAfterPaint();
  const following = route[1] === 'following' && followsOn;
  const followNews = withNews(follows).length;
  const pending = usePending();
  const mine = useMemo(() => stickerCats(cats, sightings, nicknames), [cats, sightings, nicknames]);

  return (
    <div className="page collection">
      <Header />
      <PageHero title={t('collection.title')} scene="koleksiyon" />
      {followsOn && (
        <div className="seg coll-tabs" role="tablist">
          <a role="tab" aria-selected={!following} className={`seg-btn ${following ? '' : 'on'}`} href="#/collection">
            {t('collection.tabCats')}
          </a>
          <a role="tab" aria-selected={following} className={`seg-btn ${following ? 'on' : ''}`} href="#/collection/following">
            {t('follow.tab')}{' '}
            {followNews > 0 ? (
              <span className="seg-dot" role="img" aria-label={t('follow.tabNews', { n: followNews })} />
            ) : (
              follows.length > 0 && <span className="seg-n">{follows.length}</span>
            )}
          </a>
        </div>
      )}

      {following ? (
        <FollowingList />
      ) : (
        <>
          {pending.length > 0 ? <OutboxPanel /> : <InstallHint once />}
          {mine.length === 0 ? (
            <EmptyState title={t('collection.emptyTitle')} text={t('collection.empty')}>
              <a className="btn btn-primary" href="#/catch">{t('map.catch')}</a>
            </EmptyState>
          ) : (
            <>
              <div className="stk-grid">
                {(below ? mine : mine.slice(0, FIRST)).map((c) => (
                  <StickerTile key={c.id} href={`#/cat/${c.id}`} path={c.photoPath} name={c.name} />
                ))}
              </div>
              <ListEnd />
            </>
          )}
        </>
      )}
    </div>
  );
}
