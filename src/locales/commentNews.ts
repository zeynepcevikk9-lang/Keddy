export const commentNewsTr = {
  'cnews.reply': '{who} yorumuna yanıt verdi',
  'cnews.like': '{who} yorumunu beğendi',
  'cnews.replies': 'Yorumlarına {n} yanıt geldi',
  'cnews.likes': 'Yorumların {n} beğeni aldı',
  'cnews.both': 'Yorumlarına yeni yanıt ({r}) ve beğeni ({l}) geldi',
  'cnews.onCat': 'Kedi: {name}',
  'cnews.onCats': 'Kedi: {name} ve {n} kedi daha',
};

export const commentNewsEn: Record<keyof typeof commentNewsTr, string> = {
  'cnews.reply': '{who} replied to your comment',
  'cnews.like': '{who} liked your comment',
  'cnews.replies': 'Your comments got {n} replies',
  'cnews.likes': 'Your comments got {n} likes',
  'cnews.both': 'New replies ({r}) and likes ({l}) on your comments',
  'cnews.onCat': 'Cat: {name}',
  'cnews.onCats': 'Cat: {name} and {n} more',
};
