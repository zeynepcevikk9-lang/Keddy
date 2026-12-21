// Fotoğrafta kedi kontrolü (cihazda çalışır) metinleri.
export const catCheckTr = {
  'catCheck.checking': 'Fotoğrafta kedi aranıyor…',
  'catCheck.notCatTitle': 'Bu fotoğrafta kedi göremedim',
  'catCheck.notCatBody': 'Kediyi biraz daha yakından ve net çekmeyi dene. Kontrol telefonunda yapılır, fotoğraf bir yere gönderilmez. Bazen yanılabilir: fotoğrafta gerçekten kedi varsa devam edebilirsin.',
  'catCheck.override': 'Bu bir kedi, devam et',
};

export const catCheckEn: Record<keyof typeof catCheckTr, string> = {
  'catCheck.checking': 'Looking for a cat in the photo…',
  'catCheck.notCatTitle': 'I couldn’t see a cat in this photo',
  'catCheck.notCatBody': 'Try a closer, sharper shot of the cat. The check runs on your phone and the photo is not sent anywhere. It can be wrong: if there really is a cat in the photo, you can continue.',
  'catCheck.override': 'It’s a cat, continue',
};
