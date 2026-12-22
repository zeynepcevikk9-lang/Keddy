// Fotoğrafta kedi kontrolü (cihazda çalışır) metinleri.
export const catCheckTr = {
  'catCheck.checking': 'Fotoğrafta kedi aranıyor…',
  'catCheck.notCatTitle': 'Bu fotoğrafta kedi göremedik',
  'catCheck.notCatBody': 'Keddy’ye yalnızca sokak kedisi fotoğrafları eklenir; ayak, yemek, insan, eşya ya da manzara fotoğrafları eklenmez. Kediye biraz yaklaşıp yeniden çek.',
  'catCheck.privacy': 'Kontrol telefonunda yapılır, fotoğraf bir yere gönderilmez.',
  'catCheck.unsureTitle': 'Kediyi tam seçemedik',
  'catCheck.unsureBody': 'Kedi uzakta, karanlıkta ya da yarısı görünüyor olabilir. Biraz yaklaşıp yeniden çekersen hemen tanırız.',
  'catCheck.unsureYes': 'Evet, fotoğrafta kedi var',
  'catCheck.claim': 'Fotoğrafta kedi var',
  'catCheck.confirmTitle': 'Fotoğrafta gerçekten kedi var mı?',
  'catCheck.confirmTips': 'Kedi çok küçük ya da karanlıkta kalmış olabilir. En iyisi kediyi karenin ortasına alıp yaklaşarak yeniden çekmek.',
  'catCheck.confirmWarn': 'Kedi olmayan kayıtlar, 3 kişi “Bu bir kedi değil” deyince haritadan kaldırılır.',
  'catCheck.confirmCheck': 'Bu fotoğrafta gerçek bir sokak kedisi var',
  'catCheck.confirmGo': 'Onayla, devam et',
  'catCheck.limit': 'Bugün kedisi seçilemeyen fotoğraflar için onay hakkın doldu. Kediyi yakından yeniden çekmeyi dene.',
};

export const catCheckEn: Record<keyof typeof catCheckTr, string> = {
  'catCheck.checking': 'Looking for a cat in the photo…',
  'catCheck.notCatTitle': 'We couldn’t see a cat in this photo',
  'catCheck.notCatBody': 'Keddy only collects street cat photos, not feet, food, people, things or views. Get a little closer to the cat and retake.',
  'catCheck.privacy': 'The check runs on your phone; the photo is not sent anywhere.',
  'catCheck.unsureTitle': 'We couldn’t quite make out the cat',
  'catCheck.unsureBody': 'The cat may be far away, in the dark or half hidden. Get a little closer and retake, and we’ll recognise it right away.',
  'catCheck.unsureYes': 'Yes, there’s a cat in it',
  'catCheck.claim': 'There is a cat in it',
  'catCheck.confirmTitle': 'Is there really a cat in this photo?',
  'catCheck.confirmTips': 'The cat may be very small or in the dark. Best is to put the cat in the middle of the frame and retake from closer.',
  'catCheck.confirmWarn': 'Entries without a cat are removed from the map once 3 people report “This is not a cat”.',
  'catCheck.confirmCheck': 'There is a real street cat in this photo',
  'catCheck.confirmGo': 'Confirm and continue',
  'catCheck.limit': 'You’ve used today’s confirmations for photos where we couldn’t find a cat. Try retaking the cat from closer.',
};
