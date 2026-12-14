export type Cat = {
  id: string;
  name: string;
  area: string;
  lat: number; // yaklaşık (hücre merkezi)
  lng: number;
  photoPath: string | null; // ortak (resmî) fotoğraf; ilk sürümde ilk keşfedenin fotoğrafı
  firstDiscovererId: string | null;
  firstDiscovererNickname: string | null;
  sighterCount: number; // >= 2 ise "doğrulandı"
  createdAt: string;
};

export type Sighting = {
  id: string;
  catId: string;
  userId: string;
  lat: number;
  lng: number;
  photoPath: string | null; // kullanıcının kendi fotoğrafı
  createdAt: string;
};

export const STATUS_TAGS = ['here_now', 'looks_hungry', 'fed_today', 'looks_healthy'] as const;
export type StatusTag = (typeof STATUS_TAGS)[number];

export type Comment = {
  id: string;
  catId: string;
  userId: string;
  authorNickname: string | null;
  body: string;
  tags: StatusTag[];
  createdAt: string;
  photoPath: string | null; // gizli depodaki yorum fotoğrafı (0004_comment_photos.sql)
  parentId: string | null; // yanıtsa ana yorumun kimliği (0005_comment_likes_replies.sql)
  likeCount: number;
  likedByMe: boolean;
};

export type Session = {
  userId: string;
  isGuest: boolean; // hesap açmamış (anonim) kullanıcı
  email: string | null; // gerçek e-posta (kullanıcı adıyla açılan hesaplarda null)
  username: string | null; // benzersiz kullanıcı adı (@ olmadan)
  nickname: string | null;
  googleLinked: boolean; // şifre unutulursa yedek giriş yolu
};

export interface Store {
  readonly mode: 'local' | 'supabase';
  init(): Promise<Session>;
  onSessionChange(cb: (s: Session) => void): () => void;
  usernameAvailable(username: string): Promise<boolean>;
  /** Misafir hesabı kullanıcı adı + şifreyle kalıcı hesaba çevirir (toplanan kartlar korunur). */
  registerWithUsername(username: string, password: string): Promise<void>;
  signInWithUsername(username: string, password: string): Promise<void>;
  signInWithEmail(email: string): Promise<void>;
  /** Misafirse Google'la giriş yapar; hesabı varsa Google'ı kurtarma yolu olarak bağlar. */
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  setNickname(nickname: string): Promise<void>;

  listCats(): Promise<Cat[]>;
  getCat(id: string): Promise<Cat | null>;
  createCat(input: { name: string; area: string; lat: number; lng: number; photo: Blob }): Promise<{ cat: Cat; sighting: Sighting }>;
  addSighting(input: { catId: string; lat: number; lng: number; photo: Blob }): Promise<Sighting>;
  mySightings(): Promise<Sighting[]>;

  myNicknames(): Promise<Record<string, string>>;
  setCatNickname(catId: string, nickname: string): Promise<void>;

  canComment(): boolean;
  listComments(catId: string): Promise<Comment[]>;
  /** parentId verilirse yanıt olarak eklenir (tek seviye). Sınır aşılırsa Error('rate_limited'). */
  addComment(catId: string, body: string, tags: StatusTag[], photo?: Blob | null, parentId?: string | null): Promise<void>;
  /** Herkes yalnızca kendi yorumunu siler; ana yorum silinince yanıtları da silinir. */
  deleteComment(comment: Comment): Promise<void>;
  /** Kalp: bir kişi bir yorumu bir kez beğenir. */
  setCommentLike(commentId: string, liked: boolean): Promise<void>;
  /** Sunucuda beğeni ve yanıt desteği (migration 0005) var mı? */
  commentSocialEnabled(): Promise<boolean>;
  /** Sunucuda fotoğraflı yorum desteği (migration 0003) var mı? */
  commentPhotosEnabled(): Promise<boolean>;
  /** Yorum fotoğrafı için kısa ömürlü imzalı bağlantı. */
  commentPhotoUrl(path: string): Promise<string>;

  photoUrl(path: string): Promise<string>;

  /** Kedi saati: kedi → 24 saatlik görme sayıları (İstanbul saati). Sunucu desteklemiyorsa boş döner. */
  catHours(): Promise<Record<string, number[]>>;
}
