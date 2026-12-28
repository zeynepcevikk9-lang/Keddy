import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../AppContext';
import { store } from '../data/store';
import { useToday } from '../hooks';
import { useT } from '../i18n';
import { daysLeft, hoodForDay } from '../lib/events';
import { BOARD_SHORT, boardRows, type WeekBoard as Board } from '../lib/weekBoard';
import './weekboard.css';

const Crown = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 18h16M4.5 15L3 7l5 3.5L12 5l4 5.5L21 7l-1.5 8z" />
  </svg>
);

// Sekmeye dönünce sıralama hemen görünsün; arkada yenilenir.
let last: { user: string; board: Board | null } | null = null;

/** Haftanın kedi kaşifi: katılanların bu hafta gördüğü farklı kedi sayısı. Sunucuda yoksa hiç görünmez. */
export function WeekBoard() {
  const t = useT();
  const { session, sightings } = useApp();
  const today = useToday();
  const [board, setBoard] = useState<Board | null>(() => (last?.user === session.userId ? last.board : null));
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(
    () =>
      store.weekBoard().then(
        (b) => {
          last = { user: session.userId, board: b };
          setBoard(b);
        },
        () => setBoard(null),
      ),
    [session.userId],
  );
  useEffect(() => {
    void load();
  }, [load, sightings.length, session.userId, today]);

  if (!board) return null;
  const { rows, mine } = boardRows(board, open);
  const left = daysLeft(hoodForDay(today), today);
  const join = async (on: boolean) => {
    setBusy(true);
    setErr('');
    try {
      await store.setBoardMember(on);
      await load();
    } catch (e) {
      const msg = (e as Error).message;
      setErr(msg === 'bad_username' ? t('board.badName') : t('common.error', { msg }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="tasks-card wb">
      <div className="passport-head">
        <h2>{t('board.title')}</h2>
        <span className="muted small">{left === 1 ? t('event.lastDay') : t('event.daysLeft', { n: left })}</span>
      </div>
      {board.champion && (
        <p className="wb-last">
          <Crown /> <span>{t('board.last')} <b>@{board.champion}</b></span>
        </p>
      )}
      {!board.joined && <p className="muted small">{t('board.intro')}</p>}
      {rows.length > 0 ? (
        <ol>
          {rows.map((r) => (
            <li key={r.place} className={`${r.place === 1 ? 'top' : ''}${r.me ? ' me' : ''}`}>
              <span className="wb-n">{r.place}</span>
              <span className="grow">{r.me ? t('board.you') : `@${r.username}`}</span>
              <b>{t('board.cats', { n: r.cats })}</b>
            </li>
          ))}
          {mine && (
            <li className="me">
              <span className="wb-n">{mine.place}</span>
              <span className="grow">{t('board.you')}</span>
              <b>{t('board.cats', { n: mine.cats })}</b>
            </li>
          )}
        </ol>
      ) : (
        <p className="muted small">{t('board.empty')}</p>
      )}
      {board.joined && !board.me && <p className="muted small">{t('board.none')}</p>}
      {!board.joined &&
        (session.username ? (
          <button className="btn btn-primary" onClick={() => join(true)} disabled={busy}>{t('board.join')}</button>
        ) : (
          <a className="btn btn-primary" href="#/profile">{t('board.account')}</a>
        ))}
      {(board.top.length > BOARD_SHORT || board.joined) && (
        <div className="wb-foot">
          {board.top.length > BOARD_SHORT && (
            <button className="linkbtn small" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'board.less' : 'board.all')}</button>
          )}
          {board.joined && <button className="linkbtn small" onClick={() => join(false)} disabled={busy}>{t('board.leave')}</button>}
        </div>
      )}
      {err && <p className="error small" role="alert">{err}</p>}
    </section>
  );
}
