// Küçük ses ve titreşimler: deklanşör çıtı ve yeni kart açılırken kısa bir miyav.
// Sesler Web Audio ile cihazda üretilir (indirilen ses dosyası yok). Profil'deki "Ses ve titreşim"
// kapalıysa ya da "Animasyonları azalt" açıksa hiçbiri çalışmaz.
import { isCalm } from './motion';

const KEY = 'keddy.sound';

export function soundPref(): boolean {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
}

export function setSoundPref(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* gizli sekme: tercih saklanamaz */
  }
}

export function feelOn(): boolean {
  return soundPref() && !isCalm();
}

export function buzz(pattern: number | number[]) {
  if (!feelOn() || navigator.userActivation?.hasBeenActive === false) return;
  navigator.vibrate?.(pattern);
}

let ctx: AudioContext | null = null;

/** Tarayıcı sese ancak bir dokunuşla izin verir: düğmeye basınca çağrılır, sonraki sesler böylece çalar. */
export function primeSound() {
  if (!feelOn() || typeof AudioContext === 'undefined') return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  } catch {
    ctx = null; // ses aygıtı yok: sessiz devam
  }
}

/** Kendiliğinden gelen sesler için: ses izni yoksa ya da geç gelirse hiç çalmaz (sonraki dokunuşta birikip patlamaz). */
async function playSoon(sound: (c: BaseAudioContext, at: number) => void) {
  if (!feelOn() || !navigator.userActivation?.hasBeenActive) return;
  const asked = performance.now();
  primeSound();
  await ctx?.resume().catch(() => {});
  if (performance.now() - asked < 250) play(sound);
}

function play(sound: (c: BaseAudioContext, at: number) => void) {
  if (!feelOn() || ctx?.state !== 'running') return;
  sound(ctx, ctx.currentTime + 0.01);
}

/** Deklanşör: arka arkaya iki çok kısa, yumuşak çıt. */
export function shutterSound(c: BaseAudioContext, at: number) {
  const len = Math.round(c.sampleRate * 0.03);
  const noise = c.createBuffer(1, len, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4;
  for (const [delay, freq, vol] of [[0, 2600, 0.3], [0.07, 1700, 0.22]]) {
    const src = c.createBufferSource();
    src.buffer = noise;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = freq;
    band.Q.value = 0.9;
    const gain = c.createGain();
    gain.gain.value = vol;
    src.connect(band).connect(gain).connect(c.destination);
    src.start(at + delay);
  }
}

/** Miyav: perdesi yükselip inen ses, ağzın "mi-ya-uv" açılışını izleyen üç süzgeçten geçer. */
export function meowSound(c: BaseAudioContext, at: number, vol = 1) {
  const DUR = 0.62;
  const curve = (p: AudioParam, points: [number, number][]) => {
    p.setValueAtTime(points[0][1], at);
    for (const [t, v] of points.slice(1)) p.linearRampToValueAtTime(v, at + t * DUR);
  };
  const voice = c.createOscillator();
  voice.type = 'sawtooth';
  curve(voice.frequency, [[0, 480], [0.22, 690], [0.5, 640], [1, 400]]);
  const out = c.createGain();
  curve(out.gain, [[0, 0], [0.12, 0.2 * vol], [0.4, 0.33 * vol], [0.7, 0.18 * vol], [1, 0]]);
  const formants: [[number, number][], number, number][] = [
    [[[0, 480], [0.4, 1050], [1, 520]], 5, 1],
    [[[0, 2300], [0.4, 1750], [1, 950]], 7, 0.55],
    [[[0, 3300], [1, 2800]], 8, 0.18],
  ];
  for (const [path, q, vol] of formants) {
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = q;
    curve(band.frequency, path);
    const gain = c.createGain();
    gain.gain.value = vol;
    voice.connect(band).connect(gain).connect(out);
  }
  out.connect(c.destination);
  voice.start(at);
  voice.stop(at + DUR + 0.02);
}

/** Patiyle cama vurma: çok kısa, kısık bir "tık". */
export function knockSound(c: BaseAudioContext, at: number) {
  const osc = c.createOscillator();
  osc.frequency.setValueAtTime(1150, at);
  osc.frequency.exponentialRampToValueAtTime(620, at + 0.05);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.07, at);
  gain.gain.exponentialRampToValueAtTime(0.0005, at + 0.08);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + 0.09);
}

export function feelKnock() {
  void playSoon(knockSound);
}

/** Uğrayan kediye dokunuldu: yeni karttakinden kısık bir miyav. */
export function feelVisitMeow() {
  void playSoon((c, at) => meowSound(c, at, 0.4));
  buzz(12);
}

/** Fotoğraf çekildi. */
export function feelShutter() {
  play(shutterSound);
  buzz(15);
}

/** Yeni kart yüzünü döndü. */
export function feelCard() {
  play(meowSound);
  buzz([18, 60, 30]);
}
