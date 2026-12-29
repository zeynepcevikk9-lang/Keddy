import type { CommentEvent } from '../lib/commentNews';
import type { Coat } from '../lib/matching';
import type { MomentId } from '../lib/moments';
import type { CatNames, NameEvent, NameStats } from '../lib/catNames';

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
  coat?: Coat | null; // renk/desen etiketi (0005_cat_matching.sql); bilinmiyorsa null
};

export type ReportKind = 'duplicate' | 'not_a_cat' | 'inappropriate';
export type ReportResult = 'recorded' | 'merged' | 'hidden';
/** deleted: kedi tamamen silindi. left: başkaları da biliyor, kedi kaldı; benim fotoğrafım ve adım kalktı. */
export type DeleteCatResult = 'deleted' | 'left';

export type Sighting = {
  id: string;
  catId: string;
  userId: string;
  lat: number;
  lng: number;
  photoPath: string | null; // kullanıcının kendi fotoğrafı
  createdAt: string;
  /** Yakalarken seçilen kedi anı (0010_district_postcards.sql); seçilmediyse null. */
  moment: MomentId | null;
  /** Görmenin ilçesi (sunucu yazar; yoksa istemci aynı çapalardan hesaplar). */
  district: string | null;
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
  parentId: string | null; // yanıtsa ana yorumun kimliği (0006_comment_likes_replies.sql)
  likeCount: number;
  likedByMe: boolean;
  hidden?: boolean; // gizlenmiş (0017_comment_filter.sql); yalnızca yazana gelir
};

