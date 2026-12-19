// İki topacın maç simülasyonu. Birimler SI.
// x, y: ağırlık merkezi; th, w: dönüş; (qx, qy): eksenin yatay bileşeni (yatma, sin açı); (ux, uy): yatma hızı.
import { ciftSurtunmesi } from './surtunme.js';
export const G = 9.81, TAU = 2 * Math.PI;
export const HAVA_RO = 1.2; // kg/m³: 20 °C, deniz seviyesi
// Diş ve kanatların basınç katsayısı. Ölçümle ayarlandı: Attack tamamen durana kadar 100 s döndü (model 99 s).
export const KANAT = 0.1;
// Hava torku (N·m). h: SI biriminde şekil toplamları. Yüzey sürtünmesi dönen disk katsayısıyla, kanat direnci basınçla bulunur.
export function havaTorku(h, ro, W) {
  const Re = Math.max(W * h.R * h.R / 1.5e-5, 1), Cm = Math.max(3.87 / Math.sqrt(Re), 0.146 * Re ** -0.2);
  return 0.5 * ro * W * W * (Cm * h.R * h.y / Math.PI + KANAT * h.p);
}
export const havaSI = h => ({ R: h.R * 1e-3, y: h.y * 1e-12, p: h.p * 1e-15 });
export const rpm = w => Math.abs(w) * 60 / TAU;

