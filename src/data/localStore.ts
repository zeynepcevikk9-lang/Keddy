// Sunucu ayarlanmadığında kullanılan yerel deneme deposu.
// Veriler yalnızca bu cihazda (localStorage + IndexedDB) saklanır; ortak kedi kimliği bu modda yoktur.
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { LIMITS, overLimit } from '../lib/comments';
import { snapToCell } from '../lib/geo';
import { normalizeUsername, usernameProblem } from '../lib/username';
import { UserError } from './errors';
import type { Cat, Comment, Session, Sighting, StatusTag, Store } from './types';

const K = {
  user: 'catstanbul.local.user',
  cats: 'catstanbul.local.cats',
  sightings: 'catstanbul.local.sightings',
  nicknames: 'catstanbul.local.nicknames',
  comments: 'catstanbul.local.comments',
  commentLikes: 'catstanbul.local.commentLikes',
  password: 'catstanbul.local.password',
};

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
  // Deneme modunda tek bir cihaz hesabı vardır: kullanıcı adı bu cihaza ayrılır.
  async usernameAvailable(raw: string) {
    return !usernameProblem(normalizeUsername(raw));
  }
  async registerWithUsername(raw: string, password: string) {
    const name = normalizeUsername(raw);
    if (usernameProblem(name)) throw new UserError('invalid');
    if (!this.session.isGuest) throw new UserError('notGuest');
    write(K.password, await hashPassword(this.session.userId, password));
    this.session = { ...this.session, isGuest: false, username: name };
    this.emit();
  }
  async signInWithUsername(raw: string, password: string) {
    const name = normalizeUsername(raw);
    const saved = read<string | null>(K.password, null);
    const ok = saved && name === this.session.username && saved === (await hashPassword(this.session.userId, password));
    if (!ok) throw new UserError('wrongLogin');
  }
  async signInWithEmail(): Promise<void> {
    throw new Error('Yerel modda giriş yok / No sign-in in local mode');
  }
  async signInWithGoogle(): Promise<void> {
    throw new Error('Yerel modda giriş yok / No sign-in in local mode');
  }
  async signOut() {}
  async setNickname(nickname: string) {
    this.session = { ...this.session, nickname };
    this.emit();
  }

  async listCats(): Promise<Cat[]> {
    return read<Cat[]>(K.cats, []);
  }
  async getCat(id: string) {
    return (await this.listCats()).find((c) => c.id === id) ?? null;
  }
  private async savePhoto(photo: Blob): Promise<string> {
    const path = `local/${uid()}.jpg`;
    await idbSet(path, photo);
    return path;
  }
  async createCat(input: { name: string; area: string; lat: number; lng: number; photo: Blob }) {
    const p = snapToCell(input);
    const photoPath = await this.savePhoto(input.photo);
    const now = new Date().toISOString();
    const cat: Cat = {
      id: uid(),
      name: input.name.trim(),
      area: input.area.trim(),
      lat: p.lat,
      lng: p.lng,
      photoPath,
      firstDiscovererId: this.session.userId,
      firstDiscovererNickname: this.session.username ? `@${this.session.username}` : this.session.nickname,
      sighterCount: 1,
      createdAt: now,
    };
    write(K.cats, [...(await this.listCats()), cat]);
    const sighting: Sighting = { id: uid(), catId: cat.id, userId: this.session.userId, lat: p.lat, lng: p.lng, photoPath, createdAt: now };
    write(K.sightings, [...read<Sighting[]>(K.sightings, []), sighting]);
    return { cat, sighting };
  }
  async addSighting(input: { catId: string; lat: number; lng: number; photo: Blob }) {
    const p = snapToCell(input);
    const photoPath = await this.savePhoto(input.photo);
    const s: Sighting = { id: uid(), catId: input.catId, userId: this.session.userId, lat: p.lat, lng: p.lng, photoPath, createdAt: new Date().toISOString() };
    write(K.sightings, [...read<Sighting[]>(K.sightings, []), s]);
    return s;
  }
  async mySightings() {
    return read<Sighting[]>(K.sightings, []);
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
    if (!read<Sighting[]>(K.sightings, []).some((s) => s.catId === catId)) throw new Error('not_seen');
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
  async commentSocialEnabled() {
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
  async catHours(): Promise<Record<string, number[]>> {
    // Yerel modda ortak veri yok; ekranlar kullanıcının kendi görmelerini kullanır.
    return {};
  }
}
