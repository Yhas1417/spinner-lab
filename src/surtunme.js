// Yaklaşık kuru kayma sürtünmesi değerleri: malzemenin düz plastik (PS/ABS) üstündeki katsayısı ve zeminin çarpanı.
export const MALZEME = { 'PLA': 0.30, 'ABS': 0.30, 'PETG': 0.30, 'Reçine (SLA)': 0.35, 'Naylon PA12': 0.22, 'POM (Delrin)': 0.15, 'TPU / kauçuk': 0.80,
  'Alüminyum': 0.30, 'Çinko alaşım (zamak)': 0.25, 'Çelik': 0.20, 'Pirinç': 0.25, 'Tungsten': 0.20, 'Polikarbonat': 0.28, 'Seramik': 0.12 };
export const ZEMIN = { 'Plastik (PS/ABS)': 1.0, 'Polikarbonat': 0.95, 'Cam': 0.8, 'Ahşap': 1.3, 'Karton / kağıt': 1.5, 'Masa (laminat)': 1.1 };
export const RULMAN = 0.1; // rulmanlı uç sürtünmeyi 10'da 1'e indirir
export const ucSurtunmesi = (malzeme, zemin, rulman) => (MALZEME[malzeme] ?? 0.3) * (ZEMIN[zemin] ?? 1) * (rulman ? RULMAN : 1);
// İki topacın birbirine sürtünmesi: yüzey katsayılarının geometrik ortalaması.
export const ciftSurtunmesi = (a, b) => Math.sqrt(a * b);
