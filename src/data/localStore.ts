// Sunucu ayarlanmadığında kullanılan yerel deneme deposu.
// Veriler yalnızca bu cihazda (localStorage + IndexedDB) saklanır; ortak kedi kimliği bu modda yoktur.
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { snapToCell } from '../lib/geo';
import type { Cat, Comment, Session, Sighting, StatusTag, Store } from './types';

const K = {
  user: 'catstanbul.local.user',
  cats: 'catstanbul.local.cats',
  sightings: 'catstanbul.local.sightings',
  nicknames: 'catstanbul.local.nicknames',
};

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
      s = { userId: uid(), isGuest: true, email: null, nickname: null };
      write(K.user, s);
    }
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
      firstDiscovererNickname: this.session.nickname,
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
  canComment() {
    return false;
  }
  async listComments(): Promise<Comment[]> {
    return [];
  }
  async addComment(_catId: string, _body: string, _tags: StatusTag[], _photo?: Blob | null): Promise<void> {
    throw new Error('Yorumlar yerel modda kapalı / Comments are off in local mode');
  }
  async deleteComment(): Promise<void> {}
  async commentPhotosEnabled() {
    return false;
  }
  async commentPhotoUrl() {
    return '';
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
