import type { CommentEvent } from '../lib/commentNews';
import { clearDeviceData } from './deviceData';
// Sunucu ayarlanmadığında kullanılan yerel deneme deposu.
// Veriler yalnızca bu cihazda (localStorage + IndexedDB) saklanır; ortak kedi kimliği bu modda yoktur.
import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';
import { LIMITS, overLimit } from '../lib/comments';
import { distanceMeters, snapToCell } from '../lib/geo';
import { type Coat, cooldownLeft, mergeDirection, mergeSightings } from '../lib/matching';
import { isMoment, type MomentId } from '../lib/moments';
import { safeArea, textProblem } from '../lib/textFilter';
import { districtFor } from './istanbulDistricts';
import { isEmailLogin, isValidEmail, normalizeUsername, usernameBlocked, usernameProblem } from '../lib/username';
import { UserError } from './errors';
import { ackLocal, FOLLOW_LIMIT, type FollowedCat, toggleLocal } from '../lib/follows';
import { type CatNames, cleanName, istanbulDays, type NameEvent, type NameStats, nameProblem, renameBlock, type RenameStatus } from '../lib/catNames';
import type { Cat, Comment, DeleteCatResult, ReportKind, ReportResult, Session, Sighting, StatusTag, Store } from './types';

// Yerel modda birleşmiş/gizlenmiş kediler silinmez, işaretlenir (eski bağlantılar çalışsın).
type LocalCat = Cat & { mergedInto?: string | null; hidden?: boolean };

const K = {
  user: 'catstanbul.local.user',
  cats: 'catstanbul.local.cats',
  sightings: 'catstanbul.local.sightings',
  nicknames: 'catstanbul.local.nicknames',
  comments: 'catstanbul.local.comments',
  commentLikes: 'catstanbul.local.commentLikes',
  password: 'catstanbul.local.password',
  galleryHidden: 'catstanbul.local.galleryHidden',
  follows: 'keddy.local.follows',
  names: 'keddy.local.catNames',
};

/** Yerel isim geçmişi (sunucudaki cat_names gibi; en eski başta). */
type LocalName = { name: string; byId: string | null; by: string | null; at: string; prevName: string | null; prevById: string | null };

type LocalComment = Omit<Comment, 'likeCount' | 'likedByMe'>;
type LocalLike = { commentId: string; at: number };
const MIN = 60_000;

// Deneme modunda şifre yalnızca bu cihazda, özetlenmiş olarak saklanır (gerçek güvenlik sunucu modundadır).
async function hashPassword(userId: string, password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${userId}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}
/** Sunucudaki sightings_district tetikleyicisinin aynısı: ilçe, hücreye yuvarlanmış konumun en yakın çapasından. */
function momentAndDistrict(p: { lat: number; lng: number }, moment: MomentId | null | undefined) {
  return { moment: isMoment(moment) ? moment : null, district: districtFor(p).id };
}
function uid() {
  return crypto.randomUUID();
}

export class LocalStore implements Store {
  readonly mode = 'local' as const;
  private session!: Session;
  private listeners = new Set<(s: Session) => void>();
  private urlCache = new Map<string, string>();

