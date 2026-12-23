// Popüler kediler ve haritadaki kedi kartı metinleri.
export const popularTr = {
  'popular.comments': '{n} yorum',
  'popular.likes': '{n} beğeni',
  'popular.sightings': '{n} görme',
  'ig.showAll': 'Tüm yorumları gör ({n})',
  'sheet.openPhoto': '{name} fotoğrafını büyüt',
  'sheet.photoAlt': '{name} adlı kedinin fotoğrafı',
  'sheet.around': '{area} civarı',
  'map.near': 'yakınında',
  'sheet.directions': 'Yol tarifi',
  'sheet.directionsHint': 'Yakındaki bilinen bir yere yürüyüş tarifi (kedinin noktası ve adres paylaşılmaz)',
};

export const popularEn: Record<keyof typeof popularTr, string> = {
  'popular.comments': '{n} comments',
  'popular.likes': '{n} likes',
  'popular.sightings': '{n} sightings',
  'ig.showAll': 'View all comments ({n})',
  'sheet.openPhoto': 'Enlarge photo of {name}',
  'sheet.photoAlt': 'Photo of the cat {name}',
  'sheet.around': 'Around {area}',
  'map.near': 'nearby',
  'sheet.directions': 'Directions',
  'sheet.directionsHint': 'Walking directions to a well-known place nearby (the cat’s spot and address are not shared)',
};
