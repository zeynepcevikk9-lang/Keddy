import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { snapToCell } from '../lib/geo';
import type { Cat, Comment, Session, Sighting, StatusTag, Store } from './types';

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
};
type SightingRow = { id: string; cat_id: string; user_id: string; lat: number; lng: number; photo_path: string | null; created_at: string };

const toCat = (r: CatRow): Cat => ({
  id: r.id,
  name: r.name,
  area: r.area ?? '',
  lat: r.lat,
  lng: r.lng,
  photoPath: r.photo_path,
  firstDiscovererId: r.first_discoverer,
  firstDiscovererNickname: r.first_discoverer_nickname,
  sighterCount: r.sighter_count,
  createdAt: r.created_at,
});
const toSighting = (r: SightingRow): Sighting => ({
  id: r.id,
  catId: r.cat_id,
  userId: r.user_id,
  lat: r.lat,
  lng: r.lng,
  photoPath: r.photo_path,
  createdAt: r.created_at,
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
});
/** Sunucunun sınır hatasını ekranın tanıdığı kısa koda çevirir. */
const friendly = (msg: string) => new Error(msg.includes('rate_limited') ? 'rate_limited' : msg);

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export class SupabaseStore implements Store {
  readonly mode = 'supabase' as const;
  private sb: SupabaseClient;
  private session: Session | null = null;
  private listeners = new Set<(s: Session) => void>();

  constructor(url: string, anonKey: string) {
    this.sb = createClient(url, anonKey);
  }

  private async toSession(user: User): Promise<Session> {
    const { data } = await this.sb.from('profiles').select('nickname').eq('id', user.id).maybeSingle();
    return {
      userId: user.id,
      isGuest: user.is_anonymous ?? false,
      email: user.email ?? null,
      nickname: (data as { nickname: string | null } | null)?.nickname ?? null,
    };
  }

  async init(): Promise<Session> {
    let { data } = await this.sb.auth.getSession();
    if (!data.session) {
      // Misafir mod: hesap açmadan kedi toplanabilir (Supabase anonim giriş).
      const res = await this.sb.auth.signInAnonymously();
      if (res.error) throw new Error(res.error.message);
      data = { session: res.data.session };
    }
    this.session = await this.toSession(data.session!.user);
    this.sb.auth.onAuthStateChange((_event, s) => {
      if (!s) return;
      // Supabase, onAuthStateChange içinde başka bir Supabase çağrısını beklemeyi önermez.
      setTimeout(async () => {
        this.session = await this.toSession(s.user);
        this.listeners.forEach((l) => l(this.session!));
      }, 0);
    });
    return this.session;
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

  async signInWithEmail(email: string) {
    if (this.session?.isGuest) {
      // Misafir hesabı e-postaya bağlanır, toplanan kartlar korunur.
      const { error } = await this.sb.auth.updateUser({ email }, { emailRedirectTo: this.redirectTo() });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await this.sb.auth.signInWithOtp({ email, options: { emailRedirectTo: this.redirectTo() } });
      if (error) throw new Error(error.message);
    }
  }
  async signInWithGoogle() {
    if (this.session?.isGuest) {
      const { error } = await this.sb.auth.linkIdentity({ provider: 'google', options: { redirectTo: this.redirectTo() } });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await this.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: this.redirectTo() } });
      if (error) throw new Error(error.message);
    }
  }
  async signOut() {
    await this.sb.auth.signOut();
    window.location.reload();
  }
  async setNickname(nickname: string) {
    check(await this.sb.from('profiles').upsert({ id: this.uid, nickname: nickname.trim() }));
    this.session = { ...this.session!, nickname: nickname.trim() };
    this.listeners.forEach((l) => l(this.session!));
  }

  async listCats(): Promise<Cat[]> {
    const rows = check(await this.sb.from('cats_public').select('*').order('created_at', { ascending: false }).limit(2000));
    return (rows as CatRow[]).map(toCat);
  }
  async getCat(id: string) {
    const row = check(await this.sb.from('cats_public').select('*').eq('id', id).maybeSingle());
    return row ? toCat(row as CatRow) : null;
  }
  private async uploadPhoto(photo: Blob): Promise<string> {
    const path = `${this.uid}/${crypto.randomUUID()}.jpg`;
    const { error } = await this.sb.storage.from(BUCKET).upload(path, photo, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error(error.message);
    return path;
  }
  async createCat(input: { name: string; area: string; lat: number; lng: number; photo: Blob }) {
    const p = snapToCell(input);
    const photoPath = await this.uploadPhoto(input.photo);
    const row = check(
      await this.sb
        .from('cats')
        .insert({ name: input.name.trim(), area: input.area.trim(), lat: p.lat, lng: p.lng, photo_path: photoPath })
        .select('id')
        .single(),
    ) as { id: string };
    const sighting = await this.insertSighting(row.id, p.lat, p.lng, photoPath);
    const cat = (await this.getCat(row.id))!;
    return { cat, sighting };
  }
  private async insertSighting(catId: string, lat: number, lng: number, photoPath: string) {
    const r = check(await this.sb.from('sightings').insert({ cat_id: catId, lat, lng, photo_path: photoPath }).select('*').single());
    return toSighting(r as SightingRow);
  }
  async addSighting(input: { catId: string; lat: number; lng: number; photo: Blob }) {
    const p = snapToCell(input);
    const photoPath = await this.uploadPhoto(input.photo);
    return this.insertSighting(input.catId, p.lat, p.lng, photoPath);
  }
  async mySightings() {
    const rows = check(await this.sb.from('sightings').select('*').eq('user_id', this.uid));
    return (rows as SightingRow[]).map(toSighting);
  }
  async myNicknames() {
    const rows = check(await this.sb.from('bonds').select('cat_id, nickname').eq('user_id', this.uid)) as { cat_id: string; nickname: string | null }[];
    return Object.fromEntries(rows.filter((r) => r.nickname).map((r) => [r.cat_id, r.nickname!]));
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
    check(await this.sb.from('comments').delete().eq('id', comment.id).eq('user_id', this.uid));
    if (comment.photoPath) await this.sb.storage.from(COMMENT_BUCKET).remove([comment.photoPath]);
  }
  async setCommentLike(commentId: string, liked: boolean) {
    const q = this.sb.from('comment_likes');
    const res = liked
      ? await q.upsert({ comment_id: commentId, user_id: this.uid }, { onConflict: 'comment_id,user_id', ignoreDuplicates: true })
      : await q.delete().eq('comment_id', commentId).eq('user_id', this.uid);
    if (res.error) throw friendly(res.error.message);
  }
  private socialEnabled: Promise<boolean> | null = null;
  commentSocialEnabled() {
    // 0005 çalıştırılmadıysa kalp ve "Yanıtla" gizlenir; yorumlar eskisi gibi çalışır.
    this.socialEnabled ??= Promise.resolve(this.sb.from('comments_public').select('parent_id,like_count,liked_by_me').limit(0)).then(
      (r) => !r.error,
      () => false,
    );
    return this.socialEnabled;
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
  async photoUrl(path: string) {
    return this.sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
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
}
