// Yeni özelliklerin metinleri ayrı dosyalarda tutulur; i18n.ts bunları sözlüklere katar.
import { clockEn, clockTr } from './clock';
import { notifyEn, notifyTr } from './notify';

export const featureTr = { ...notifyTr, ...clockTr };
export const featureEn: Record<keyof typeof featureTr, string> = { ...notifyEn, ...clockEn };
