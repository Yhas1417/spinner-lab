// Kullanım: node src/calistir.js [ayar.json] [maç sayısı]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { ayarOku, cift } from './hazirla.js'; import { mac, minDevir, rpm } from './fizik.js'; import { svg } from './cizim.js';

if (!isMainThread) {
  parentPort.on('message', ({ i, j, A, B, ayar, n }) => {
    const s = [], iz = [];
    for (let k = 0; k < n; k++) s.push(mac(A, B, ayar, ayar.tohum * 1000003 + i * 100003 + j * 10007 + k * 7919, k ? null : iz));
    parentPort.postMessage({ i, j, s, iz });
  });
} else {
  const dosya = process.argv[2] || 'ayar.json', { ayar, topaclar: T } = ayarOku(dosya);
  const n = Number(process.argv[3] || process.env.MAC_SAYISI || ayar.macSayisi);
  if (!Number.isInteger(n) || n < 1 || n > 100000) throw new Error('Maç sayısı 1–100000 arasında tam sayı olmalı');
  const isler = [];
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const [A, B] = cift(T[i], T[j]); isler.push({ i, j, A, B, ayar, n }); }
  const sonuc = await havuz(isler);
  const f = (x, d = 1) => x.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }), ort = a => a.reduce((x, y) => x + y, 0) / a.length;
  const temiz = s => String(s).replace(/[|<>\r\n]/g, ' ');
  // Wilson %95 güven aralığı
  const aralik = (k, m) => { const z = 1.96, p = k / m, d = 1 + z * z / m, o = (p + z * z / 2 / m) / d, h = z * Math.sqrt(p * (1 - p) / m + z * z / 4 / m / m) / d; return [Math.max(0, o - h) * 100, Math.min(1, o + h) * 100]; };
  const puan = T.map(() => 0), satir = [], json = [];
  for (const { i, j, s } of sonuc) {
    const a = s.filter(x => x.kazanan === 0).length, b = s.filter(x => x.kazanan === 1).length, ar = aralik(a, n), dis = s.filter(x => x.neden === 'arena').length;
    puan[i] += a; puan[j] += b;
    satir.push(`| ${temiz(T[i].ad)} – ${temiz(T[j].ad)} | ${f(a / n * 100)} % (${f(ar[0], 0)}–${f(ar[1], 0)}) | ${f(b / n * 100)} % | ${f((n - a - b) / n * 100)} % | ${f(dis / n * 100)} % | ${f(ort(s.map(x => x.t)))} s | ${f(ort(s.map(x => x.vurus)))} | ${f(ort(s.map(x => x.kayip)), 2)} J | ${[0, 1].map(q => f(ort(s.map(x => x.yatma[q])), 0) + '°').join(' / ')} | ${[0, 1].map(q => f(ort(s.map(x => x.yer[q])))).join(' / ')} |`);
    json.push({ a: T[i].ad, b: T[j].ad, aKazandi: a, bKazandi: b, berabere: n - a - b, arenaDisi: dis, maclar: s });
  }
  const sira = T.map((t, i) => [t, puan[i] / (n * (T.length - 1)) * 100]).sort((x, y) => y[1] - x[1]);
  const md = ['# Topaç çarpışma sonuçları', '', `Her eşleşmede ${n} maç, tohum ${ayar.tohum}.`, '', '## Sıralama', '', '| Topaç | Kazanma | Kütle | I_z | Çap | Fırlatma | Min. devir | Uç yarıçapı | Uç μ | Yön |', '|---|---|---|---|---|---|---|---|---|---|',
    ...sira.map(([t, p]) => `| ${temiz(t.ad)} | ${f(p)} % | ${f(t.m * 1e3)} g | ${f(t.Iz * 1e7)} g·cm² | ${f(Math.max(...isler.flatMap(x => [x.A, x.B]).filter(x => x.ad === t.ad).map(x => x.R)) * 2e3)} mm | ${f(rpm(t.w0), 0)} rpm | ${f(rpm(minDevir(t)), 0)} rpm | ${f(t.ucR * 1e3, 2)} mm | ${f(t.ucMu, 2)} | ${t.yon === 'sag' ? 'sağ' : 'sol'} |`),
    '', '## Eşleşmeler', '', `Kazanan, rakibinden sonra ${f(ayar.beraberlik, 0)} saniye içinde devrilir ya da durursa maç berabere sayılır.`, '', '| Maç (A – B) | A kazandı (%95 aralık) | B kazandı | Berabere | Arena dışı biten | Ort. süre | Ort. çarpışma | Çarpışmada kaybolan | En büyük yatma A / B | Yere değme A / B |', '|---|---|---|---|---|---|---|---|---|---|', ...satir, '',
    ...T.filter(t => t.acik).map(t => `> ⚠️ ${temiz(t.ad)}: STL kapalı görünmüyor, kütle hatalı olabilir.`),
    ...T.filter(t => Math.abs(t.w0) < minDevir(t)).map(t => `> ⚠️ ${temiz(t.ad)}: fırlatma devri minimum devrin altında.`),
    'Güven aralığı yalnızca rastgele başlangıçları kapsar; model varsayımlarındaki hatayı kapsamaz.', ''].join('\n');
  const cik = path.join(path.dirname(path.resolve(dosya)), 'sonuc'); fs.mkdirSync(cik, { recursive: true });
  fs.writeFileSync(path.join(cik, 'sonuc.md'), md); fs.writeFileSync(path.join(cik, 'sonuc.json'), JSON.stringify(json));
  for (const { i, j, iz } of sonuc) fs.writeFileSync(path.join(cik, `mac-${i + 1}-${j + 1}.svg`), svg(iz, T[i].ad, T[j].ad, ayar.arena.R));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  console.log(md);
}

function havuz(isler) {
  const say = Math.min(isler.length, Math.max(1, os.availableParallelism() - 1)), cikti = []; let sira = 0;
  return new Promise((tamam, hata) => {
    for (let k = 0; k < say; k++) {
      const w = new Worker(fileURLToPath(import.meta.url)), ver = () => sira < isler.length ? w.postMessage(isler[sira++]) : w.terminate();
      w.on('error', hata); w.on('message', m => { cikti.push(m); ver(); if (cikti.length === isler.length) tamam(cikti.sort((a, b) => a.i - b.i || a.j - b.j)); }); ver();
    }
  });
}
