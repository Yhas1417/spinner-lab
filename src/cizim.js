// İlk maçın yolu (solda) ve devir-zaman grafiği (sağda).
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function svg(iz, a, b, R) {
  const renk = ['#e4002b', '#2563c9'], son = iz.at(-1), T = Math.max(son?.[0] || 0, 0.1), M = Math.max(1, ...iz.map(p => Math.max(p[3], p[6])));
  const yol = (fx, fy) => iz.map((p, i) => `${i ? 'L' : 'M'}${fx(p).toFixed(1)},${fy(p).toFixed(1)}`).join('');
  const cizgi = (d, i, w) => `<path d="${d}" fill="none" stroke="${renk[i]}" stroke-width="${w}"/>`;
  const P = [0, 1].map(i => cizgi(yol(p => 200 + p[1 + 3 * i] / R * 170, p => 210 - p[2 + 3 * i] / R * 170), i, 1) + cizgi(yol(p => 460 + p[0] / T * 320, p => 380 - p[3 + 3 * i] / M * 330), i, 2.5)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420" font-family="sans-serif" font-size="13"><rect width="800" height="420" fill="#fff"/><circle cx="200" cy="210" r="170" fill="#f2f2f2" stroke="#111"/><path d="M460 50V380H780" fill="none" stroke="#111"/>${P}
<text x="20" y="24" fill="${renk[0]}">${esc(a)}</text><text x="380" y="24" text-anchor="end" fill="${renk[1]}">${esc(b)}</text><text x="460" y="40">${Math.round(M)} rpm</text><text x="780" y="398" text-anchor="end">${T.toFixed(1)} s</text></svg>`;
}