export type AuthRedirect = 'none' | 'recovery' | 'expired';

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
  /** Açık oturum varsa onu, yoksa null döner (null: açılışta giriş/kayıt ekranı gösterilir). */
  init(): Promise<Session | null>;
  onSessionChange(cb: (s: Session) => void): () => void;
  /** Şifre sıfırlama bağlantısıyla mı açıldık? ('recovery': yeni şifre ekranı, 'expired': bağlantı geçersiz) */
  readonly authRedirect: AuthRedirect;
  /** Hesap açmadan göz at: misafir (anonim) oturum açar. Zaten oturum varsa bir şey yapmaz. */
  continueAsGuest(): Promise<void>;
  usernameAvailable(username: string): Promise<boolean>;
  /** Kullanıcı adı + e-posta + şifreyle hesap açar. Misafirse aynı kimlik kalıcı olur, kartlar korunur.
   *  'checkEmail': sunucu e-posta onayı istiyor, kullanıcı gelen kutusuna bakmalı. */
  register(username: string, email: string, password: string): Promise<'ok' | 'checkEmail'>;
  /** Kullanıcı adı VEYA e-posta + şifreyle giriş. */
  signIn(login: string, password: string): Promise<void>;
  /** E-postaya şifre sıfırlama bağlantısı gönderir (adres kayıtlı olmasa da aynı yanıt döner). */
  requestPasswordReset(email: string): Promise<void>;
  /** Giriş yapmış kullanıcının (ya da sıfırlama bağlantısıyla gelenin) şifresini değiştirir. */
  updatePassword(password: string): Promise<void>;
  /** Hesaba gerçek e-posta ekler ya da değiştirir. */
  setEmail(email: string): Promise<'ok' | 'checkEmail'>;
  /** Misafirse Google'la giriş yapar; hesabı varsa Google'ı kurtarma yolu olarak bağlar. */
  signInWithGoogle(): Promise<void>;
  /** Google girişi sunucuda açık mı? (Supabase Authentication › Providers › Google). Kapalıysa düğme gizlenir. */
  googleEnabled(): Promise<boolean>;
  signOut(): Promise<void>;
  /** Hesabı ve bu kişinin bütün verisini (görmeler, fotoğraflar, yorumlar) kalıcı olarak siler, sonra sayfayı yeniler.
   *  Sunucuda migration 0009 yoksa 'notReady' kodlu UserError verir ve hiçbir şey silmez. */
  deleteAccount(): Promise<void>;
  setNickname(nickname: string): Promise<void>;

  listCats(): Promise<Cat[]>;
  /** Bu cihazda duran son kopya (varsa): ağ beklenirken kediler hemen görünsün. */
  lastKnown?(): { cats: Cat[]; sightings: Sighting[]; nicknames: Record<string, string> } | null;
  getCat(id: string): Promise<Cat | null>;
  /** Bir noktanın çevresindeki bütün kediler (listCats sınırından bağımsız; "Bu kedi mi?" için). */
  nearbyCats(p: { lat: number; lng: number }, radiusM: number): Promise<Cat[]>;
  /** Oturum anahtarı gerçekten bu kullanıcının mı? (Çevrimdışı açılışta son bilinen oturumla başlanır.) */
  canUpload(): Promise<boolean>;
  /** key: kaydın önceden belirlenmiş kimliği (uuid). Aynı key ile yeniden denemek ikinci kayıt oluşturmaz.
   *  galleryHidden: fotoğraf galeride gizli başlar (kedi kontrolü "kedi yok" deyip kişi yine de devam ettiyse). */
  createCat(input: { key?: string; name: string; area: string; lat: number; lng: number; photo: Blob; coat?: Coat | null; moment?: MomentId | null; galleryHidden?: boolean }): Promise<{ cat: Pick<Cat, 'id'>; sighting: Sighting }>;
  addSighting(input: { key?: string; catId: string; lat: number; lng: number; photo: Blob; moment?: MomentId | null; galleryHidden?: boolean }): Promise<Sighting>;
  /** Kedi anı ve ilçe kartpostalları sunucuda var mı? (migration 0010). Yoksa an seçici gizlenir. */
  postcardsEnabled(): Promise<boolean>;
  mySightings(): Promise<Sighting[]>;

  /** Renk etiketi ve "yanlış / çift kayıt" bildirimi sunucuda var mı? (migration 0005) */
  matchingEnabled(): Promise<boolean>;
  setCatCoat(catId: string, coat: Coat): Promise<void>;
  /** Bildirim. Çift kayıtta yeni kayıt her zaman eskisine katılır. */
  reportCat(catId: string, kind: ReportKind, duplicateOf?: string): Promise<ReportResult>;
  /** İlk ekleyen kendi kedisini silebilir mi: sunucuda 0023_delete_own_cat.sql var mı? Yoksa düğme gizlenir. */
  catDeleteEnabled(): Promise<boolean>;
  /** İlk eklediğim kediyi siler (0023). Kurallar tutmazsa "keddy:<kod>" hatası. */
  deleteCat(catId: string): Promise<DeleteCatResult>;

  /** Birleşmiş bir kedinin güncel kimliği; kedi yoksa ya da gizlendiyse null. */
  resolveCatId(id: string): Promise<string | null>;

  /** İsim geçmişi ve (giriş yapmışsa) isim değiştirme durumu (0016_cat_renames.sql). Sunucuda yoksa null: bölüm gizlenir. */
  catNames(catId: string): Promise<CatNames | null>;
  /** Kediye yeni isim verir; temizlenmiş ismi döner. Kurallar tutmazsa "keddy:<kod>" hatası. */
  renameCat(catId: string, name: string): Promise<string>;
  /** `since` sonrasında başkalarının değiştirdiği, benim verdiğim isimler. */
  myNameEvents(since: string): Promise<NameEvent[]>;
  /** Yorumlarıma gelen beğeni ve yanıtlar, en yeni önce. Sunucuda yoksa (migration 0022) boş liste. */
  myCommentEvents(since: string): Promise<CommentEvent[]>;
  /** Kaç kedinin ismini taşıyorum ("İsim kralı" rozeti). Sunucuda yoksa null. */
  myNameStats(): Promise<NameStats | null>;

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
  /** Başkasının yorumunu bildirir (hesap gerekir); 3 farklı kişide yorum gizlenir. */
  reportComment(commentId: string): Promise<'recorded' | 'hidden'>;
  /** Yorum bildirme sunucuda var mı (0017_comment_filter.sql)? */
  commentReportsEnabled(): Promise<boolean>;
  /** Sunucuda beğeni ve yanıt desteği (migration 0006) var mı? */
  commentSocialEnabled(): Promise<boolean>;
  /** Yorumlar kediyi görmemiş hesaplı kişilere de açık mı (migration 0011)? */
  commentsOpen(): Promise<boolean>;
  /** Sunucuda fotoğraflı yorum desteği (migration 0003) var mı? */
  commentPhotosEnabled(): Promise<boolean>;
  /** Yorum fotoğrafı için kısa ömürlü imzalı bağlantı. */
  commentPhotoUrl(path: string): Promise<string>;

  /** `small`: kartlar ve rozetler için küçük kopya (yoksa asıl fotoğraf). */
  photoUrl(path: string, small?: boolean): Promise<string>;

  /** Kedinin galerisi: onu görenlerin fotoğrafları, kapak önce (0015_cat_gallery.sql).
   *  Sunucuda galeri yoksa null döner (uygulama yalnızca kapağı gösterir). */
  catGallery(catId: string): Promise<import('../lib/gallery').GalleryPhoto[] | null>;
  /** Kendi fotoğrafını galeride gizler ya da yeniden gösterir. */
  setPhotoHidden(sightingId: string, hidden: boolean): Promise<void>;
  /** Başkasının fotoğrafını bildirir (hesap gerekir); 3 farklı kişide galeriden kalkar. */
  reportPhoto(sightingId: string): Promise<'recorded' | 'hidden'>;

  /** Kedi saati: kedi → 24 saatlik görme sayıları (İstanbul saati). Sunucu desteklemiyorsa boş döner. */
  catHours(): Promise<Record<string, number[]>>;

  /** Son `days` günün en popüler kedileri (yorum, beğeni, görme; 0012_popular_cats.sql).
   *  Sunucuda fonksiyon yoksa null döner (bölümler gizlenir). */
  popularCats(days: number, limit: number): Promise<import('../lib/popular').PopularCat[] | null>;

  /** Son 24 saatte başkalarının gördüğü kediler, kaba zamanla (0018_recent_activity.sql). Yoksa boş. */
  recentActivity(): Promise<import('../lib/liveFeed').RecentSighting[]>;

  /** Haftanın kedi kaşifi (0020_week_board.sql). Yoksa ya da yerel moddaysa null: bölüm gizlenir. */
  weekBoard(): Promise<import('../lib/weekBoard').WeekBoard | null>;
  /** Sıralamaya katıl / çık. Adı uygun değilse Error('bad_username'). */
  setBoardMember(on: boolean): Promise<void>;

  /** Kedi takibi sunucuda var mı (0014_cat_follows.sql)? Yoksa takip düğmesi gizlenir. */
  followsEnabled(): Promise<boolean>;
  /** Takip ettiğin kediler ve haberleri (başkası yeniden gördü mü). Desteklenmiyorsa boş. */
  myFollows(): Promise<import('../lib/follows').FollowedCat[]>;
  /** Takip et / bırak. Sınır (200) aşılırsa Error('follow_limit'), kayıt kaldırıldıysa Error('cat_gone'). */
  setFollow(catId: string, on: boolean): Promise<void>;
  /** Kedinin haberlerine bakıldı: "yeni" sayısı sıfırlanır. */
  ackFollow(catId: string): Promise<void>;
}
