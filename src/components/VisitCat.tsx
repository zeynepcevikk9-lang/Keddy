// Ara sıra uğrayan kedi: alt menünün arkasından çıkar, cama vurur, ip yumağıyla oynar ya da esner, sonra gider.
// Yalnızca zamanlama burada; çizim ve hareket (VisitCatScene) ilk ziyarette iner, açılışı yavaşlatmaz.
import { type ComponentType, useEffect, useRef, useState } from 'react';
import { isCalm } from '../lib/motion';
import { loadVisits, logVisit, nextScene, saveVisits, visitDue, visitRoute, type VisitScene } from '../lib/visitCat';

const TICK_MS = 2000;
/** Bunlardan biri ekrandaysa kullanıcı bir işin ortasındadır: kedi gelmez, geldiyse çekilir. */
const BUSY = '#intro, [aria-modal="true"], .gate-open, .sheet, .is-searching, .toast, .map-toast, .update-banner, .notify-banner, .offline-banner, .mg-cover, .acc-edit';

function busy(): boolean {
  if (document.visibilityState !== 'visible' || isCalm()) return true;
  return !!document.activeElement?.matches('input, textarea, select, [contenteditable="true"]') || !!document.querySelector(BUSY);
}

type SceneView = ComponentType<{ scene: VisitScene; onDone: () => void }>;

export function VisitCat({ route }: { route: string }) {
  const [visit, setVisit] = useState<{ scene: VisitScene; View: SceneView } | null>(null);
  const allowed = visitRoute(route);
  const allowedRef = useRef(allowed);
  allowedRef.current = allowed;
  const showing = useRef(false);
  showing.current = !!visit;

  useEffect(() => {
    let openMs = 0;
    let touched = Date.now();
    let loading = false;
    let gone = false;
    const touch = () => { touched = Date.now(); };
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'wheel'] as const;
    const opts = { capture: true, passive: true };
    for (const e of events) window.addEventListener(e, touch, opts);
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      openMs += TICK_MS;
      if (showing.current || loading || !allowedRef.current) return;
      const log = loadVisits();
      if (!visitDue(log, Date.now(), openMs, Date.now() - touched) || busy()) return;
      loading = true;
      import('./VisitCatScene')
        .then(({ VisitCatScene }) => {
          const now = Date.now();
          // Çizim inerken kullanıcı bir şeye başlamış ya da başka sekmede kedi çıkmış olabilir.
          const fresh = loadVisits();
          if (gone || !allowedRef.current || busy() || !visitDue(fresh, now, openMs, now - touched)) return;
          const scene = nextScene(fresh.scene);
          if (saveVisits(logVisit(fresh, now, scene))) setVisit({ scene, View: VisitCatScene });
        })
        .catch(() => {}) // bağlantı yok: bir dahaki sefere
        .finally(() => { loading = false; });
    }, TICK_MS);
    return () => {
      gone = true;
      window.clearInterval(id);
      for (const e of events) window.removeEventListener(e, touch, opts);
    };
  }, []);

  useEffect(() => {
    if (!visit) return;
    if (!allowed) {
      setVisit(null);
      return;
    }
    const id = window.setInterval(() => busy() && setVisit(null), 250);
    return () => window.clearInterval(id);
  }, [visit, allowed]);

  return visit && allowed ? <visit.View scene={visit.scene} onDone={() => setVisit(null)} /> : null;
}
