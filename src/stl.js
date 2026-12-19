// STL okuma, kütle özellikleri ve yandan görünen dış hat (profil). STL birimi mm.
export function stlOku(buf) {
  if (buf.length >= 84) {
    const n = buf.readUInt32LE(80);
    if (84 + n * 50 === buf.length) {
      const t = new Float64Array(n * 9);
      for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) t[i * 9 + k] = buf.readFloatLE(84 + i * 50 + 12 + k * 4);
      return t;
    }
  }
  const a = [], re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g, s = buf.toString('utf8');
  for (let m; (m = re.exec(s));) a.push(+m[1], +m[2], +m[3]);
  if (!a.length || a.length % 9 || a.some(x => !Number.isFinite(x))) throw new Error('Geçerli bir STL değil');
  return Float64Array.from(a);
}

// İşaretli tetrahedron integrali. Çıktı SI: kg, m, kg·m².
export function kutleOzellikleri(t, yogunluk_g_cm3) {
  let V = 0, zmin = Infinity; const M = [0, 0, 0], S = [0, 0, 0], alan = [0, 0, 0]; let alanTop = 0;
  for (let i = 0; i < t.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.subarray(i, i + 9);
    const d = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    const s = [ax + bx + cx, ay + by + cy, az + bz + cz];
    V += d / 6;
    for (let k = 0; k < 3; k++) {
      M[k] += d * s[k] / 24;
      S[k] += d / 120 * (t[i + k] ** 2 + t[i + 3 + k] ** 2 + t[i + 6 + k] ** 2 + s[k] ** 2);
    }
    const u = [bx - ax, by - ay, bz - az], v = [cx - ax, cy - ay, cz - az];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (let k = 0; k < 3; k++) alan[k] += n[k] / 2;
    alanTop += Math.hypot(...n) / 2;
    zmin = Math.min(zmin, az, bz, cz);
  }
  if (!(Math.abs(V) > 1e-6)) throw new Error('Hacim sıfır: STL kapalı bir katı değil');
  const f = Math.sign(V), ro = yogunluk_g_cm3 * 1e-3; // g/mm³
  const m = ro * V * f, c = M.map(x => x / V);
  const xx = ro * f * S[0] - m * c[0] ** 2, yy = ro * f * S[1] - m * c[1] ** 2, zz = ro * f * S[2] - m * c[2] ** 2;
  const h = c[2] - zmin, It = (xx + yy) / 2 + zz;
  return { m: m * 1e-3, Iz: (xx + yy) * 1e-9, It: It * 1e-9, Iuc: (It + m * h * h) * 1e-9, h: h * 1e-3,
    merkez: c, zmin, acik: Math.hypot(...alan) > 1e-3 * alanTop };
}

function zKirp(poly, z, ust) {
  const o = [], ic = p => (ust ? p[2] <= z : p[2] >= z);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (ic(a)) o.push(a);
    if (ic(a) !== ic(b)) { const k = (z - a[2]) / (b[2] - a[2]); o.push([a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1]), z]); }
  }
  return o;
}

// Her açı için dönme ekseninden en uzak nokta (m). z0..z1 uçtan ölçülen mm aralığıdır.
export function profil(t, merkez, zmin, z0, z1, N = 720) {
  const r = new Float64Array(N), TAU = 2 * Math.PI;
  for (let i = 0; i < t.length; i += 9) {
    let p = [0, 3, 6].map(k => [t[i + k] - merkez[0], t[i + k + 1] - merkez[1], t[i + k + 2] - zmin]);
    if (p.every(q => q[2] < z0) || p.every(q => q[2] > z1)) continue;
    if (p.some(q => q[2] < z0)) p = zKirp(p, z0, false);
    if (p.some(q => q[2] > z1)) p = zKirp(p, z1, true);
    for (let k = 0; k < p.length; k++) {
      const a = p[k], b = p[(k + 1) % p.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1) || 1;
      for (let j = 0; j <= n; j++) {
        const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n;
        const q = Math.floor(((Math.atan2(y, x) / TAU + 1) % 1) * N) % N, R = Math.hypot(x, y) * 1e-3;
        if (R > r[q]) r[q] = R;
      }
    }
  }
  const dolu = [...r.keys()].filter(i => r[i] > 0);
  if (!dolu.length) return r;
  for (let i = 0; i < N; i++) if (!r[i]) { let a = i, b = i; while (!r[(a + N) % N]) a--; while (!r[b % N]) b++;
    const A = r[(a + N) % N], B = r[b % N]; r[i] = -(A + (B - A) * (i - a) / (b - a)); }
  return r.map(Math.abs);
}

