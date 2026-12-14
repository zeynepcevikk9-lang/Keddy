// Sunucu ayarlanmadığında kullanılan yerel deneme deposu.
// Veriler yalnızca bu cihazda (localStorage + IndexedDB) saklanır; ortak kedi kimliği bu modda yoktur.
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { distanceMeters, snapToCell } from '../lib/geo';
import { type Coat, cooldownLeft, mergeDirection, mergeSightings } from '../lib/matching';
import type { Cat, Comment, ReportKind, ReportResult, Session, Sighting, StatusTag, Store } from './types';

// Yerel modda birleşmiş/gizlenmiş kediler silinmez, işaretlenir (eski bağlantılar çalışsın).
type LocalCat = Cat & { mergedInto?: string | null; hidden?: boolean };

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
    const nicks = await this.myNicknames();
    if (nicks[duplicate.id] && !nicks[survivor.id]) nicks[survivor.id] = nicks[duplicate.id];
    delete nicks[duplicate.id];
    write(K.nicknames, nicks);
    return 'merged';
  }
  private async savePhoto(photo: Blob): Promise<string> {
    const path = `local/${uid()}.jpg`;
    await idbSet(path, photo);
    return path;
  }
  async createCat(input: { name: string; area: string; lat: number; lng: number; photo: Blob; coat?: Coat | null }) {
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
      coat: input.coat ?? null,
    };
    write(K.cats, [...this.allCats(), cat]);
    const sighting: Sighting = { id: uid(), catId: cat.id, userId: this.session.userId, lat: p.lat, lng: p.lng, photoPath, createdAt: now };
    write(K.sightings, [...read<Sighting[]>(K.sightings, []), sighting]);
    return { cat, sighting };
  }
  async addSighting(input: { catId: string; lat: number; lng: number; photo: Blob }) {
    // Sunucudaki kuralların aynısı: birleşmiş kediye yönlendir, 30 dakikada bir say.
    const catId = await this.resolveCatId(input.catId);
    if (!catId) throw new Error('keddy:cat_gone');
    if (cooldownLeft(read<Sighting[]>(K.sightings, []), catId) > 0) throw new Error('keddy:cooldown');
    input = { ...input, catId };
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
