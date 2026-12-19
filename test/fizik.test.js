import test from 'node:test'; import assert from 'node:assert/strict';
import { stlOku, kutleOzellikleri, profil, katmanlar, yerAcisi, ucYaricapi, havaOzellikleri } from '../src/stl.js'; import { itme, enerji, mac, temas, ilerlet, rastgele, havaTorku, havaSI, KANAT, TAU, G } from '../src/fizik.js'; import { giydir, ayarOku } from '../src/hazirla.js'; import { ucSurtunmesi, ciftSurtunmesi } from '../src/surtunme.js';
const yakin = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
// n kenarlı prizma, r(açı) mm
function prizma(r, h, n = 360) { const o = [], P = (i, z) => { const a = i / n * TAU, R = r(a); return [R * Math.cos(a), R * Math.sin(a), z]; };
  for (let i = 0; i < n; i++) o.push(P(i, 0), P(i + 1, 0), P(i + 1, h), P(i, 0), P(i + 1, h), P(i, h), [0, 0, h], P(i, h), P(i + 1, h), [0, 0, 0], P(i + 1, 0), P(i, 0)); return Float64Array.from(o.flat()); }
// 20 mm'lik mil üstünde 8 mm'lik disk
const dikey = { qx: 0, qy: 0, ux: 0, uy: 0 };
function topac(r, yon, w = 600) { const ust = prizma(r, 8); for (let i = 2; i < ust.length; i += 3) ust[i] += 20;
  const t = Float64Array.from([...prizma(() => 2, 20), ...ust]), k = kutleOzellikleri(t, 1.24);
  return giydir({ ...k, ...yerAcisi(t, k.merkez, k.zmin), ust: 28, ucR: 3e-4, ucMu: 0.2, hava: havaSI(havaOzellikleri(t, 0, 0)), w0: yon * w }, katmanlar(t, k.merkez, k.zmin, 28)); }
const duz = () => 25, disli = a => 22 + 4 * ((a / TAU * 5) % 1);
const ayar = { arena: { R: 0.19, Rc: 0.5, cikis: 2.5, e: 0.5, mu: 0.2 }, carpisma: { e: 0.5, mu: 0.25 }, hava: { ro: 1.2 }, firlatma: { sapma: 0.05, hiz: 0.6, yatma: 3 } };
const duzZemin = { arena: { Rc: 1e9 }, hava: { ro: 0 } };