// Topacı z1'e (mm) kadar yatay dilimlere böler; her dilimin yüksekliği (m), dış hattı ve en büyük yarıçapı.
export function katmanlar(t, merkez, zmin, z1, K = 8) {
  const o = [];
  for (let k = 0; k < K; k++) { const prof = profil(t, merkez, zmin, z1 * k / K, z1 * (k + 1) / K), R = Math.max(...prof); if (R > 0) o.push({ z: z1 * (k + 0.5) / K * 1e-3, prof, R }); }
  return o;
}

// Ucun genişliği: en alt noktadan UC_DERINLIK (mm) yukarısına kadar, dönme ekseninden en uzak nokta (mm).
// Tam en alt nokta bir noktadır; baskı katmanı ve aşınma ucu yaklaşık bu kadar düzleştirir.
export const UC_DERINLIK = 0.1;
export function ucYaricapi(t, x0, y0, zust) {
  let r2 = 0; const bak = (x, y) => { const q = (x - x0) ** 2 + (y - y0) ** 2; if (q > r2) r2 = q; };
  for (let i = 0; i < t.length; i += 9) {
    if (t[i + 2] > zust && t[i + 5] > zust && t[i + 8] > zust) continue;
    for (let k = 0; k < 9; k += 3) {
      const a = i + k, b = i + (k + 3) % 9, za = t[a + 2], zb = t[b + 2];
      if (za <= zust) bak(t[a], t[a + 1]);
      if ((za <= zust) !== (zb <= zust)) { const s = (zust - za) / (zb - za); bak(t[a] + s * (t[b] - t[a]), t[a + 1] + s * (t[b + 1] - t[a + 1])); }
    }
  }
  return Math.sqrt(r2);
}

// Hava direnci için şekil toplamları (mm): R en büyük yarıçap,
// y = ∫r²·(1−n²)dA havanın yalayıp geçtiği yüzey, p = ∫r³·|n|³dA havayı iten yüzey (diş, kanat).
// n: yüz normalinin dönüş yönündeki bileşeni. Düz ya da yuvarlak yüzeyde 0, dönüşe dik duran kanatta 1.
export function havaOzellikleri(t, x0, y0) {
  let R = 0, y = 0, p = 0;
  for (let i = 0; i < t.length; i += 3) R = Math.max(R, Math.hypot(t[i] - x0, t[i + 1] - y0));
  for (let i = 0; i < t.length; i += 9) {
    const ax = t[i] - x0, ay = t[i + 1] - y0, ux = t[i + 3] - t[i], uy = t[i + 4] - t[i + 1], uz = t[i + 5] - t[i + 2], vx = t[i + 6] - t[i], vy = t[i + 7] - t[i + 1], vz = t[i + 8] - t[i + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, L = Math.hypot(nx, ny, ux * vy - uy * vx); if (!L) continue;
    // büyük üçgenler bölünür; yarıçap üçgen içinde çok değişmesin
    const n = Math.min(64, Math.ceil(12 * Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / R)), dA = L / 2 / (n * n);
    for (let a = 0; a < n; a++) for (let b = 0; b < 2 * (n - a) - 1; b++) {
      const k = b >> 1, f = b & 1 ? 2 / 3 : 1 / 3, s = (a + f) / n, q = (k + f) / n, x = ax + s * ux + q * vx, z = ay + s * uy + q * vy, r = Math.hypot(x, z); if (!r) continue;
      const c = Math.abs(x * ny - z * nx) / (r * L); y += dA * r * r * (1 - c * c); p += dA * r ** 3 * c ** 3;
    }
  }
  return { R, y, p };
}

// Yatınca yere ilk değen kenar: açı (rad) ve eksenden uzaklığı (m). Uç bölgesi sayılmaz.
export function yerAcisi(t, merkez, zmin) {
  let R = 0, en = 1.2, r0 = 0; const n = t.length;
  for (let i = 0; i < n; i += 3) R = Math.max(R, Math.hypot(t[i] - merkez[0], t[i + 1] - merkez[1]));
  for (let i = 0; i < n; i += 3) { const r = Math.hypot(t[i] - merkez[0], t[i + 1] - merkez[1]); if (r < 0.35 * R) continue;
    const a = Math.atan2(t[i + 2] - zmin, r); if (a < en) { en = a; r0 = r; } }
  return { yerQ: Math.sin(en), yerR: (r0 || R) * 1e-3 };
}
