import type { CommentEvent } from '../lib/commentNews';
import { clearDeviceData, clearPhotoCache, forgetCachedPhotos } from './deviceData';
import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { distanceMeters, snapToCell } from '../lib/geo';
import { type Coat, isCoat } from '../lib/matching';
import { isNetworkError, isOffline } from '../lib/net';
import { clearOutbox } from '../lib/outbox';
import { isMoment, type MomentId } from '../lib/moments';
import { smallPhoto } from '../lib/image';
import { smallPath, withSmall } from '../lib/smallPhoto';
import { safeArea } from '../lib/textFilter';
import { districtById, districtFor } from './istanbulDistricts';
import { isEmailLogin, isValidEmail, normalizeUsername, readAuthRedirect, usernameBlocked, usernameFromEmail, usernameProblem, usernameToEmail } from '../lib/username';
import { UserError } from './errors';
import type { FollowedCat } from '../lib/follows';
import type { CatNames, NameEvent, NameStats } from '../lib/catNames';
import type { AuthRedirect, Cat, Comment, DeleteCatResult, ReportKind, ReportResult, Session, Sighting, StatusTag, Store } from './types';

const BUCKET = 'cat-photos';
const COMMENT_BUCKET = 'comment-photos';

type CatRow = {
  id: string;
  name: string;
  area: string | null;
  lat: number;
  lng: number;
  photo_path: string | null;
  first_discoverer: string | null;
  first_discoverer_nickname: string | null;
  sighter_count: number;
  created_at: string;
  coat?: string | null; // 0005_cat_matching.sql
};
type SightingRow = {
  id: string;
  cat_id: string;
  user_id: string;
  lat: number;
  lng: number;
  photo_path: string | null;
  created_at: string;
  moment?: string | null; // 0010_district_postcards.sql
  district?: string | null; // 0010: sunucu tetikleyicisi yazar
};

const toCat = (r: CatRow): Cat => ({
  id: r.id,
  name: r.name,
  area: safeArea(r.area),
  lat: r.lat,
  lng: r.lng,
  photoPath: r.photo_path,
  firstDiscovererId: r.first_discoverer,
  firstDiscovererNickname: r.first_discoverer_nickname,
  sighterCount: r.sighter_count,
  createdAt: r.created_at,
  coat: isCoat(r.coat) ? r.coat : null,
});
const toSighting = (r: SightingRow): Sighting => ({
  id: r.id,
  catId: r.cat_id,
  userId: r.user_id,
  lat: r.lat,
  lng: r.lng,
  photoPath: r.photo_path,
  createdAt: r.created_at,
  moment: isMoment(r.moment) ? r.moment : null,
  // Sunucu ilçeyi yazar; migration 0010 yoksa aynı çapalardan burada hesaplanır.
  district: districtById(r.district)?.id ?? districtFor(r).id,
});

type CommentRow = {
  id: string;
  cat_id: string;
  user_id: string;
  author_nickname: string | null;
  body: string;
  tags: StatusTag[];
  created_at: string;
  photo_path?: string | null;
  parent_id?: string | null;
  like_count?: number | null;
  liked_by_me?: boolean | null;
  hidden?: boolean | null; // 0017_comment_filter.sql
};
const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  catId: r.cat_id,
  userId: r.user_id,
  authorNickname: r.author_nickname,
  body: r.body,
  tags: r.tags,
  createdAt: r.created_at,
  photoPath: r.photo_path ?? null,
  parentId: r.parent_id ?? null,
  likeCount: r.like_count ?? 0,
  likedByMe: !!r.liked_by_me,
  hidden: !!r.hidden,
});
/** Sunucunun sınır hatasını ekranın tanıdığı kısa koda çevirir. */
const friendly = (msg: string) => new Error(msg.includes('rate_limited') ? 'rate_limited' : msg);

