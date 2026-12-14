// Haritada yalnızca ilçe adları ve büyük su adları gösterilir (mahalle adları yok).
// Konumlar etiketin duracağı yaklaşık noktadır (ilçenin bilinen merkezi), sınır değildir.
export type MapLabel = { name: string; lat: number; lng: number; kind: 'district' | 'water'; en?: string };

export const MAP_LABELS: MapLabel[] = [
  { name: 'Fatih', lat: 41.0155, lng: 28.9445, kind: 'district' },
  { name: 'Beyoğlu', lat: 41.0365, lng: 28.9725, kind: 'district' },
  { name: 'Beşiktaş', lat: 41.0525, lng: 29.0085, kind: 'district' },
  { name: 'Şişli', lat: 41.0615, lng: 28.9875, kind: 'district' },
  { name: 'Kağıthane', lat: 41.0815, lng: 28.9725, kind: 'district' },
  { name: 'Eyüpsultan', lat: 41.0505, lng: 28.9295, kind: 'district' },
  { name: 'Zeytinburnu', lat: 40.9925, lng: 28.9045, kind: 'district' },
  { name: 'Bayrampaşa', lat: 41.0415, lng: 28.9045, kind: 'district' },
  { name: 'Bakırköy', lat: 40.9795, lng: 28.8725, kind: 'district' },
  { name: 'Sarıyer', lat: 41.1665, lng: 29.0505, kind: 'district' },
  { name: 'Üsküdar', lat: 41.0255, lng: 29.0365, kind: 'district' },
  { name: 'Kadıköy', lat: 40.9905, lng: 29.0405, kind: 'district' },
  { name: 'Ataşehir', lat: 40.9925, lng: 29.1135, kind: 'district' },
  { name: 'Ümraniye', lat: 41.0225, lng: 29.1135, kind: 'district' },
  { name: 'Beykoz', lat: 41.1335, lng: 29.0965, kind: 'district' },
  { name: 'Maltepe', lat: 40.9355, lng: 29.1305, kind: 'district' },
  { name: 'Boğaziçi', en: 'Bosphorus', lat: 41.0655, lng: 29.0445, kind: 'water' },
  { name: 'Haliç', en: 'Golden Horn', lat: 41.0335, lng: 28.9585, kind: 'water' },
  { name: 'Marmara Denizi', en: 'Sea of Marmara', lat: 40.9655, lng: 28.9805, kind: 'water' },
];
