// Yeni özelliklerin metinleri ayrı dosyalarda tutulur; i18n.ts bunları sözlüklere katar.
import { catchRewardEn, catchRewardTr } from './catchReward';
import { authEn, authTr } from './auth';
import { catCheckEn, catCheckTr } from './catCheck';
import { cardsEn, cardsTr } from './cards';
import { clockEn, clockTr } from './clock';
import { commentsEn, commentsTr } from './comments';
import { commentNewsEn, commentNewsTr } from './commentNews';
import { exploreEn, exploreTr } from './explore';
import { galleryEn, galleryTr } from './gallery';
import { followEn, followTr } from './follow';
import { homeEn, homeTr } from './home';
import { legalEn, legalTr } from './legal';
import { levelsEn, levelsTr } from './levels';
import { liveEn, liveTr } from './live';
import { locationEn, locationTr } from './location';
import { mapSearchEn, mapSearchTr } from './mapSearch';
import { matchingEn, matchingTr } from './matching';
import { notifyEn, notifyTr } from './notify';
import { namesEn, namesTr } from './names';
import { popularEn, popularTr } from './popular';
import { pwaEn, pwaTr } from './pwa';
import { momentsEn, momentsTr } from './moments';
import { stickerEn, stickerTr } from './sticker';
import { weekEn, weekTr } from './week';
import { wrappedEn, wrappedTr } from './wrapped';

export const featureTr = { ...notifyTr, ...clockTr, ...commentsTr, ...commentNewsTr, ...wrappedTr, ...matchingTr, ...locationTr, ...exploreTr, ...authTr, ...levelsTr, ...legalTr, ...momentsTr, ...cardsTr, ...mapSearchTr, ...catCheckTr, ...popularTr, ...galleryTr, ...followTr, ...namesTr, ...weekTr, ...liveTr, ...catchRewardTr, ...homeTr, ...pwaTr, ...stickerTr };
export const featureEn: Record<keyof typeof featureTr, string> = { ...notifyEn, ...clockEn, ...commentsEn, ...commentNewsEn, ...wrappedEn, ...matchingEn, ...locationEn, ...exploreEn, ...authEn, ...levelsEn, ...legalEn, ...momentsEn, ...cardsEn, ...mapSearchEn, ...catCheckEn, ...popularEn, ...galleryEn, ...followEn, ...namesEn, ...weekEn, ...liveEn, ...catchRewardEn, ...homeEn, ...pwaEn, ...stickerEn };
