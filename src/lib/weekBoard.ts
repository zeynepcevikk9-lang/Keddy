// "Haftanın kedi kaşifi" sıralaması (0019_week_board.sql). Sunucudan yalnızca sıra, kullanıcı adı ve kedi sayısı gelir.
export type BoardRow = { place: number; username: string; cats: number; me: boolean };
export type WeekBoard = {
  joined: boolean;
  top: BoardRow[]; // ilk 10
  me: { place: number; cats: number } | null;
  champion: string | null; // geçen haftanın birincisi
};

/** Kapalı hâlde ilk 5 görünür; "İlk 10'u gör" ile açılır. */
export const BOARD_SHORT = 5;

/** Listede görünecek satırlar ve kendi satırım (görünenlerin arasında değilse ayrıca altta). */
export function boardRows(b: WeekBoard, open: boolean): { rows: BoardRow[]; mine: { place: number; cats: number } | null } {
  const rows = open ? b.top : b.top.slice(0, BOARD_SHORT);
  return { rows, mine: b.me && !rows.some((r) => r.me) ? b.me : null };
}
