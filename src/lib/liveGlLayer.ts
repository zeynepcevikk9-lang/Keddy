import L from 'leaflet';
import { MaplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { ZOOM_MS, zoomEase, zoomFrame } from './zoomPath';

/** Eklentinin kullandığımız iç alanları (tip dosyasında yok). */
type Inner = L.MaplibreGL & {
  _map: L.Map | null;
  _container: HTMLElement;
  _zooming: boolean;
  _zoomLoop?: number;
  _resizeContainer: () => void;
  _update: () => void;
};
type LayerClass = { extend: (props: object) => new (options: L.LeafletMaplibreGLOptions) => L.MaplibreGL; prototype: { onRemove: (map: L.Map) => void } };

const Base = MaplibreGL as unknown as LayerClass;

/**
 * Eklenti, zum geçişinde çizilmiş haritayı resim gibi büyütüp küçültüyordu: uzaklaşırken harita ortada
 * küçülüyor, çevresi boş kalıyordu. Burada harita her karede gerçekten yeniden çizilir, ekran hep dolu kalır.
 */
export const LiveGlLayer = Base.extend({
  onRemove(this: Inner, map: L.Map) {
    if (this._zoomLoop) cancelAnimationFrame(this._zoomLoop);
    this._zoomLoop = 0;
    Base.prototype.onRemove.call(this, map);
  },

  _animateZoom(this: Inner, e: L.ZoomAnimEvent) {
    const map = this._map;
    if (!map) return;
    const gl = this.getMaplibreMap();
    // zoomanim gelirken harita hâlâ eski yerindedir.
    const z = map.getZoom();
    const from = map.project(map.getCenter(), z);
    const to = map.project(e.center, z);
    const scale = map.getZoomScale(e.zoom, z);
    const start = Number(document.timeline?.currentTime ?? performance.now());
    // İşaretler CSS geçişiyle kayar ve yavaş cihazda geç başlayabilir: saat olarak o geçişin kendisi okunur.
    const proxy = (map as unknown as { _proxy: HTMLElement })._proxy;
    let css: Animation | undefined;
    if (this._zoomLoop) cancelAnimationFrame(this._zoomLoop);
    const step = (now: number) => {
      css ??= proxy.getAnimations?.()[0];
      const t = (css && css.playState !== 'finished' && css.playState !== 'idle' ? Number(css.currentTime ?? 0) : now - start) / ZOOM_MS;
      const p = zoomFrame(from, to, scale, zoomEase(t));
      const c = map.unproject([p.x, p.y], z);
      gl.jumpTo({ center: [c.lng, c.lat], zoom: z + Math.log2(p.scale) - 1 });
      this._zoomLoop = t < 1 ? requestAnimationFrame(step) : 0;
    };
    this._zoomLoop = requestAnimationFrame(step);
  },

  _zoomEnd(this: Inner) {
    if (this._zoomLoop) cancelAnimationFrame(this._zoomLoop);
    this._zoomLoop = 0;
    this._zooming = false;
    this._update();
  },

  /** Zum geçişi bitince ve harita alanının boyu değişince. Bir kare sonra harita kapanmış olabilir. */
  _transitionEnd(this: Inner) {
    requestAnimationFrame(() => {
      if (!this._map) return;
      this._resizeContainer();
      if (!this._zoomLoop) this._update();
    });
  },
});
