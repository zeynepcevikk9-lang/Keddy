// Yeni özelliklerin metinleri ayrı dosyalarda tutulur; i18n.ts bunları sözlüklere katar.
import { notifyEn, notifyTr } from './notify';

export const featureTr = { ...notifyTr };
export const featureEn: Record<keyof typeof featureTr, string> = { ...notifyEn };