function authError(e: { message: string; code?: string; status?: number }): Error {
  // Kayıt tetikleyicisinin hataları: ad bu arada alınmış ya da kullanılamayan bir ad (0019).
  if (/duplicate key|profiles_username_key/i.test(e.message)) return new UserError('taken');
  if (/username_blocked/.test(e.message)) return new UserError('blocked');
  switch (e.code) {
    case 'email_exists':
    case 'user_already_exists':
      return new UserError('emailTaken');
    case 'invalid_credentials':
      return new UserError('wrongLogin');
    case 'weak_password':
      return new UserError('weakPassword');
    case 'same_password':
      return new UserError('samePassword');
    case 'email_address_invalid':
    case 'validation_failed':
      return new UserError('badEmail');
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return new UserError('rateLimit');
    case 'unexpected_failure':
      // Kayıt tetikleyicisi kullanıcı adını yazamadı: ad bu arada başkası tarafından alınmış.
      if (/database error/i.test(e.message)) return new UserError('taken');
  }
  if (/database error/i.test(e.message)) return new UserError('taken');
  if (/rate limit/i.test(e.message)) return new UserError('rateLimit');
  return new Error(e.message);
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

// Çevrimdışı açılış: son bilinen oturum ve koleksiyon bu cihazda tutulur (çıkışta ve hesap silinince silinir).
const CACHE_KEY = 'keddy.offline';
/** Silinen bir kedinin dosyaları depoda kalmış olabilir (bağlantı koptu): açılışta yeniden denenir. Değer: kullanıcı kimliği. */
const TRASH_KEY = 'keddy.photoTrash';
type OfflineCopy = { session?: Session; cats?: Cat[]; sightings?: Sighting[]; nicknames?: Record<string, string> };
/** Sunucu bir istekte en çok 1000 satır döndürür; hepsini almak için sayfa sayfa okunur. */
const PAGE = 1000;
async function readPages<T>(max: number, page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  while (out.length < max) {
    const rows = check(await page(out.length, Math.min(out.length + PAGE, max) - 1)) as T[];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

export class SupabaseStore implements Store {
  readonly mode = 'supabase' as const;
  private sb: SupabaseClient;
  private session: Session | null = null;
  private listeners = new Set<(s: Session) => void>();

  readonly authRedirect: AuthRedirect;

  private readonly url: string;
  private readonly key: string;
  constructor(url: string, anonKey: string) {
    this.url = url.replace(/\/$/, '');
    this.key = anonKey;
    // Sıfırlama bağlantısıyla gelindiyse Supabase adres çubuğunu temizlemeden önce bunu not al.
    this.authRedirect = readAuthRedirect(window.location.hash);
    if (this.authRedirect === 'expired') {
      // Süresi dolmuş/kullanılmış bağlantı: hata parçasını adres çubuğundan kaldır (yönlendirme bozulmasın).
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + '#/');
    }
    this.sb = createClient(url, anonKey);
  }

  private async toSession(user: User): Promise<Session> {
    const { data, error } = await this.sb.from('profiles').select('nickname, username').eq('id', user.id).maybeSingle();
    if (error && this.offline.session?.userId === user.id) return this.offline.session; // ağ hatası: ad kaybolmasın
    const p = data as { nickname: string | null; username: string | null } | null;
    const fromEmail = usernameFromEmail(user.email);
    return {
      userId: user.id,
      isGuest: user.is_anonymous ?? false,
      // Eski kullanıcı adı hesaplarının iç adresi gerçek bir e-posta değildir, gösterilmez.
      email: fromEmail ? null : user.email ?? null,
      username: p?.username ?? fromEmail,
      nickname: p?.nickname ?? null,
      googleLinked: (user.identities ?? []).some((i) => i.provider === 'google'),
    };
  }
  // --- Çevrimdışı kopya -------------------------------------------------
  private offline: OfflineCopy = {};
  private saveOffline(part: OfflineCopy) {
    this.offline = { ...this.offline, ...part };
    idbSet(CACHE_KEY, this.offline).catch(() => {}); // gizli sekme / dolu disk: kopya tutulmaz
  }
  /** Ağdan okur ve kopyasını saklar; bağlantı yoksa son kopyayı döndürür. */
  private async withOffline<K extends 'cats' | 'sightings' | 'nicknames'>(key: K, load: () => Promise<NonNullable<OfflineCopy[K]>>): Promise<NonNullable<OfflineCopy[K]>> {
    const copy = () => (this.offline.session?.userId === this.session?.userId ? this.offline[key] : undefined);
    if (isOffline() && copy()) return copy()!;
    try {
      const fresh = await load();
      this.saveOffline({ [key]: fresh });
      return fresh;
    } catch (e) {
      if (isNetworkError(e) && copy()) return copy()!;
      throw e;
    }
  }

  private emit() {
    this.listeners.forEach((l) => l(this.session!));
  }
  private async setUser(user: User) {
    const next = await this.toSession(user);
    // Başka bir hesaba geçildiyse öncekinin kopyası kalmasın.
    if (this.offline.session && this.offline.session.userId !== next.userId) this.offline = {};
    this.session = next;
    this.saveOffline({ session: next });
    this.emit();
  }

  async init(): Promise<Session | null> {
    this.offline = (await idbGet<OfflineCopy>(CACHE_KEY).catch(() => undefined)) ?? {};
    this.sb.auth.onAuthStateChange((event, s) => {
      // Açılıştaki oturumu aşağıda zaten okuyoruz; burada da işlenince her şey iki kez yükleniyordu.
      if (!s || event === 'INITIAL_SESSION' || isOffline()) return;
      // Supabase, onAuthStateChange içinde başka bir Supabase çağrısını beklemeyi önermez.
      setTimeout(() => void this.setUser(s.user), 0);
    });
    // Bağlantı yokken oturum yenilenmeye çalışılıp beklenmez: son bilinen oturumla hemen açılır.
    if (isOffline() && this.offline.session) return (this.session = this.offline.session);
    const { data, error } = await this.sb.auth.getSession();
    if (!data.session) {
      if (error && isNetworkError(error) && this.offline.session) return (this.session = this.offline.session);
      return null; // açılışta giriş/kayıt ekranı
    }
    const user = data.session.user;
    const known = this.offline.session;
    if (known?.userId === user.id && known.isGuest === (user.is_anonymous ?? false)) {
      // Bu telefonda daha önce açılmış hesap: ad bilgisi beklenmez, değiştiyse arkada güncellenir.
      this.session = known;
      void this.toSession(user).then(
        (s) => {
          if (this.session?.userId !== s.userId || JSON.stringify(s) === JSON.stringify(this.session)) return;
          this.session = s;
          this.saveOffline({ session: s });
          this.emit();
        },
        () => {},
      );
      return known;
    }
    this.session = await this.toSession(user);
    if (this.offline.session && this.offline.session.userId !== this.session.userId) this.offline = {};
    this.saveOffline({ session: this.session });
    return this.session;
  }
  /** Son açılıştan kalan koleksiyon: ağ beklenmeden gösterilir, ardından tazesi gelir. */
  lastKnown() {
    const { session, cats, sightings, nicknames } = this.offline;
    if (!session || session.userId !== this.session?.userId || !cats || !sightings) return null;
    return { cats, sightings, nicknames: nicknames ?? {} };
  }
  onSessionChange(cb: (s: Session) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
  private get uid() {
    if (!this.session) throw new Error('no session');
    return this.session.userId;
  }
  private redirectTo() {
    return window.location.origin + import.meta.env.BASE_URL;
  }

  async continueAsGuest() {
    if (this.session) return;
    // Misafir (Supabase anonim giriş) yalnızca bakar; yazma sunucuda da kapalı (0021_guest_read_only.sql).
    const res = await this.sb.auth.signInAnonymously();
    if (res.error) throw authError(res.error);
    await this.setUser(res.data.user!);
  }

  async usernameAvailable(raw: string) {
    const name = normalizeUsername(raw);
    if (usernameProblem(name) || usernameBlocked(name)) return false;
    const { data, error } = await this.sb.rpc('username_available', { name });
    if (error) throw new Error(error.message);
    return data === true;
  }
  async register(raw: string, rawEmail: string, password: string): Promise<'ok' | 'checkEmail'> {
    const name = normalizeUsername(raw);
    const email = rawEmail.trim().toLowerCase();
    if (usernameProblem(name)) throw new UserError('invalid');
    if (usernameBlocked(name)) throw new UserError('blocked');
    if (!isValidEmail(email)) throw new UserError('badEmail');
    if (this.session && !this.session.isGuest) throw new UserError('notGuest');
    if (!(await this.usernameAvailable(name))) throw new UserError('taken');
    // Kullanıcı adı kayıt bilgisiyle gider; sunucudaki tetikleyici onu profile yazar (0008_email_recovery.sql).
    if (this.session?.isGuest) {
      // Misafir (anonim) hesap aynı kimlikle kalıcı hesaba döner; toplanan kartlar ve keşifler korunur.
      const { data, error } = await this.sb.auth.updateUser({ email, password, data: { username: name } }, { emailRedirectTo: this.redirectTo() });
      if (error) throw authError(error);
      // Eldeki anahtar hâlâ "misafir" diyor; yenilenmezse yeni hesap 1 saate kadar kedi ekleyemez, yorum yazamaz.
      await this.sb.auth.refreshSession().catch(() => {});
      await this.setUser(data.user);
      return data.user.email?.toLowerCase() === email ? 'ok' : 'checkEmail';
    }
    const { data, error } = await this.sb.auth.signUp({
      email,
      password,
      options: { data: { username: name }, emailRedirectTo: this.redirectTo() },
    });
    if (error) throw authError(error);
    if (!data.session || !data.user) return 'checkEmail'; // panelde "Confirm email" açık
    await this.setUser(data.user);
    return 'ok';
  }
  async signIn(rawLogin: string, password: string) {
    let email: string;
    if (isEmailLogin(rawLogin)) {
      email = rawLogin.trim().toLowerCase();
    } else {
      const name = normalizeUsername(rawLogin);
      if (usernameProblem(name)) throw new UserError('wrongLogin');
      // Sunucu e-postayı yalnızca şifre doğruysa söyler; yanlış denemeler sınırlıdır.
      const { data, error } = await this.sb.rpc('login_email', { login: name, password });
      if (error) {
        if (error.message.includes('rate_limited')) throw new UserError('rateLimit');
        // 0008 henüz çalıştırılmadıysa eski yol: kullanıcı adının iç adresi.
        if (error.code === 'PGRST202' || /login_email/.test(error.message)) email = usernameToEmail(name);
        else throw new Error(error.message);
      } else if (typeof data === 'string' && data) {
        email = data;
      } else {
        throw new UserError('wrongLogin');
      }
    }
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw authError(error);
    await this.setUser(data.user);
  }
  async requestPasswordReset(rawEmail: string) {
    const email = rawEmail.trim().toLowerCase();
    if (!isValidEmail(email)) throw new UserError('badEmail');
    const { error } = await this.sb.auth.resetPasswordForEmail(email, { redirectTo: this.redirectTo() });
    if (error) throw authError(error);
  }
  async updatePassword(password: string) {
    const { data, error } = await this.sb.auth.updateUser({ password });
    if (error) throw authError(error);
    await this.setUser(data.user);
  }
  async setEmail(rawEmail: string): Promise<'ok' | 'checkEmail'> {
    const email = rawEmail.trim().toLowerCase();
    if (!isValidEmail(email)) throw new UserError('badEmail');
    const { data, error } = await this.sb.auth.updateUser({ email }, { emailRedirectTo: this.redirectTo() });
    if (error) throw authError(error);
    await this.setUser(data.user);
    return data.user.email?.toLowerCase() === email ? 'ok' : 'checkEmail';
  }
  async signInWithGoogle() {
    if (this.session) {
      // Misafirse kartlar korunarak Google'a bağlanır; kullanıcı adı hesabında ise Google,
      // şifre unutulursa girilebilecek ikinci bir yol olur.
      const { error } = await this.sb.auth.linkIdentity({ provider: 'google', options: { redirectTo: this.redirectTo() } });
      if (!error) return;
      if (!this.session.isGuest || error.code !== 'identity_already_exists') throw new Error(error.message);
    }
    // Oturum yok ya da bu Google hesabı zaten başka bir Keddy hesabına bağlı: o hesaba giriş yap.
    const res = await this.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: this.redirectTo() } });
    if (res.error) throw new Error(res.error.message);
  }
  private googleCheck?: Promise<boolean>;
  googleEnabled(): Promise<boolean> {
    // /auth/v1/settings herkese açık: hangi giriş yöntemlerinin açık olduğunu söyler.
    this.googleCheck ??= fetch(`${this.url}/auth/v1/settings`, { headers: { apikey: this.key } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { external?: { google?: boolean } } | null) => !!s?.external?.google)
      .catch(() => false);
    return this.googleCheck;
  }
  async signOut() {
    await idbDel(CACHE_KEY).catch(() => {});
    await clearPhotoCache();
    if (this.session?.isGuest) await clearOutbox(this.session.userId);
    await this.sb.auth.signOut();
    window.location.reload();
  }
  async deleteAccount() {
    // 1) Sunucuda silme fonksiyonu kurulu mu? (hiçbir şey silmez)
    const probe = await this.sb.rpc('delete_my_account', { really: false });
    if (probe.error) throw new UserError('notReady');
    // 2) Kendi klasöründeki fotoğraflar (Storage tabloları SQL'den silinemez, API'yle silinir).
    for (const bucket of [BUCKET, COMMENT_BUCKET]) await this.removeFolder(bucket, this.uid);
    // 3) Hesap ve ona bağlı bütün satırlar.
    const { error } = await this.sb.rpc('delete_my_account', { really: true });
    if (error) throw new Error(error.message);
    await this.sb.auth.signOut({ scope: 'local' }).catch(() => {});
    await clearDeviceData();
    window.location.replace(window.location.pathname);
  }
  private async removeFolder(bucket: string, prefix: string): Promise<void> {
    for (;;) {
      const { data, error } = await this.sb.storage.from(bucket).list(prefix, { limit: 100 });
      if (error || !data?.length) return;
      const files = data.filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
      for (const dir of data.filter((f) => !f.id)) await this.removeFolder(bucket, `${prefix}/${dir.name}`);
      if (!files.length) return;
      const rm = await this.sb.storage.from(bucket).remove(files);
      if (rm.error) throw new Error(rm.error.message);
      if (data.length < 100) return;
    }
  }
  async setNickname(nickname: string) {
    check(await this.sb.from('profiles').upsert({ id: this.uid, nickname: nickname.trim() }));
    this.session = { ...this.session!, nickname: nickname.trim() };
    this.emit();
  }

  async listCats(): Promise<Cat[]> {
    return this.withOffline('cats', async () => {
      const rows = await readPages<CatRow>(2000, (from, to) =>
        this.sb.from('cats_public').select('*').order('created_at', { ascending: false }).order('id').range(from, to),
      );
      return rows.map(toCat);
    });
  }
  async getCat(id: string) {
    const row = check(await this.sb.from('cats_public').select('*').eq('id', id).maybeSingle());
    return row ? toCat(row as CatRow) : null;
  }
  async nearbyCats(p: { lat: number; lng: number }, radiusM: number) {
    // Kaba kutu sorgusu (cats_lat_lng dizini), sonra gerçek mesafe. listCats yalnızca son 2000 kediyi getirir;
    // kalabalık semtlerde eski bir kedi o listede olmayabilir, bu yüzden adaylar ayrıca buradan alınır.
    const dLat = radiusM / 111000;
    const dLng = radiusM / (111000 * Math.cos((p.lat * Math.PI) / 180));
    const rows = check(
      await this.sb
        .from('cats_public')
        .select('*')
        .gte('lat', p.lat - dLat)
        .lte('lat', p.lat + dLat)
        .gte('lng', p.lng - dLng)
        .lte('lng', p.lng + dLng)
        .limit(300),
    ) as CatRow[];
    return rows.map(toCat).filter((c) => distanceMeters(p, c) <= radiusM);
  }
  async canUpload() {
    // Eski sürümde misafirken sıraya girmiş kediler silinmez: hesap açınca (kimlik aynı) yüklenir.
    if (this.session?.isGuest) return false;
    const { data } = await this.sb.auth.getSession();
    return !!data.session && data.session.user.id === this.session?.userId;
  }
  /** Az önce çekilen fotoğraf bu cihazda zaten var: yeni kart açılırken sunucudan geri indirilmez. */
  private justTaken = new Map<string, string>();
  private async uploadPhoto(photo: Blob, key?: string): Promise<string> {
    const name = `${this.uid}/${key ?? crypto.randomUUID()}`;
    const send = async (path: string, body: Blob) => {
      // Dosyanın adı hiç değişmez, içeriği de: tarayıcı bir ay boyunca yeniden sormaz.
      const { error } = await this.sb.storage.from(BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: false, cacheControl: '2592000' });
      // Önceki deneme fotoğrafı yüklemiş, yanıtı bize ulaşmamış olabilir.
      if (error && !(key && /already exists|duplicate/i.test(error.message))) throw new Error(error.message);
    };
    const small = await smallPhoto(photo).catch(() => null);
    let path = small ? `${withSmall(name)}.jpg` : `${name}.jpg`;
    const [main, extra] = await Promise.allSettled([send(path, photo), small ? send(smallPath(path), small) : null]);
    if (main.status === 'rejected') throw main.reason;
    if (extra.status === 'rejected') {
      // Küçük kopya gitmediyse ad onu vaat etmesin.
      path = `${name}.jpg`;
      await send(path, photo);
    }
    this.justTaken.set(path, URL.createObjectURL(photo));
    return path;
  }
  async createCat(input: { key?: string; name: string; area: string; lat: number; lng: number; photo: Blob; coat?: Coat | null; moment?: MomentId | null; galleryHidden?: boolean }) {
    const p = snapToCell(input);
    const { key } = input;
    const photoPath = await this.uploadPhoto(input.photo, key);
    // Renk sütunu yalnızca migration 0005 varsa gönderilir.
    const coat = input.coat && (await this.matchingEnabled()) ? { coat: input.coat } : {};
    const res = await this.sb
      .from('cats')
      .insert({ ...(key ? { id: key } : {}), name: input.name.trim(), area: input.area.trim(), lat: p.lat, lng: p.lng, photo_path: photoPath, ...coat })
      .select('id')
      .single();
    let id = (res.data as { id: string } | null)?.id;
    // Yeniden denemede kedi zaten açılmışsa yalnızca görmesi eklenir.
    if (!id && key && (/duplicate key/i.test(res.error?.message ?? '') || (!isNetworkError(res.error) && (await this.getCat(key))))) id = key;
    if (!id) throw new Error(res.error?.message ?? 'insert failed');
    const sighting = await this.insertSighting(id, p.lat, p.lng, photoPath, input.moment, input.galleryHidden, key);
    // Kedinin tamamı burada istenmez: çağıran zaten bütün listeyi yeniliyor, fazladan bir gidiş dönüş kaydı yavaşlatıyordu.
    return { cat: { id }, sighting };
  }
  private async insertSighting(catId: string, lat: number, lng: number, photoPath: string, moment?: MomentId | null, galleryHidden?: boolean, key?: string) {
    // An sütunu yalnızca migration 0010 varsa gönderilir; ilçeyi sunucu kendisi yazar.
    const extra: Record<string, unknown> = isMoment(moment) && (await this.postcardsEnabled()) ? { moment } : {};
    // Galeri sütunu (0015) yalnızca varsa gönderilir.
    if (galleryHidden && (await this.galleryEnabled())) extra.gallery_hidden = true;
    if (key) extra.id = key;
    const res = await this.sb.from('sightings').insert({ cat_id: catId, lat, lng, photo_path: photoPath, ...extra }).select('*').single();
    if (res.error && key && !isNetworkError(res.error)) {
      // Önceki deneme yazmış olabilir (sunucu bunu "bekleme süresi" ya da çift kimlik diye reddeder).
      const prev = await this.sb.from('sightings').select('*').eq('id', key).maybeSingle();
      if (prev.data) return toSighting(prev.data as SightingRow);
    }
    return toSighting(check(res) as SightingRow);
  }
  async addSighting(input: { key?: string; catId: string; lat: number; lng: number; photo: Blob; moment?: MomentId | null; galleryHidden?: boolean }) {
    const p = snapToCell(input);
    const photoPath = await this.uploadPhoto(input.photo, input.key);
    return this.insertSighting(input.catId, p.lat, p.lng, photoPath, input.moment, input.galleryHidden, input.key);
  }
  /**
   * Sunucuda bir özelliğin (sütun/tablo) olup olmadığı. Bağlantı yokken alınan "yok" yanıtı akılda tutulmaz:
   * tutulsaydı çevrimdışı açılan uygulama bağlantı gelince de rengi, anı ve "galeride gizle"yi göndermezdi.
   */
  private features = new Map<string, Promise<boolean>>();
  private feature(name: string, probe: () => PromiseLike<{ error: { message: string } | null }>): Promise<boolean> {
    const known = this.features.get(name);
    if (known) return known;
    const lastKnown = () => {
      try {
        return localStorage.getItem(`keddy.has.${name}`) === '1';
      } catch {
        return false;
      }
    };
    const p = Promise.resolve(probe())
      .then(
        (r) => r.error,
        (e: Error) => e,
      )
      .then((error) => {
        if (error && isNetworkError(error)) {
          this.features.delete(name);
          return lastKnown();
        }
        try {
          localStorage.setItem(`keddy.has.${name}`, error ? '0' : '1');
        } catch {
          /* gizli sekme */
        }
        return !error;
      });
    this.features.set(name, p);
    return p;
  }
  private galleryEnabled() {
    return this.feature('gallery', () => this.sb.from('sightings').select('gallery_hidden').limit(0));
  }
  postcardsEnabled() {
    // 0010 çalıştırılmadıysa an seçici gizlenir; kartpostallar kilitli görünür, uygulama eskisi gibi çalışır.
    return this.feature('postcards', () => this.sb.from('sightings').select('moment,district').limit(0));
  }
  matchingEnabled() {
    // report_cat yoksa (migration 0005 çalıştırılmadıysa) renk etiketi ve bildirim gizlenir.
    return this.feature('matching', () => this.sb.from('cat_reports').select('id').limit(0));
  }
  async setCatCoat(catId: string, coat: Coat) {
    check(await this.sb.rpc('set_cat_coat', { p_cat: catId, p_coat: coat }));
  }
  async reportCat(catId: string, kind: ReportKind, duplicateOf?: string): Promise<ReportResult> {
    return check(await this.sb.rpc('report_cat', { p_cat: catId, p_kind: kind, p_duplicate_of: duplicateOf ?? null })) as ReportResult;
  }
  catDeleteEnabled() {
    return this.feature('catDelete', () => this.sb.rpc('my_deleted_photos'));
  }
  async deleteCat(catId: string): Promise<DeleteCatResult> {
    // İşaret önce konur: silme olup yanıtı bize ulaşmazsa da dosyalar sonraki açılışta temizlenir.
    this.markTrash(true);
    const { data, error } = await this.sb.rpc('delete_my_cat', { p_cat: catId });
    if (error) throw new Error(error.message);
    // Dosyalar arkada silinir; kullanıcı beklemez.
    void this.emptyTrash();
    return data as DeleteCatResult;
  }
  private markTrash(on: boolean) {
    try {
      if (on) localStorage.setItem(TRASH_KEY, this.uid);
      else localStorage.removeItem(TRASH_KEY);
    } catch {
      /* gizli sekme: bir sonraki silmede temizlenir */
    }
  }
  /** Sildiğim kedilerin depodaki dosyaları. Hata olursa işaret kalır, sonraki açılışta yeniden denenir. */
  private emptying: Promise<void> = Promise.resolve();
  private emptyTrash() {
    return (this.emptying = this.emptying.then(() => this.emptyTrashNow())); // sırayla: aynı dosyalar iki kez istenmesin
  }
  private async emptyTrashNow() {
    try {
      const rows = check(await this.sb.rpc('my_deleted_photos')) as { bucket: string; path: string }[];
      for (const bucket of [BUCKET, COMMENT_BUCKET]) {
        const paths = rows.filter((r) => r.bucket === bucket).map((r) => r.path);
        for (let i = 0; i < paths.length; i += 100) check(await this.sb.storage.from(bucket).remove(paths.slice(i, i + 100)));
      }
      await forgetCachedPhotos(rows.map((r) => r.path));
      this.markTrash(false);
    } catch (e) {
      console.warn('Silinen kedinin fotoğrafları sonra yeniden denenecek:', e);
    }
  }
  private retryTrash() {
    try {
      if (!this.session || isOffline() || localStorage.getItem(TRASH_KEY) !== this.session.userId) return;
    } catch {
      return;
    }
    void this.emptyTrash();
  }
  async resolveCatId(id: string): Promise<string | null> {
    const { data, error } = await this.sb.rpc('resolve_cat', { p_cat: id });
    if (error) return (await this.getCat(id)) ? id : null; // migration 0005 yok: birleştirme de yok
    return (data as string | null) ?? null;
  }
  async mySightings() {
    this.retryTrash(); // liste her yenilendiğinde; bekleyen bir şey yoksa hiçbir istek gitmez
    return this.withOffline('sightings', async () => {
      const rows = await readPages<SightingRow>(50_000, (from, to) =>
        this.sb.from('sightings').select('*').eq('user_id', this.uid).order('created_at').order('id').range(from, to),
      );
      return rows.map(toSighting);
    });
  }
  async catNames(catId: string): Promise<CatNames | null> {
    // 0016_cat_renames.sql çalıştırılmadıysa null: isim bölümü gizlenir. Kedi gizlendiyse de null.
    const { data, error } = await this.sb.rpc('cat_names', { p_cat: catId });
    if (error || !data) return null;
    const d = data as {
      history: { name: string; by: string | null; by_me: boolean; at: string; renamed: boolean }[];
      status: { days: number; last_seen_at: string | null; namer: boolean; named_at: string; my_last_rename_at: string | null; renames_today: number } | null;
    };
    return {
      history: d.history.map((h) => ({ name: h.name, by: h.by, byMe: h.by_me, at: h.at, renamed: h.renamed })),
      status: d.status && {
        days: d.status.days,
        lastSeenAt: d.status.last_seen_at,
        namer: d.status.namer,
        namedAt: d.status.named_at,
        myLastRenameAt: d.status.my_last_rename_at,
        renamesToday: d.status.renames_today,
      },
    };
  }
  async renameCat(catId: string, name: string): Promise<string> {
    return check(await this.sb.rpc('rename_cat', { p_cat: catId, p_name: name })) as string;
  }
  async myNameEvents(since: string): Promise<NameEvent[]> {
    if (!this.session) return [];
    const { data, error } = await this.sb.rpc('my_name_events', { p_since: since });
    if (error || !data) return [];
    return (data as { cat_id: string; old_name: string; new_name: string; by: string | null; at: string }[]).map((r) => ({
      catId: r.cat_id,
      oldName: r.old_name,
      newName: r.new_name,
      by: r.by,
      at: r.at,
    }));
  }
  async myCommentEvents(since: string): Promise<CommentEvent[]> {
    if (!this.session || this.session.isGuest) return [];
    const { data, error } = await this.sb.rpc('my_comment_events', { p_since: since });
    if (error || !data) return [];
    return (data as { kind: 'like' | 'reply'; cat_id: string; cat_name: string; by: string | null; at: string }[]).map((r) => ({
      kind: r.kind,
      catId: r.cat_id,
      catName: r.cat_name,
      by: r.by,
      at: r.at,
    }));
  }
  async myNameStats(): Promise<NameStats | null> {
    if (!this.session) return null;
    const { data, error } = await this.sb.rpc('my_name_stats');
    if (error || !data) return null;
    const d = data as NameStats;
    return { held: d.held, taken: d.taken, lost: d.lost };
  }
  async myNicknames() {
    return this.withOffline('nicknames', async () => {
      const rows = await readPages<{ cat_id: string; nickname: string | null }>(50_000, (from, to) =>
        this.sb.from('bonds').select('cat_id, nickname').eq('user_id', this.uid).order('cat_id').range(from, to),
      );
      return Object.fromEntries(rows.filter((r) => r.nickname).map((r) => [r.cat_id, r.nickname!]));
    });
  }
  async setCatNickname(catId: string, nickname: string) {
    check(await this.sb.from('bonds').upsert({ user_id: this.uid, cat_id: catId, nickname: nickname.trim() }));
  }
  canComment() {
    return !!this.session && !this.session.isGuest;
  }
  async listComments(catId: string): Promise<Comment[]> {
    // Yanıtlar da aynı listede gelir; ekran ana yorum + yanıt ağacını kendisi kurar.
    const rows = check(
      await this.sb.from('comments_public').select('*').eq('cat_id', catId).order('created_at', { ascending: false }).limit(300),
    ) as CommentRow[];
    return rows.map(toComment);
  }
  async addComment(catId: string, body: string, tags: StatusTag[], photo?: Blob | null, parentId?: string | null) {
    let photoPath: string | null = null;
    if (photo) {
      const ext = photo.type === 'image/webp' ? 'webp' : 'jpg';
      photoPath = `${this.uid}/${catId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await this.sb.storage.from(COMMENT_BUCKET).upload(photoPath, photo, { contentType: photo.type || 'image/jpeg', upsert: false });
      if (error) throw new Error(error.message);
    }
    const res = await this.sb.from('comments').insert({
      cat_id: catId,
      body: body.trim(),
      tags,
      ...(photoPath ? { photo_path: photoPath } : {}),
      ...(parentId ? { parent_id: parentId } : {}),
    });
    if (res.error) {
      // Yorum kaydedilemediyse yüklenen fotoğraf sahipsiz kalmasın.
      if (photoPath) await this.sb.storage.from(COMMENT_BUCKET).remove([photoPath]);
      throw friendly(res.error.message);
    }
  }
  async deleteComment(comment: Comment) {
    // Ana yorum silinince yanıtları da veritabanında birlikte silinir; kendi yanıtlarımın fotoğrafları
    // depoda sahipsiz kalmasın diye önce yolları alınır. (Başkasının fotoğrafını depo kuralı gereği silemeyiz.)
    const photos = comment.photoPath ? [comment.photoPath] : [];
    if (!comment.parentId) {
      const { data } = await this.sb
        .from('comments')
        .select('photo_path')
        .eq('parent_id', comment.id)
        .eq('user_id', this.uid)
        .not('photo_path', 'is', null);
      for (const r of (data ?? []) as { photo_path: string }[]) photos.push(r.photo_path);
    }
    check(await this.sb.from('comments').delete().eq('id', comment.id).eq('user_id', this.uid));
    if (photos.length) await this.sb.storage.from(COMMENT_BUCKET).remove(photos);
  }
  async setCommentLike(commentId: string, liked: boolean) {
    const q = this.sb.from('comment_likes');
    const res = liked
      ? await q.upsert({ comment_id: commentId, user_id: this.uid }, { onConflict: 'comment_id,user_id', ignoreDuplicates: true })
      : await q.delete().eq('comment_id', commentId).eq('user_id', this.uid);
    if (res.error) throw friendly(res.error.message);
  }
  async reportComment(commentId: string) {
    return check(await this.sb.rpc('report_comment', { p_comment: commentId })) as 'recorded' | 'hidden';
  }
  private reportsEnabled: Promise<boolean> | null = null;
  commentReportsEnabled() {
    // 0017 çalıştırılmadıysa "Bildir" gizlenir.
    this.reportsEnabled ??= Promise.resolve(this.sb.from('comments_public').select('hidden').limit(0)).then(
      (r) => !r.error,
      () => false,
    );
    return this.reportsEnabled;
  }
  private socialEnabled: Promise<boolean> | null = null;
  commentSocialEnabled() {
    // 0006 çalıştırılmadıysa kalp ve "Yanıtla" gizlenir; yorumlar eskisi gibi çalışır.
    this.socialEnabled ??= Promise.resolve(this.sb.from('comments_public').select('parent_id,like_count,liked_by_me').limit(0)).then(
      (r) => !r.error,
      () => false,
    );
    return this.socialEnabled;
  }
  private openComments: Promise<boolean> | null = null;
  commentsOpen() {
    // 0011 çalıştırıldıysa yorumlar kediyi görmemiş hesaplı kişilere de açık; yoksa eski kural geçerli.
    this.openComments ??= Promise.resolve(this.sb.rpc('comments_open')).then(
      (r) => !r.error && r.data === true,
      () => false,
    );
    return this.openComments;
  }
  private photosEnabled: Promise<boolean> | null = null;
  commentPhotosEnabled() {
    // Sütun yoksa (migration 0003 çalıştırılmadıysa) fotoğraf düğmesi gizlenir.
    this.photosEnabled ??= Promise.resolve(this.sb.from('comments').select('photo_path').limit(0)).then(
      (r) => !r.error,
      () => false,
    );
    return this.photosEnabled;
  }
  private signed = new Map<string, { url: string; until: number }>();
  async commentPhotoUrl(path: string) {
    const hit = this.signed.get(path);
    if (hit && hit.until > Date.now()) return hit.url;
    const { data, error } = await this.sb.storage.from(COMMENT_BUCKET).createSignedUrl(path, 3600);
    if (error || !data) throw new Error(error?.message ?? 'signed url');
    this.signed.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60 * 1000 });
    return data.signedUrl;
  }
  async photoUrl(path: string, small = false) {
    const local = this.justTaken.get(path);
    if (local) return local;
    return this.sb.storage.from(BUCKET).getPublicUrl(small ? smallPath(path) : path).data.publicUrl;
  }
  async catGallery(catId: string): Promise<import('../lib/gallery').GalleryPhoto[] | null> {
    // 0015_cat_gallery.sql çalıştırılmadıysa null: kartta yalnızca kapak fotoğrafı görünür.
    const { data, error } = await this.sb.rpc('cat_gallery', { p_cat: catId, p_limit: 40 });
    if (error || !data) return null;
    return (data as { id: string | null; photo_path: string; day: string | null; mine: boolean; is_cover: boolean; hidden: boolean }[]).map((r) => ({
      id: r.id,
      path: r.photo_path,
      day: r.day,
      mine: !!r.mine,
      cover: !!r.is_cover,
      hidden: !!r.hidden,
    }));
  }
  async setPhotoHidden(sightingId: string, hidden: boolean) {
    check(await this.sb.rpc('set_photo_hidden', { p_sighting: sightingId, p_hidden: hidden }));
  }
  async reportPhoto(sightingId: string) {
    return check(await this.sb.rpc('report_photo', { p_sighting: sightingId })) as 'recorded' | 'hidden';
  }
  async catHours(): Promise<Record<string, number[]>> {
    // 0003_cat_clock.sql çalıştırılmadıysa sessizce boş döner (kendi görmeler kullanılır).
    const { data, error } = await this.sb.rpc('cat_hours');
    if (error || !data) return {};
    const out: Record<string, number[]> = {};
    for (const r of data as { cat_id: string; hour: number; n: number }[]) {
      (out[r.cat_id] ??= Array.from({ length: 24 }, () => 0))[r.hour] = r.n;
    }
    return out;
  }
  async popularCats(days: number, limit: number): Promise<import('../lib/popular').PopularCat[] | null> {
    // 0012_popular_cats.sql çalıştırılmadıysa null: popüler kedi bölümleri gizlenir.
    const { data, error } = await this.sb.rpc('popular_cats', { p_days: days, p_limit: limit });
    if (error || !data) return null;
    return (data as { cat_id: string; comments: number; people: number; likes: number; sightings: number; score: number }[]).map((r) => ({
      catId: r.cat_id,
      comments: r.comments,
      people: r.people,
      likes: r.likes,
      sightings: r.sightings,
      score: r.score,
    }));
  }

  async recentActivity(): Promise<import('../lib/liveFeed').RecentSighting[]> {
    // 0018_recent_activity.sql çalıştırılmadıysa boş: satırda yalnızca yeni eklenen kediler görünür.
    const { data, error } = await this.sb.rpc('recent_activity', { p_limit: 5 });
    if (error || !data) return [];
    return (data as { cat_id: string; bucket: string }[]).map((r) => ({ catId: r.cat_id, bucket: r.bucket === 'soon' ? 'soon' : 'today' }));
  }

  async weekBoard(): Promise<import('../lib/weekBoard').WeekBoard | null> {
    // 0020_week_board.sql çalıştırılmadıysa null: sıralama görünmez.
    const { data, error } = await this.sb.rpc('week_board');
    return error || !data ? null : (data as import('../lib/weekBoard').WeekBoard);
  }
  async setBoardMember(on: boolean) {
    const { error } = await this.sb.rpc('set_board_member', { p_on: on });
    if (error) throw new Error(error.message.includes('keddy:bad_username') ? 'bad_username' : error.message);
  }

  private follows: Promise<boolean> | null = null;
  followsEnabled() {
    // 0014 çalıştırılmadıysa takip düğmesi gizlenir.
    this.follows ??= Promise.resolve(this.sb.from('cat_follows').select('cat_id').limit(0)).then(
      (r) => !r.error,
      () => false,
    );
    return this.follows;
  }
  async myFollows(): Promise<FollowedCat[]> {
    if (!this.session || !(await this.followsEnabled())) return [];
    const { data, error } = await this.sb.rpc('followed_cats');
    if (error || !data) return [];
    return (data as { cat_id: string; followed_at: string; seen_at: string; fresh: number; last_seen: string | null }[]).map((r) => ({
      catId: r.cat_id,
      followedAt: r.followed_at,
      seenAt: r.seen_at,
      fresh: r.fresh ?? 0,
      lastSeen: r.last_seen,
    }));
  }
  async setFollow(catId: string, on: boolean) {
    const res = on
      ? await this.sb.from('cat_follows').upsert({ user_id: this.uid, cat_id: catId }, { onConflict: 'user_id,cat_id', ignoreDuplicates: true })
      : await this.sb.from('cat_follows').delete().eq('user_id', this.uid).eq('cat_id', catId);
    if (res.error) {
      const m = /keddy:(follow_limit|cat_gone)/.exec(res.error.message);
      throw new Error(m ? m[1] : res.error.message);
    }
  }
  async ackFollow(catId: string) {
    // Sunucu zamanı geleceğe ya da geriye alınmasına izin vermez (0014 tetikleyicisi).
    await this.sb.from('cat_follows').update({ seen_at: new Date().toISOString() }).eq('user_id', this.uid).eq('cat_id', catId);
  }
}
