// Yeni özelliklerin metinleri ayrı dosyalarda tutulur; i18n.ts bunları sözlüklere katar.
import { authEn, authTr } from './auth';
import { clockEn, clockTr } from './clock';
import { commentsEn, commentsTr } from './comments';
import { exploreEn, exploreTr } from './explore';
import { locationEn, locationTr } from './location';
import { matchingEn, matchingTr } from './matching';
import { notifyEn, notifyTr } from './notify';
import { wrappedEn, wrappedTr } from './wrapped';

export const featureTr = { ...notifyTr, ...clockTr, ...commentsTr, ...wrappedTr, ...matchingTr, ...locationTr, ...exploreTr, ...authTr };
export const featureEn: Record<keyof typeof featureTr, string> = { ...notifyEn, ...clockEn, ...commentsEn, ...wrappedEn, ...matchingEn, ...locationEn, ...exploreEn, ...authEn };