  async init(): Promise<Session> {
    let s = read<Session | null>(K.user, null);
    if (!s) {
      s = { userId: uid(), isGuest: true, email: null, username: null, nickname: null, googleLinked: false };
      write(K.user, s);
    }
    s = { ...s, username: s.username ?? null, googleLinked: false }; // eski kayıtlarda alan yok
    this.session = s;
    return s;
  }
  onSessionChange(cb: (s: Session) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
  private emit() {
    write(K.user, this.session);
    this.listeners.forEach((l) => l(this.session));
  }
  readonly authRedirect = 'none' as const;
  async continueAsGuest() {}
  // Deneme modunda tek bir cihaz hesabı vardır: kullanıcı adı bu cihaza ayrılır.
  async usernameAvailable(raw: string) {
    const name = normalizeUsername(raw);
    return !usernameProblem(name) && !usernameBlocked(name);
  }
  async register(raw: string, email: string, password: string): Promise<'ok'> {
    const name = normalizeUsername(raw);
    if (usernameProblem(name)) throw new UserError('invalid');
    if (usernameBlocked(name)) throw new UserError('blocked');
    if (!isValidEmail(email)) throw new UserError('badEmail');
    if (!this.session.isGuest) throw new UserError('notGuest');
    write(K.password, await hashPassword(this.session.userId, password));
    this.session = { ...this.session, isGuest: false, username: name, email: email.trim().toLowerCase() };
    this.emit();
    return 'ok';
  }
  async signIn(raw: string, password: string) {
    const login = raw.trim().toLowerCase();
    const name = normalizeUsername(raw);
    const saved = read<string | null>(K.password, null);
    const who = isEmailLogin(raw) ? login === this.session.email : name === this.session.username;
    const ok = saved && who && saved === (await hashPassword(this.session.userId, password));
    if (!ok) throw new UserError('wrongLogin');
  }
  async requestPasswordReset(): Promise<void> {
    throw new Error('Yerel modda e-posta gönderilmez / No email in local mode');
  }
  async updatePassword(password: string) {
    write(K.password, await hashPassword(this.session.userId, password));
  }
  async setEmail(email: string): Promise<'ok'> {
    if (!isValidEmail(email)) throw new UserError('badEmail');
    this.session = { ...this.session, email: email.trim().toLowerCase() };
    this.emit();
    return 'ok';
  }
  async signInWithGoogle(): Promise<void> {
    throw new Error('Yerel modda giriş yok / No sign-in in local mode');
  }
  async signOut() {}
  async googleEnabled() {
    return false;
  }
  async deleteAccount() {
    await clearDeviceData();
    window.location.replace(window.location.pathname);
  }
  async setNickname(nickname: string) {
    this.session = { ...this.session, nickname };
    this.emit();
  }

  private allCats(): LocalCat[] {
    return read<LocalCat[]>(K.cats, []);
  }
  async listCats(): Promise<Cat[]> {
    return this.allCats()
      .filter((c) => !c.mergedInto && !c.hidden)
      .map(({ mergedInto: _m, hidden: _h, ...c }) => c);
  }
  async getCat(id: string) {
    return (await this.listCats()).find((c) => c.id === id) ?? null;
  }
  async nearbyCats(p: { lat: number; lng: number }, radiusM: number) {
    return (await this.listCats()).filter((c) => distanceMeters(p, c) <= radiusM);
  }
  async resolveCatId(id: string): Promise<string | null> {
    const all = this.allCats();
    let c = all.find((x) => x.id === id);
    for (let i = 0; c?.mergedInto && i < 20; i++) c = all.find((x) => x.id === c!.mergedInto);
    return c && !c.hidden && !c.mergedInto ? c.id : null;
  }
  async matchingEnabled() {
    return true;
  }
  async setCatCoat(catId: string, coat: Coat) {
    write(K.cats, this.allCats().map((c) => (c.id === catId ? { ...c, coat } : c)));
  }
  /** Yerel modda tek kullanıcı vardır ve bütün kedileri o açmıştır: bildirim hemen uygulanır (sunucudaki "kendi kaydını düzeltme" kuralı). */
  async reportCat(catId: string, kind: ReportKind, duplicateOf?: string): Promise<ReportResult> {
    const all = this.allCats();
    const a = all.find((c) => c.id === catId);
    if (!a || a.mergedInto || a.hidden) throw new Error('keddy:cat_gone');
    if (kind !== 'duplicate') {
      write(K.cats, all.map((c) => (c.id === catId ? { ...c, hidden: true } : c)));
      return 'hidden';
    }
    const b = all.find((c) => c.id === duplicateOf);
    if (!b || b.id === a.id || b.mergedInto || b.hidden) throw new Error('keddy:cat_gone');
    const { duplicate, survivor } = mergeDirection(a, b);
    write(
      K.cats,
      all.map((c) =>
        c.id === duplicate.id
          ? { ...c, mergedInto: survivor.id }
          : c.mergedInto === duplicate.id
            ? { ...c, mergedInto: survivor.id }
            : c.id === survivor.id
              ? { ...c, coat: c.coat ?? duplicate.coat ?? null, photoPath: c.photoPath ?? duplicate.photoPath }
              : c,
      ),
    );
    write(K.sightings, mergeSightings(read<Sighting[]>(K.sightings, []), duplicate.id, survivor.id));
    // Yorumlar ve yanıtları da yeni karta taşınır (sunucudaki merge_cats gibi).
    write(K.comments, this.comments().map((c) => (c.catId === duplicate.id ? { ...c, catId: survivor.id } : c)));
    const nicks = await this.myNicknames();
    if (nicks[duplicate.id] && !nicks[survivor.id]) nicks[survivor.id] = nicks[duplicate.id];
    delete nicks[duplicate.id];
    write(K.nicknames, nicks);
    return 'merged';
  }
  async catDeleteEnabled() {
    return true;
  }
  /** Yerel modda başka kullanıcı yoktur: kedi (ve ona katılmış çift kayıtlar) her zaman tamamen silinir. */
  async deleteCat(catId: string): Promise<DeleteCatResult> {
    const all = this.allCats();
    const cat = all.find((c) => c.id === catId);
    if (!cat || cat.mergedInto || cat.hidden) throw new Error('keddy:cat_gone');
    if (cat.firstDiscovererId !== this.session.userId) throw new Error('keddy:not_your_cat');
    const gone = new Set(all.filter((c) => c.id === catId || c.mergedInto === catId).map((c) => c.id));
    const shots = read<Sighting[]>(K.sightings, []);
    const comments = this.comments();
    const goneShots = shots.filter((s) => gone.has(s.catId));
    const goneComments = comments.filter((c) => gone.has(c.catId));
    const paths = [...all.filter((c) => gone.has(c.id)), ...goneShots, ...goneComments].map((x) => x.photoPath);
    write(K.cats, all.filter((c) => !gone.has(c.id)));
    write(K.sightings, shots.filter((s) => !gone.has(s.catId)));
    write(K.comments, comments.filter((c) => !gone.has(c.catId)));
    const goneIds = new Set([...goneShots, ...goneComments].map((x) => x.id));
    write(K.commentLikes, this.likes().filter((l) => !goneIds.has(l.commentId)));
    write(K.galleryHidden, read<string[]>(K.galleryHidden, []).filter((id) => !goneIds.has(id)));
    write(K.follows, read<FollowedCat[]>(K.follows, []).filter((f) => !gone.has(f.catId)));
    const without = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([id]) => !gone.has(id)));
    write(K.nicknames, without(await this.myNicknames()));
    write(K.names, without(this.names()));
    for (const p of new Set(paths)) if (p) await idbDel(p).catch(() => {});
    return 'deleted';
  }
  async canUpload() {
    return true;
  }
  private async savePhoto(photo: Blob): Promise<string> {
    const path = `local/${uid()}.jpg`;
    await idbSet(path, photo);
    return path;
  }
  async createCat(input: { key?: string; name: string; area: string; lat: number; lng: number; photo: Blob; coat?: Coat | null; moment?: MomentId | null; galleryHidden?: boolean }) {
    const problem = nameProblem(input.name, 40);
    if (problem && problem !== 'short') throw new Error('keddy:bad_name');
    const p = snapToCell(input);
    const photoPath = await this.savePhoto(input.photo);
    const now = new Date().toISOString();
    const cat: Cat = {
      id: uid(),
      name: cleanName(input.name),
      area: safeArea(input.area.trim()),
      lat: p.lat,
      lng: p.lng,
      photoPath,
      firstDiscovererId: this.session.userId,
      firstDiscovererNickname: this.session.username ? `@${this.session.username}` : this.session.nickname,
      sighterCount: 1,
      createdAt: now,
      coat: input.coat ?? null,
    };
    write(K.cats, [...this.allCats(), cat]);
    const sighting: Sighting = {
      id: uid(),
      catId: cat.id,
      userId: this.session.userId,
      lat: p.lat,
      lng: p.lng,
      photoPath,
      createdAt: now,
      ...momentAndDistrict(p, input.moment),
    };
    write(K.sightings, [...read<Sighting[]>(K.sightings, []), sighting]);
    if (input.galleryHidden) await this.setPhotoHidden(sighting.id, true);
    return { cat, sighting };
  }
  async addSighting(input: { key?: string; catId: string; lat: number; lng: number; photo: Blob; moment?: MomentId | null; galleryHidden?: boolean }) {
    // Sunucudaki kuralların aynısı: birleşmiş kediye yönlendir, 30 dakikada bir say.
    const catId = await this.resolveCatId(input.catId);
    if (!catId) throw new Error('keddy:cat_gone');
    if (cooldownLeft(read<Sighting[]>(K.sightings, []), catId) > 0) throw new Error('keddy:cooldown');
    input = { ...input, catId };
    const p = snapToCell(input);
    const photoPath = await this.savePhoto(input.photo);
    const s: Sighting = {
      id: uid(),
      catId: input.catId,
      userId: this.session.userId,
      lat: p.lat,
      lng: p.lng,
      photoPath,
      createdAt: new Date().toISOString(),
      ...momentAndDistrict(p, input.moment),
    };
    write(K.sightings, [...read<Sighting[]>(K.sightings, []), s]);
    if (input.galleryHidden) await this.setPhotoHidden(s.id, true);
    return s;
  }
  async mySightings(): Promise<Sighting[]> {
    // Eski kayıtlarda an/ilçe alanı yok: an boş, ilçe aynı çapalardan hesaplanır.
    return read<Sighting[]>(K.sightings, []).map((s) => ({
      ...s,
      moment: isMoment(s.moment) ? s.moment : null,
      district: s.district ?? districtFor(s).id,
    }));
  }
  async postcardsEnabled() {
    return true;
  }
  private names(): Record<string, LocalName[]> {
    return read<Record<string, LocalName[]>>(K.names, {});
  }
  private nameRows(cat: Cat): LocalName[] {
    return this.names()[cat.id] ?? [{ name: cat.name, byId: cat.firstDiscovererId, by: cat.firstDiscovererNickname, at: cat.createdAt, prevName: null, prevById: null }];
  }
  private renameStatus(cat: Cat): RenameStatus {
    const me = this.session.userId;
    const rows = this.nameRows(cat);
    const mine = read<Sighting[]>(K.sightings, []).filter((s) => s.catId === cat.id && s.userId === me);
    const all = Object.values(this.names()).flat();
    const day = Date.now() - 86_400_000;
    const last = rows[rows.length - 1];
    return {
      days: istanbulDays(mine.map((s) => s.createdAt)),
      lastSeenAt: mine.map((s) => s.createdAt).sort().pop() ?? null,
      namer: last.byId === me,
      namedAt: last.at,
      myLastRenameAt: rows.filter((r) => r.byId === me && r.prevName !== null).map((r) => r.at).sort().pop() ?? null,
      renamesToday: all.filter((r) => r.byId === me && r.prevName !== null && Date.parse(r.at) > day).length,
    };
  }
  async catNames(catId: string): Promise<CatNames | null> {
    const cat = await this.getCat(catId);
    if (!cat) return null;
    const me = this.session.userId;
    const history = this.nameRows(cat)
      .map((r) => ({ name: r.name, by: r.by, byMe: r.byId === me, at: r.at, renamed: r.prevName !== null }))
      .reverse()
      .slice(0, 20);
    return { history, status: this.renameStatus(cat) };
  }
  async renameCat(catId: string, raw: string): Promise<string> {
    const cat = await this.getCat(catId);
    if (!cat) throw new Error('keddy:cat_gone');
    const name = cleanName(raw);
    if (nameProblem(name)) throw new Error('keddy:bad_name');
    if (name.toLocaleLowerCase('tr') === cat.name.toLocaleLowerCase('tr')) throw new Error('keddy:same_name');
    const block = renameBlock(this.renameStatus(cat), this.session.isGuest);
    if (block) throw new Error(`keddy:${block.code}`);
    const rows = this.nameRows(cat);
    const prev = rows[rows.length - 1];
    const by = this.session.username ? `@${this.session.username}` : this.session.nickname;
    const names = this.names();
    names[cat.id] = [...rows, { name, byId: this.session.userId, by, at: new Date().toISOString(), prevName: prev.name, prevById: prev.byId }];
    write(K.names, names);
    write(K.cats, this.allCats().map((c) => (c.id === catId ? { ...c, name } : c)));
    return name;
  }
  async myNameEvents(since: string): Promise<NameEvent[]> {
    const me = this.session.userId;
    return Object.entries(this.names())
      .flatMap(([catId, rows]) => rows.map((r) => ({ catId, r })))
      .filter(({ r }) => r.prevById === me && r.byId !== me && r.at > since)
      .map(({ catId, r }) => ({ catId, oldName: r.prevName ?? '', newName: r.name, by: r.by, at: r.at }))
      .sort((a, b) => b.at.localeCompare(a.at));
  }
  async myCommentEvents(): Promise<CommentEvent[]> {
    return []; // yerel denemede başka kullanıcı yok
  }
  async myNameStats(): Promise<NameStats> {
    const me = this.session.userId;
    const cats = await this.listCats();
    const rows = Object.values(this.names()).flat();
    return {
      held: cats.filter((c) => {
        const r = this.nameRows(c);
        return r[r.length - 1].byId === me;
      }).length,
      taken: rows.filter((r) => r.byId === me && r.prevName !== null).length,
      lost: rows.filter((r) => r.prevById === me && r.byId !== me).length,
    };
  }
  async myNicknames() {
    return read<Record<string, string>>(K.nicknames, {});
  }
  async setCatNickname(catId: string, nickname: string) {
    write(K.nicknames, { ...(await this.myNicknames()), [catId]: nickname.trim() });
  }
  // Deneme modunda yorumlar yalnızca bu cihazda durur (kimse görmez); yine de yalnızca gördüğün kediye yazılır.
  canComment() {
    return true;
  }
  private comments() {
    return read<LocalComment[]>(K.comments, []);
  }
  private likes() {
    return read<LocalLike[]>(K.commentLikes, []);
  }
  async listComments(catId: string): Promise<Comment[]> {
    const liked = new Set(this.likes().map((l) => l.commentId));
    return this.comments()
      .filter((c) => c.catId === catId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((c) => ({ ...c, likedByMe: liked.has(c.id), likeCount: liked.has(c.id) ? 1 : 0 }));
  }
  async addComment(catId: string, body: string, tags: StatusTag[], photo?: Blob | null, parentId?: string | null): Promise<void> {
    const all = this.comments();
    const text = body.trim().slice(0, LIMITS.bodyMax);
    if (!text && tags.length === 0 && !photo) throw new Error('empty');
    const problem = textProblem(text);
    if (problem) throw new Error(`keddy:${problem}`);
    // 0011 gibi: kediyi görmemiş kişi de yazar; yalnızca gizlenmiş/katılmış ya da olmayan kediye yazılmaz.
    const target = this.allCats().find((c) => c.id === catId);
    if (!target || target.hidden || target.mergedInto) throw new Error('not_found');
    const mine = all.filter((c) => c.userId === this.session.userId).map((c) => new Date(c.createdAt).getTime());
    if (overLimit(mine, Date.now(), [[10 * MIN, LIMITS.commentsPer10Min], [24 * 60 * MIN, LIMITS.commentsPerDay]])) throw new Error('rate_limited');
    if (parentId) {
      const parent = all.find((c) => c.id === parentId);
      if (!parent || parent.catId !== catId) throw new Error('parent_not_found');
      if (parent.parentId) throw new Error('reply_depth');
    }
    let photoPath: string | null = null;
    if (photo) {
      photoPath = `local/cphoto/${uid()}.${photo.type === 'image/webp' ? 'webp' : 'jpg'}`;
      await idbSet(photoPath, photo);
    }
    const c: LocalComment = {
      id: uid(),
      catId,
      userId: this.session.userId,
      authorNickname: this.session.username ? `@${this.session.username}` : this.session.nickname,
      body: text,
      tags,
      createdAt: new Date().toISOString(),
      photoPath,
      parentId: parentId ?? null,
    };
    write(K.comments, [...all, c]);
  }
  async deleteComment(comment: Comment): Promise<void> {
    if (comment.userId !== this.session.userId) return;
    const all = this.comments();
    const gone = new Set(all.filter((c) => c.id === comment.id || c.parentId === comment.id).map((c) => c.id));
    write(K.comments, all.filter((c) => !gone.has(c.id)));
    write(K.commentLikes, this.likes().filter((l) => !gone.has(l.commentId)));
  }
  async setCommentLike(commentId: string, liked: boolean): Promise<void> {
    const likes = this.likes();
    const has = likes.some((l) => l.commentId === commentId);
    if (liked === has) return; // tek beğeni
    if (!liked) return write(K.commentLikes, likes.filter((l) => l.commentId !== commentId));
    if (!this.comments().some((c) => c.id === commentId)) throw new Error('not_found');
    if (overLimit(likes.map((l) => l.at), Date.now(), [[10 * MIN, LIMITS.likesPer10Min]])) throw new Error('rate_limited');
    write(K.commentLikes, [...likes, { commentId, at: Date.now() }]);
  }
  // Yerel modda başkasının yorumu yoktur; bildirilecek bir şey olmaz.
  async reportComment(): Promise<'recorded' | 'hidden'> {
    throw new Error('keddy:not_yours');
  }
  async commentReportsEnabled() {
    return false;
  }
  async commentSocialEnabled() {
    return true;
  }
  async commentsOpen() {
    return true;
  }
  async commentPhotosEnabled() {
    return true;
  }
  async commentPhotoUrl(path: string) {
    return this.photoUrl(path);
  }
  async photoUrl(path: string) {
    const hit = this.urlCache.get(path);
    if (hit) return hit;
    const blob = await idbGet<Blob>(path);
    if (!blob) return '';
    const url = URL.createObjectURL(blob);
    this.urlCache.set(path, url);
    return url;
  }
  async catGallery(catId: string) {
    // Yerel modda yalnızca bu cihazın fotoğrafları var; seçim sunucudakiyle aynı kuralla yapılır.
    const { buildGallery } = await import('../lib/gallery');
    const id = (await this.resolveCatId(catId)) ?? catId;
    const cat = this.allCats().find((c) => c.id === id);
    if (!cat || cat.hidden) return [];
    const hidden = new Set(read<string[]>(K.galleryHidden, []));
    const shots = read<Sighting[]>(K.sightings, [])
      .filter((s) => s.catId === id)
      .map((s) => ({ id: s.id, userId: s.userId, photoPath: s.photoPath, createdAt: s.createdAt, hidden: hidden.has(s.id) }));
    return buildGallery(cat.photoPath, shots, this.session.userId);
  }
  async setPhotoHidden(sightingId: string, hidden: boolean) {
    if (!read<Sighting[]>(K.sightings, []).some((s) => s.id === sightingId && s.userId === this.session.userId)) throw new Error('keddy:not_yours');
    const set = new Set(read<string[]>(K.galleryHidden, []));
    if (hidden) set.add(sightingId);
    else set.delete(sightingId);
    write(K.galleryHidden, [...set]);
  }
  async reportPhoto(_sightingId: string): Promise<'recorded' | 'hidden'> {
    // Yerel modda başkasının fotoğrafı yok.
    throw new Error('keddy:not_yours');
  }
  async catHours(): Promise<Record<string, number[]>> {
    // Yerel modda ortak veri yok; ekranlar kullanıcının kendi görmelerini kullanır.
    return {};
  }
  async popularCats(days: number, limit: number) {
    // Yerel modda yalnızca bu cihazdaki yorum, beğeni ve görmelerden hesaplanır.
    const { rankPopular } = await import('../lib/popular');
    const me = this.session.userId;
    return rankPopular(
      {
        cats: await this.listCats(),
        comments: this.comments().filter((c) => !textProblem(c.body)),
        likes: this.likes().map((l) => ({ ...l, userId: me })),
        sightings: read<Sighting[]>(K.sightings, []),
      },
      days,
      limit,
    );
  }

  // Yerel modda başkasının görmesi yoktur.
  async recentActivity() {
    return [];
  }

  // Yerel modda yarışacak başka kimse yoktur.
  async weekBoard() {
    return null;
  }
  async setBoardMember() {}

  // Takip: yerel modda ortak veri yok; takip listesi tutulur ama başkasının görmesi olmadığı için haber gelmez.
  async followsEnabled() {
    return true;
  }
  async myFollows(): Promise<FollowedCat[]> {
    return read<FollowedCat[]>(K.follows, []);
  }
  async setFollow(catId: string, on: boolean) {
    const list = read<FollowedCat[]>(K.follows, []);
    if (on && !list.some((f) => f.catId === catId) && list.length >= FOLLOW_LIMIT) throw new Error('follow_limit');
    write(K.follows, toggleLocal(list, catId, on));
  }
  async ackFollow(catId: string) {
    write(K.follows, ackLocal(read<FollowedCat[]>(K.follows, []), catId));
  }
}
