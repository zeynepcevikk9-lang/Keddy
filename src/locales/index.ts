// Yeni özelliklerin metinleri ayrı dosyalarda tutulur; i18n.ts bunları sözlüklere katar.
import { clockEn, clockTr } from './clock';
import { commentsEn, commentsTr } from './comments';
import { notifyEn, notifyTr } from './notify';
import { wrappedEn, wrappedTr } from './wrapped';

export const featureTr = { ...notifyTr, ...clockTr, ...commentsTr, ...wrappedTr };
export const featureEn: Record<keyof typeof featureTr, string> = { ...notifyEn, ...clockEn, ...commentsEn, ...wrappedEn };