export function rastgele(tohum) { // mulberry32
  let a = tohum >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const minDevir = c => Math.sqrt(4 * c.m * G * c.h * c.Iuc) / c.Iz;

export const enerji = c => 0.5 * c.m * (c.vx ** 2 + c.vy ** 2) + 0.5 * c.Iz * c.w ** 2 + 0.5 * c.It * (c.ux ** 2 + c.uy ** 2);
export const yatma = c => Math.asin(Math.min(1, Math.hypot(c.qx, c.qy))) * 180 / Math.PI;

const oku = (p, a) => { const N = p.length, x = ((a / TAU) % 1 + 1) % 1 * N - 0.5, i = Math.floor(x), f = x - i;
  return p[(i + N) % N] * (1 - f) + p[(i + 1) % N] * f; };

// A diliminin dış hat noktalarından B dilimine en derin gireni bulur. n: B'den dışarı.
function nufuz(a, ax, ay, ath, b, bx, by, bth, d, yon) {
  const N = a.prof.length, al = Math.acos(Math.max(-1, Math.min(1, (d * d + a.R ** 2 - b.R ** 2) / (2 * d * a.R))));
  const i0 = Math.floor((yon - al - ath) / TAU * N) - 1, i1 = Math.ceil((yon + al - ath) / TAU * N) + 1;
  let en = null;
  for (let i = i0; i <= i1; i++) {
    const r = a.prof[((i % N) + N) % N], g = ath + (i + 0.5) / N * TAU;
    const px = ax + r * Math.cos(g), py = ay + r * Math.sin(g), qx = px - bx, qy = py - by, q = Math.hypot(qx, qy);
    if (q >= b.R) continue;
    const fi = Math.atan2(qy, qx), rb = oku(b.prof, fi - bth);
    if (q >= rb) continue;
    const e = TAU / N * 1.5, eg = (oku(b.prof, fi - bth + e) - oku(b.prof, fi - bth - e)) / (2 * e);
    // dış normal ∝ r·r̂ − r'·φ̂
    const L = Math.hypot(rb, eg), cr = Math.cos(fi), sr = Math.sin(fi), derin = (rb - q) * rb / L;
    if (!en || derin > en.derin) en = { px, py, derin, nx: (rb * cr + eg * sr) / L, ny: (rb * sr - eg * cr) / L };
  }
  return en;
}

// Tek noktadan itme: önce normal (sekme e), sonra Coulomb sürtünmesi (mu). n: B'den A'ya, k.z: yerden yükseklik.
// Darbe ağırlık merkezinin üstünden ya da altından gelirse topacı yatırır.
export function itme(A, B, k, e, mu) {
  const la = k.z - A.h, lb = k.z - B.h;
  const ax = k.px - A.x - la * A.qx, ay = k.py - A.y - la * A.qy, bx = k.px - B.x - lb * B.qx, by = k.py - B.y - lb * B.qy;
  const bagil = () => [A.vx - A.w * ay + la * A.ux - B.vx + B.w * by - lb * B.ux, A.vy + A.w * ax + la * A.uy - B.vy - B.w * bx - lb * B.uy];
  const sabit = 1 / A.m + 1 / B.m + la * la / A.It + lb * lb / B.It;
  const kutle = (x, y) => 1 / (sabit + (ax * y - ay * x) ** 2 / A.Iz + (bx * y - by * x) ** 2 / B.Iz);
  const uygula = (x, y, j) => {
    A.vx += j * x / A.m; A.vy += j * y / A.m; A.w += j * (ax * y - ay * x) / A.Iz; A.ux += la * j * x / A.It; A.uy += la * j * y / A.It;
    B.vx -= j * x / B.m; B.vy -= j * y / B.m; B.w -= j * (bx * y - by * x) / B.Iz; B.ux -= lb * j * x / B.It; B.uy -= lb * j * y / B.It; };
  let [ux, uy] = bagil(); const vn = ux * k.nx + uy * k.ny;
  if (vn >= 0) return 0;
  const jn = -(1 + e) * vn * kutle(k.nx, k.ny); uygula(k.nx, k.ny, jn);
  const tx = -k.ny, ty = k.nx; [ux, uy] = bagil();
  const jt = -(ux * tx + uy * ty) * kutle(tx, ty); uygula(tx, ty, Math.max(-mu * jn, Math.min(mu * jn, jt)));
  return jn;
}

// Aynı yükseklikteki dilimler karşılaştırılır; yatan topacın dilimleri yana kayar.
export function temas(A, B) {
  let en = null, n = 0, zt = 0;
  for (let i = 0; i < A.kat.length; i++) {
    const a = A.kat[i], b = B.kat[i]; if (!b) break;
    const la = a.z - A.h, lb = b.z - B.h, ax = A.x + la * A.qx, ay = A.y + la * A.qy, bx = B.x + lb * B.qx, by = B.y + lb * B.qy;
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
    if (d >= a.R + b.R || d < 1e-9 || (en && a.R + b.R - d < 0.9 * en.derin)) continue;
    const yon = Math.atan2(dy, dx), p = nufuz(a, ax, ay, A.th, b, bx, by, B.th, d, yon), q = nufuz(b, bx, by, B.th, a, ax, ay, A.th, d, yon + Math.PI);
    if (q) { q.nx = -q.nx; q.ny = -q.ny; }
    const k = !p ? q : !q || p.derin >= q.derin ? p : q; if (!k || (en && k.derin < 0.9 * en.derin)) continue;
    if (!en || k.derin * 0.9 > en.derin) { n = 0; zt = 0; } // belirgin biçimde daha derin: öncekileri bırak
    n++; zt += a.z; if (!en || k.derin > en.derin) en = k;
  }
  if (en) en.z = zt / n; // yüz yüze temasta dilimlerin ortası
  return en;
}

const EPS = 0.1; // rad: bu yatmadan sonra yük ucun kenarına biner
const k1 = new Float64Array(6), k2 = new Float64Array(6); // adım başına bellek ayırmamak için
// Uçtaki kuvvet: zemin eğimi + kayma sürtünmesi. Çıktı: ağırlık merkezi ivmesi (2), yatma ivmesi (2), dönüş torku, uçta dönme freni.
function ucKuvveti(o, c, x, y, vx, vy, qx, qy, ux, uy, Rc) {
  const N = c.m * G, sx = -(x - c.h * qx) / Rc, sy = -(y - c.h * qy) / Rc; // zemin normalinin yatay bileşeni
  const rx = qx - sx, ry = qy - sy, r2 = rx * rx + ry * ry, b = 1 / Math.sqrt(r2 + EPS * EPS), ox = c.ucR * rx * b, oy = c.ucR * ry * b, s2 = r2 * b * b;
  const kx = vx - c.h * ux - c.w * oy, ky = vy - c.h * uy + c.w * ox; // temas noktasının kayma hızı
  const f = -c.ucMu * N / Math.sqrt(kx * kx + ky * ky + (c.w * c.ucR) ** 2 * (1 - s2) + 4e-4);
  const fx = f * kx, fy = f * ky, Fx = N * sx + fx, Fy = N * sy + fy;
  o[0] = Fx / c.m; o[1] = Fy / c.m; o[2] = (N * (c.h * qx - ox) - c.h * Fx) / c.It; o[3] = (N * (c.h * qy - oy) - c.h * Fy) / c.It;
  o[4] = ox * fy - oy * fx; o[5] = 2 / 3 * c.ucMu * N * c.ucR * (1 - Math.sqrt(s2));
}

// Bir adım. Yatma denklemi: It·q̈ = i·Iz·ω·q̇ + devirme momenti (q karmaşık sayı); jiroskop terimi tam çözülür.
export function ilerlet(c, dt, ayar) {
  const Rc = ayar.arena.Rc, W = Math.abs(c.w), yon = Math.sign(c.w), fi = c.Iz * c.w / c.It * dt;
  const C = Math.cos(fi), S = Math.sin(fi), kucuk = Math.abs(fi) < 1e-3;
  const p = dt * (kucuk ? 1 : S / fi), q = dt * (kucuk ? fi / 2 : (1 - C) / fi), g = dt * dt * (kucuk ? 0.5 : (1 - C) / (fi * fi)), k = dt * dt * (kucuk ? fi / 6 : (fi - S) / (fi * fi));
  // dış moment olmadan varılacak yer
  const q0x = c.qx + c.ux * p - c.uy * q, q0y = c.qy + c.uy * p + c.ux * q, u0x = C * c.ux - S * c.uy, u0y = C * c.uy + S * c.ux;
  ucKuvveti(k1, c, c.x, c.y, c.vx, c.vy, c.qx, c.qy, c.ux, c.uy, Rc); let ax = k1[2], ay = k1[3];
  ucKuvveti(k2, c, c.x + c.vx * dt, c.y + c.vy * dt, c.vx + k1[0] * dt, c.vy + k1[1] * dt, q0x + ax * g - ay * k, q0y + ay * g + ax * k, u0x + ax * p - ay * q, u0y + ay * p + ax * q, Rc);
  ax = (ax + k2[2]) / 2; ay = (ay + k2[3]) / 2; const bx = (k1[0] + k2[0]) / 2, by = (k1[1] + k2[1]) / 2;
  c.qx = q0x + ax * g - ay * k; c.qy = q0y + ay * g + ax * k; c.ux = u0x + ax * p - ay * q; c.uy = u0y + ay * p + ax * q;
  c.x += c.vx * dt + bx * dt * dt / 2; c.y += c.vy * dt + by * dt * dt / 2; c.vx += bx * dt; c.vy += by * dt;
  const fren = (k1[5] + k2[5]) / 2 + havaTorku(c.hava, ayar.hava.ro, W) - yon * (k1[4] + k2[4]) / 2;
  c.w = yon * Math.max(0, W - fren / c.Iz * dt); c.th += c.w * dt;
}

// Kenar yere değerse: yatma geri seker, kenardaki sürtünme devri düşürür ve topacı iter.
function yer(c, dt, mu) {
  const q = Math.sqrt(c.qx * c.qx + c.qy * c.qy), deg = q >= c.yerQ * 0.98; if (q > c.enQ) c.enQ = q;
  c.yerSure = Math.max(0, c.yerSure + (deg ? dt : -0.5 * dt));
  if (q < c.yerQ) { if (!deg) c.yerde = false; return; }
  if (!c.yerde) { c.yerde = true; c.yerVurus++; }
  const nx = c.qx / q, ny = c.qy / q, ur = c.ux * nx + c.uy * ny; c.qx = nx * c.yerQ; c.qy = ny * c.yerQ;
  if (ur <= 0) return;
  const J = 1.3 * c.It * ur / c.yerR, yon = Math.sign(c.w), j = Math.min(mu * J, Math.abs(c.w) * c.Iz / c.yerR);
  const fx = j * yon * ny, fy = -j * yon * nx; // kayma yönünün tersi
  c.ux -= 1.3 * ur * nx + c.h * fx / c.It; c.uy -= 1.3 * ur * ny + c.h * fy / c.It;
  c.vx += fx / c.m; c.vy += fy / c.m; c.w -= yon * j * c.yerR / c.Iz;
}

// 0,25 sn yerde sürünen ya da dönmeyi bırakan topaç devrilmiş sayılır.
const dustu = c => c.yerSure > 0.25 || Math.abs(c.w) < 0.2 * c.wmin;

// Duvar: çıkış hızını aşarsa true (arena dışı), yoksa seker. Temas en geniş dilimin yüksekliğindedir.
function duvar(c, ar) {
  const u = ar.R - c.R - c.boy * c.yerQ; if (u > 0 && c.x * c.x + c.y * c.y < u * u) return false;
  const l = c.Rz - c.h, x = c.x + l * c.qx, y = c.y + l * c.qy, r = Math.hypot(x, y); if (r + c.R <= ar.R) return false;
  const nx = x / r, ny = y / r; if (c.vx * nx + c.vy * ny > ar.cikis) return true;
  const vn = (c.vx + l * c.ux) * nx + (c.vy + l * c.uy) * ny, tx = -ny, ty = nx, K = 1 / c.m + l * l / c.It;
  if (vn > 0) {
    const jn = (1 + ar.e) * vn / K, vt = (c.vx + l * c.ux) * tx + (c.vy + l * c.uy) * ty + c.w * c.R;
    const jt = Math.max(-ar.mu * jn, Math.min(ar.mu * jn, -vt / (K + c.R ** 2 / c.Iz))), jx = -jn * nx + jt * tx, jy = -jn * ny + jt * ty;
    c.vx += jx / c.m; c.vy += jy / c.m; c.ux += l * jx / c.It; c.uy += l * jy / c.It; c.w += jt * c.R / c.Iz;
  }
  const g = r + c.R - ar.R; c.x -= nx * g; c.y -= ny * g;
  return false;
}

// Maç durumu kurulur, macAdim ile ilerletilir. Bitince m.sonuc dolar:
// kazanan 0 / 1 / -1 (berabere), neden 'durma' | 'arena' | 'sure'; t ilk topacın düştüğü andır.
// Kazanan, ayar.beraberlik saniye içinde devrilir ya da durursa maç berabere olur (ardarda: aradaki süre).
export function macKur(tA, tB, ayar, tohum) {
  const rnd = rastgele(tohum), f = ayar.firlatma, sap = x => 1 + (2 * rnd() - 1) * x, yon0 = rnd() * TAU;
  const C = [tA, tB].map((t, i) => {
    const a = yon0 + i * Math.PI, va = rnd() * TAU, ro = ayar.arena.R * 0.5;
    return { ...t, x: ro * Math.cos(a), y: ro * Math.sin(a), vx: f.hiz * Math.cos(va), vy: f.hiz * Math.sin(va),
      th: rnd() * TAU, w: t.w0 * sap(f.sapma), wmin: minDevir(t), ux: 0, uy: 0, yerSure: 0, yerVurus: 0, enQ: 0 };
  });
  for (const c of C) { const q = Math.sin((f.yatma || 0) * Math.PI / 180) * Math.sqrt(rnd()), a = rnd() * TAU; c.qx = q * Math.cos(a); c.qy = q * Math.sin(a); }
  return { C, ayar, e: ayar.carpisma.e * sap(0.1), mu: (ayar.carpisma.mu ?? ciftSurtunmesi(tA.yuzMu, tB.yuzMu)) * sap(0.1), t: 0, son: -1, vurus: 0, kayip: 0, enB: 0, temas: null, aday: null, bas: C.map(c => rpm(c.w)), sonuc: null };
}

export function macAdim(m) {
  const { C, ayar } = m, [A, B] = C;
  if (m.aday) { // rakip düştü: kazanan, beraberlik süresi boyunca dönmeye devam etmeli
    const c = C[m.aday.kazanan], dt = 2e-4; ilerlet(c, dt, ayar); m.t += dt; yer(c, dt, ayar.arena.mu);
    if (dustu(c)) m.sonuc = { ...m.aday, kazanan: -1, ardarda: m.t - m.aday.t };
    else if (m.t - m.aday.t >= ayar.beraberlik || duvar(c, ayar.arena)) m.sonuc = m.aday;
    return;
  }
  const bitir = (dusen, neden) => { const r = { kazanan: dusen[0] && dusen[1] ? -1 : dusen[0] ? 1 : dusen[1] ? 0 : -1, neden, t: m.t, vurus: m.vurus, kayip: m.kayip, enBuyukItme: m.enB, bas: m.bas, bit: C.map(c => rpm(c.w)), yatma: C.map(c => Math.asin(Math.min(1, c.enQ)) * 180 / Math.PI), yer: C.map(c => c.yerVurus) };
    if (r.kazanan >= 0 && ayar.beraberlik > 0) m.aday = r; else m.sonuc = r; };
  const ky = c => c.boy * Math.sqrt(c.qx * c.qx + c.qy * c.qy), bos = Math.hypot(A.x - B.x, A.y - B.y) - A.R - B.R - ky(A) - ky(B), W = Math.max(Math.abs(A.w), Math.abs(B.w), 1);
  const ince = TAU / 720 / W, hiz = Math.hypot(A.vx - B.vx, A.vy - B.vy) + A.boy * Math.hypot(A.ux, A.uy) + B.boy * Math.hypot(B.ux, B.uy) + 0.05;
  const dt = Math.min(2e-4, Math.max(ince, 0.5 * bos / hiz));
  ilerlet(A, dt, ayar); ilerlet(B, dt, ayar); m.t += dt;
  const k = temas(A, B);
  if (k) {
    const E = enerji(A) + enerji(B), j = itme(A, B, k, m.e, m.mu);
    if (j > 0) { m.kayip += E - enerji(A) - enerji(B); m.enB = Math.max(m.enB, j); if (m.t - m.son > 5e-3) m.vurus++; m.son = m.t; m.temas = { x: k.px, y: k.py, t: m.t, j }; }
    const it = Math.min(k.derin, 2e-4) / (A.m + B.m); // iç içe geçmeyi gider
    A.x += k.nx * it * B.m; A.y += k.ny * it * B.m; B.x -= k.nx * it * A.m; B.y -= k.ny * it * A.m;
  }
  if (!Number.isFinite(A.x + B.x + A.w + B.w)) throw new Error('Simülasyon kararsızlaştı');
  const d0 = duvar(A, ayar.arena), d1 = duvar(B, ayar.arena); if (d0 || d1) return bitir([d0, d1], 'arena');
  yer(A, dt, ayar.arena.mu); yer(B, dt, ayar.arena.mu);
  const y0 = dustu(A), y1 = dustu(B); if (y0 || y1) return bitir([y0, y1], 'durma');
  if (m.t >= 600) bitir([false, false], 'sure');
}

export function mac(tA, tB, ayar, tohum, kayit) {
  const m = macKur(tA, tB, ayar, tohum), [A, B] = m.C; let yaz = 0;
  while (!m.sonuc) { macAdim(m); if (kayit && m.t >= yaz) { kayit.push([m.t, A.x, A.y, rpm(A.w), B.x, B.y, rpm(B.w)]); yaz += 0.02; } }
  return m.sonuc;
}
