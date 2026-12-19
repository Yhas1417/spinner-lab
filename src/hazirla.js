import fs from 'node:fs'; import path from 'node:path';
import { stlOku, kutleOzellikleri, katmanlar, yerAcisi, ucYaricapi, UC_DERINLIK } from './stl.js';
import { MALZEME, ZEMIN, ucSurtunmesi } from './surtunme.js';
import { TAU } from './fizik.js';

const sayi = (x, ad, min = 0) => { if (typeof x !== 'number' || !(x >= min)) throw new Error(`ayar.json: ${ad} geçersiz (${x})`); return x; };

const sec = (x, tablo, ad) => { if (!Object.hasOwn(tablo, x)) throw new Error(`ayar.json: ${ad} "${x}" bilinmiyor. Seçenekler: ${Object.keys(tablo).join(', ')}`); return x; };
export function ayarOku(dosya) {
  const j = JSON.parse(fs.readFileSync(dosya, 'utf8')), a = j.arena, f = j.firlatma;
  const ayar = { macSayisi: j.macSayisi, tohum: j.tohum ?? 1, beraberlik: sayi(j.beraberlikSuresi_s ?? 5, 'beraberlikSuresi_s'),
    arena: { R: sayi(a.yaricap_mm, 'arena.yaricap_mm', 1) / 1e3, Rc: sayi(a.egrilikYaricapi_mm, 'arena.egrilikYaricapi_mm', 1) / 1e3, cikis: sayi(a.cikisHizi_m_s, 'arena.cikisHizi_m_s'), e: sayi(a.duvarSekme, 'arena.duvarSekme'), mu: sayi(a.duvarSurtunme, 'arena.duvarSurtunme') },
    carpisma: { e: sayi(j.carpisma.sekme, 'carpisma.sekme'), mu: j.carpisma.surtunme == null ? null : sayi(j.carpisma.surtunme, 'carpisma.surtunme') },
    hava: { ro: sayi(j.hava.yogunluk_kg_m3, 'hava.yogunluk_kg_m3'), sekil: sayi(j.hava.sekilCarpani, 'hava.sekilCarpani') },
    firlatma: { E: sayi(f.kuvvet_N, 'kuvvet_N') * sayi(f.mesafe_cm, 'mesafe_cm') / 100 * sayi(f.verim, 'verim'), sapma: sayi(f.devirSapmasi, 'devirSapmasi'), hiz: sayi(f.hiz_m_s, 'hiz_m_s'), yatma: sayi(f.yatma_derece ?? 3, 'yatma_derece') } };
  if (j.carpisma.sekme > 0.9 || a.duvarSekme > 1) throw new Error('ayar.json: carpisma.sekme en çok 0.9, duvarSekme en çok 1 olabilir');
  if (!Array.isArray(j.topaclar) || j.topaclar.length < 2) throw new Error('ayar.json: en az iki topaç gerekli');
  const zemin = sec(a.zemin ?? 'Plastik (PS/ABS)', ZEMIN, 'arena.zemin'), kok = path.dirname(path.resolve(dosya));
  const topaclar = j.topaclar.map(x => {
    const t = { ...j.varsayilan, ...x };
    if (t.yon !== 'sag' && t.yon !== 'sol') throw new Error(`${t.ad}: yon "sag" ya da "sol" olmalı`);
    const ag = stlOku(fs.readFileSync(path.join(kok, t.stl)));
    const k = kutleOzellikleri(ag, sayi(t.yogunluk_g_cm3, 'yogunluk', 0.01) * sayi(t.doluluk, 'doluluk', 0.01));
    const malzeme = sec(t.malzeme ?? 'PLA', MALZEME, `${t.ad}: malzeme`), ucMalzeme = sec(t.ucMalzeme ?? malzeme, MALZEME, `${t.ad}: ucMalzeme`);
    // yazılmayan uç yarıçapı STL'den ölçülür, yazılmayan sürtünme malzemeden bulunur
    const ucR = t.ucYaricapi_mm == null ? ucYaricapi(ag, k.merkez[0], k.merkez[1], k.zmin + UC_DERINLIK) : sayi(t.ucYaricapi_mm, 'ucYaricapi_mm');
    const ucMu = t.ucSurtunme == null ? ucSurtunmesi(ucMalzeme, zemin, t.rulman) : sayi(t.ucSurtunme, 'ucSurtunme');
    let ust = 0; for (let i = 2; i < ag.length; i += 3) ust = Math.max(ust, ag[i] - k.zmin);
    const w = t.rpm ? t.rpm * TAU / 60 : Math.sqrt(2 * ayar.firlatma.E / k.Iz);
    return { ...k, ...yerAcisi(ag, k.merkez, k.zmin), ad: t.ad, yon: t.yon, ag, ust, ucR: ucR / 1e3, ucMu, yuzMu: MALZEME[malzeme], w0: t.yon === 'sag' ? -w : w };
  });
  return { ayar, topaclar };
}

// Dilimler, iki topacın ortak yükseklik aralığında çıkarılır.
export const giydir = (t, kat) => { const en = kat.reduce((a, b) => (b.R > a.R ? b : a)); return { ...t, kat, R: en.R, Rz: en.z, boy: t.ust * 1e-3 }; };
export function cift(A, B) {
  const ust = Math.min(A.ust, B.ust);
  return [A, B].map(({ ag, ...t }) => giydir(t, katmanlar(ag, t.merkez, t.zmin, ust)));
}
