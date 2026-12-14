// Yorum fotoğrafı: tür ve boyut sınırları, küçültme.
// Sunucu deposu yalnızca JPEG/WebP ve en çok 1 MB kabul eder (0003_comment_photos.sql);
// tarayıcı fotoğrafı yeniden kodladığı için EXIF/GPS bilgisi de silinir.
import { canvasToBlob, loadImage } from './image';

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
export const MAX_INPUT_BYTES = 15 * 1024 * 1024; // telefondan gelen ham fotoğraf
export const MAX_UPLOAD_BYTES = 1024 * 1024; // depo sınırı
export const MAX_SIDE = 1280;

export type PhotoError = 'type' | 'tooBig' | 'decode' | 'stillTooBig';

export class CommentPhotoError extends Error {
  constructor(readonly code: PhotoError) {
    super(code);
  }
}

/** Seçilen dosyayı açmadan önce hızlı kontrol. Bazı telefonlar türü boş bildirir; o zaman uzantıya bakılır. */
export function validateInput(file: { type: string; size: number; name?: string }): PhotoError | null {
  const type = file.type || guessType(file.name ?? '');
  if (!ACCEPTED_TYPES.includes(type)) return 'type';
  if (file.size > MAX_INPUT_BYTES) return 'tooBig';
  return null;
}

function guessType(name: string): string {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  return ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' } as Record<string, string>)[ext] ?? '';
}

/** Küçültme adımları: önce 1280 px / 0.82, sığmazsa giderek küçült. */
export const ENCODE_STEPS: { side: number; quality: number }[] = [
  { side: MAX_SIDE, quality: 0.82 },
  { side: 1080, quality: 0.72 },
  { side: 860, quality: 0.65 },
];

export async function prepareCommentPhoto(file: File): Promise<Blob> {
  const bad = validateInput(file);
  if (bad) throw new CommentPhotoError(bad);
  let img: HTMLImageElement;
  try {
    img = await loadImage(file);
  } catch {
    throw new CommentPhotoError('decode'); // ör. HEIC'i açamayan tarayıcı
  }
  for (const step of ENCODE_STEPS) {
    const scale = Math.min(1, step.side / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const blob = await canvasToBlob(c, 'image/jpeg', step.quality);
    if (blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  throw new CommentPhotoError('stillTooBig');
}
