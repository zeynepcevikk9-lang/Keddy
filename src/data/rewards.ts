// Gerçek dünya ödülleri (yer tutucu).
// Altın rozetli semtlerde anlaşmalı bir kafede kahve verilmesi planlanıyor.
// Anlaşma yapıldıkça buraya eklenecek; anahtar normalize edilmiş semt adı (ör. 'kadıköy').
// Liste boşken arayüz ödülü "Yakında" olarak gösterir ve hiçbir söz vermez.
export type PartnerReward = { cafe: string; note?: string };

export const PARTNER_REWARDS: Record<string, PartnerReward> = {};