test('disk: kütle, eylemsizlik ve dış hat formülle uyuşur', () => {
  const t = prizma(duz, 8), k = kutleOzellikleri(t, 1.24), m = Math.PI * 625 * 8 * 1.24e-6;
  yakin(k.m / m, 1, 1e-3); yakin(k.Iz / (m * 0.025 ** 2 / 2), 1, 1e-3); yakin(k.It / (m * (3 * 0.025 ** 2 + 0.008 ** 2) / 12), 1, 1e-3); assert.equal(k.acik, false);
  for (const r of profil(t, k.merkez, 0, 0, 8)) yakin(r, 0.025, 1e-5);
});
test('metin ve ikili STL aynı okunur, bozuk dosya reddedilir', () => {
  const b = Buffer.alloc(134); b.writeUInt32LE(1, 80); [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => b.writeFloatLE(v, 96 + i * 4));
  assert.deepEqual(stlOku(b), stlOku(Buffer.from('solid\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0'))); assert.throws(() => stlOku(Buffer.from('bozuk')));
});
test('uç yarıçapı düz, konik ve yuvarlak uçta geometriyle uyuşur', () => {
  yakin(ucYaricapi(prizma(() => 2.5, 10), 0, 0, 0.1), 2.5, 1e-3);
  const donel = (r, n = 360) => { const o = []; for (let j = 0; j < r.length - 1; j++) for (let i = 0; i < n; i++) { const P = (k, q) => [r[q][0] * Math.cos(k / n * TAU), r[q][0] * Math.sin(k / n * TAU), r[q][1]]; o.push(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j), P(i + 1, j + 1), P(i, j + 1)); } return Float64Array.from(o.flat()); };
  yakin(ucYaricapi(donel([[0, 0], [10, 5]]), 0, 0, 0.1), 0.2, 1e-3); // koni: r = 2z
  const kure = donel(Array.from({ length: 400 }, (_, i) => { const a = i / 399 * Math.PI / 2; return [3 * Math.sin(a), 3 - 3 * Math.cos(a)]; }));
  yakin(ucYaricapi(kure, 0, 0, 0.1), Math.sqrt(2 * 3 * 0.1 - 0.01), 2e-3);
  const kayik = kure.map((v, i) => v + [5, -4, 7][i % 3]); yakin(ucYaricapi(kayik, 5, -4, 7.1), Math.sqrt(0.59), 2e-3);
});
test('hava direnci: ince disk formülü verir, kanat alanıyla artar, kayma ve ölçek doğru', () => {
  const d = havaOzellikleri(prizma(duz, 1e-3), 0, 0); yakin(d.y / (Math.PI * 25 ** 4), 1, 2e-3); yakin(d.p / 25 ** 5, 0, 1e-6);
  const Re = 600 * 0.025 ** 2 / 1.5e-5; yakin(havaTorku(havaSI(d), 1.2, 600) / (0.6 * 600 ** 2 * 0.025 ** 5 * 3.87 / Math.sqrt(Re)), 1, 2e-3);
  // 2a uzunluğunda, H yüksekliğinde ince levha: iki yüz, iki kol → ∫r³dA = H·a⁴
  const levha = (a, H) => Float64Array.from([0.001, -0.001].flatMap(y => [-a, y, 0, a, y, 0, a, y, H, -a, y, 0, a, y, H, -a, y, H]));
  const k = havaOzellikleri(levha(20, 5), 0, 0); yakin(k.p / (5 * 20 ** 4), 1, 0.01); yakin(havaTorku(havaSI({ ...k, y: 0 }), 1.2, 600) / (0.6 * 600 ** 2 * KANAT * 5e-3 * 0.02 ** 4), 1, 0.01);
  const kay = havaOzellikleri(levha(20, 5).map((v, i) => v + [7, -3, 2][i % 3]), 7, -3); yakin(kay.p / k.p, 1, 1e-6);
  assert.ok(havaTorku(topac(disli, 1).hava, 1.2, 600) > 1.2 * havaTorku(topac(() => 24, 1).hava, 1.2, 600));
});
test('sürtünme malzemeden bulunur, elle yazılan değer geçerlidir', () => {
  yakin(ucSurtunmesi('PLA', 'Plastik (PS/ABS)', false), 0.3); yakin(ucSurtunmesi('POM (Delrin)', 'Cam', true), 0.15 * 0.8 * 0.1); yakin(ciftSurtunmesi(0.2, 0.8), 0.4);
  const A = { ...topac(disli, -1), yuzMu: 0.3 }, B = { ...topac(duz, -1), yuzMu: 0.3 }, oto = { ...ayar, carpisma: { e: 0.5, mu: null } }, el = { ...ayar, carpisma: { e: 0.5, mu: 0.3 } };
  assert.deepEqual(mac(A, B, oto, 3), mac(A, B, el, 3));
  const { topaclar, ayar: y } = ayarOku(new URL('../ayar.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1').replaceAll('%20', ' ')); assert.equal(y.carpisma.mu, null);
  for (const t of topaclar) { assert.ok(t.ucR > 1e-4 && t.ucR < 2e-3, `${t.ad} ${t.ucR}`); assert.equal(t.ucMu, 0.3); }
});
test('yükseklik sınırı dış hattı kırpar', () => {
  const alt = prizma(() => 10, 5), ust = prizma(() => 30, 5); for (let i = 2; i < ust.length; i += 3) ust[i] += 5;
  const t = Float64Array.from([...alt, ...ust]); yakin(Math.max(...profil(t, [0, 0, 0], 0, 0, 4)), 0.01, 1e-5); yakin(Math.max(...profil(t, [0, 0, 0], 0, 0, 10)), 0.03, 1e-5);
});
test('çarpışma momentumu ve açısal momentumu korur, enerji üretmez', () => {
  const r = rastgele(5), u = a => (2 * r() - 1) * a; let vuran = 0;
  for (let i = 0; i < 2000; i++) {
    const g = () => ({ m: 0.02 + r() * 0.08, Iz: 5e-6 + r() * 2e-5, x: u(0.03), y: u(0.03), vx: u(3), vy: u(3), w: u(1000), h: 0.02, It: 5e-6 + r() * 2e-5, qx: 0, qy: 0, ux: u(5), uy: u(5) }), A = g(), B = g(), a = r() * TAU;
    const L = () => [A, B].reduce((s, c) => [s[0] + c.m * c.vx, s[1] + c.m * c.vy, s[2] + c.Iz * c.w + c.m * (c.x * c.vy - c.y * c.vx)], [0, 0, 0]);
    const l = L(), E = enerji(A) + enerji(B); if (itme(A, B, { px: u(0.03), py: u(0.03), nx: Math.cos(a), ny: Math.sin(a), z: r() * 0.05 }, r(), r()) > 0) vuran++;
    L().forEach((x, q) => yakin(x, l[q], 1e-12)); assert.ok(enerji(A) + enerji(B) <= E + 1e-9);
  }
  assert.ok(vuran > 500);
});
test('temas normali B’den A’ya bakar ve ayrıkken temas yoktur', () => {
  const t = topac(duz, 1), A = { ...t, ...dikey, x: 0, y: 0, th: 0 }, B = { ...t, ...dikey, x: 0.0499, y: 0, th: 1 }, k = temas(A, B);
  assert.ok(k.nx < -0.99); assert.ok(k.derin > 0 && k.derin < 2e-4); B.x = 0.051; assert.equal(temas(A, B), null);
  assert.ok(k.z > 0.02 && k.z < 0.028); B.x = 0.0503; assert.equal(temas(A, B), null); A.qx = 0.35; assert.ok(temas(A, B), 'yatan topaç uzanıp değmeli');
});
test('serbest yavaşlama, devirden bağımsız sürtünmede formülle uyuşur', () => {
  const t = topac(duz, 1), c = { ...t, ...dikey, x: 0, y: 0, vx: 0, vy: 0, th: 0, w: 600 }, a = { ...ayar, hava: { ro: 0 } };
  for (let i = 0; i < 1000; i++) ilerlet(c, 1e-3, a); yakin(c.w, 600 - 2 / 3 * 0.2 * t.m * 9.81 * 3e-4 / t.Iz, 1e-6);
});
test('aynı tohum aynı maçı verir', () => { const A = topac(disli, -1), B = topac(duz, -1); assert.deepEqual(mac(A, B, ayar, 7), mac(A, B, ayar, 7)); });
test('kazanan 5 sn içinde devrilirse berabere, yoksa sonuç değişmez', () => {
  const A = topac(disli, -1), B = topac(disli, -1); let ber = 0, gal = 0;
  for (let i = 0; i < 30; i++) {
    const e = mac(A, B, { ...ayar, beraberlik: 0 }, i), y = mac(A, B, { ...ayar, beraberlik: 5 }, i), z = mac(A, B, { ...ayar, beraberlik: 1e6 }, i);
    if (e.kazanan < 0) { assert.deepEqual(y, e); continue; }
    if (y.ardarda === undefined) { gal++; assert.deepEqual(y, e); assert.ok(z.ardarda === undefined || z.ardarda > 5 - 1e-3); }
    else { ber++; assert.equal(y.kazanan, -1); assert.ok(y.ardarda <= 5); yakin(y.ardarda, z.ardarda); assert.equal(y.t, e.t); }
  }
  assert.ok(ber > 0 && gal > 0, `${ber} berabere, ${gal} galibiyet`);
});
test('özdeş topaçlarda taraf avantajı yok', () => {
  const A = topac(disli, -1); let a = 0, b = 0; for (let i = 0; i < 200; i++) { const k = mac(A, A, ayar, i * 7919).kazanan; if (k === 0) a++; if (k === 1) b++; }
  assert.ok(Math.abs(a - b) < 4 * Math.sqrt(a + b), `${a} - ${b}`);
});

const serbest = (w, ek = {}) => ({ ...topac(duz, 1), ...dikey, x: 0, y: 0, vx: 0, vy: 0, th: 0, w, ...ek });
test('sürtünmesiz yatık topaç m·g·h/(Iz·ω) hızıyla presesyon yapar ve enerjisi korunur', () => {
  const c = serbest(600, { ucMu: 0, ucR: 0 }), om = c.m * G * c.h / (c.Iz * 600); c.qx = 0.1; c.uy = 0.1 * om;
  const E = () => enerji(c) - 0.5 * c.m * G * c.h * (c.qx ** 2 + c.qy ** 2), E0 = E(); let aci = 0, on = 0;
  for (let i = 0; i < 10000; i++) { ilerlet(c, 1e-4, duzZemin); const a = Math.atan2(c.qy, c.qx); aci += Math.atan2(Math.sin(a - on), Math.cos(a - on)); on = a; }
  yakin(aci / om, 1, 0.02); yakin(Math.hypot(c.qx, c.qy), 0.1, 2e-3); yakin(E() / E0, 1, 1e-6);
});
test('kararlılık sınırı 4·m·g·h·It/Iz² formülünde', () => {
  const b = serbest(1), sinir = Math.sqrt(4 * b.m * G * b.h * b.It) / b.Iz;
  const git = w => { const c = serbest(w, { ucMu: 0, ucR: 0, qx: 1e-4 }); let en = 0; for (let i = 0; i < 20000; i++) { ilerlet(c, 1e-4, duzZemin); en = Math.max(en, Math.hypot(c.qx, c.qy)); } return en; };
  assert.ok(git(sinir * 1.1) < 1e-3); assert.ok(git(sinir * 0.9) > 1e-2);
});
test('hızlı topaç uç sürtünmesiyle doğrulur, enerji üretmez', () => {
  const c = serbest(600, { qx: 0.2 }), E = () => enerji(c) - c.m * G * (0.5 * c.h * (c.qx ** 2 + c.qy ** 2) - c.ucR * Math.hypot(c.qx, c.qy, 0.1)); let on = E();
  for (let i = 0; i < 20000; i++) { ilerlet(c, 1e-4, duzZemin); const e = E(); assert.ok(e <= on + 1e-8, String(e - on)); on = e; }
  const son = Math.hypot(c.qx, c.qy); assert.ok(son < 0.19 && son > 0.05, `yatma ${son}`);
});
test('ağırlık merkezinin üstünden gelen darbe topacı yatırır', () => {
  const A = serbest(0), B = serbest(0, { x: 0.05, vx: -1 }); itme(A, B, { px: 0.025, py: 0, nx: -1, ny: 0, z: A.h + 0.01 }, 0.5, 0.2); assert.ok(A.ux < 0 && B.ux > 0);
});
