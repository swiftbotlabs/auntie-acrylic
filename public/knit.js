// The sweater: one renderer for the browser (canvas) and the server (PNG).
// plan() decides every stitch from a seed, paint() draws the stitches into an RGBA buffer. No dependencies.
export const COLS = 104, ROWS = 80, SW = 10, SH = 8, PAD = 26;
export const WIDTH = COLS * SW + PAD * 2, HEIGHT = ROWS * SH + PAD * 2 + 6;
const KEYS = 'abcdefghijklmnopqrstuvwxyz';

export function rng(text) { // small seeded generator, so the same present always gives the same sweater
  let h = 2166136261;
  for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hue = ([r, g, b]) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (d < 18) return null; const h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
const sat = ([r, g, b]) => { const M = Math.max(r, g, b); return M ? (M - Math.min(r, g, b)) / M : 0; };
const far = (a, b) => Math.sqrt(2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2) / 765;
// Two loud colours clash most when both are saturated and their hues sit 50 to 170 degrees apart.
export function clash(a, b) { const x = hue(a), y = hue(b); if (x === null || y === null) return 0.15; const d = Math.min(Math.abs(x - y), 360 - Math.abs(x - y)); const s = d < 25 ? 0.15 : d < 50 ? 0.55 : d < 170 ? 1 : 0.8; return s * sat(a) * sat(b); }

const FONT = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '1000111011101011000110001', N: '10011101101110011001', O: '010101101101010', P: '110101110100100', Q: '010101101011001', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '1000110001101011101110001', X: '101101010101101', Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010', 8: '010101010101010', 9: '010101011001110', '!': '010010010000010', '?': '110001010000010', '&': '010101010101011', '-': '000000111000000', "'": '010010000000000' };
const span = (s) => [...s].reduce((n, c) => n + (FONT[c]?.length || 10) / 5 + 1, -1); // stitches a word needs, with one between letters
const ROOM = 52;
/** Capital letters without accents: "café" is knitted as CAFE. */
export const plain = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
export function lines(label) {
  const words = plain(label).replace(/[^A-Z0-9!?&' -]/g, '').split(/\s+/).filter(Boolean).map((w) => { while (span(w) > ROOM) w = w.slice(0, -1); return w; });
  const out = ['']; for (const w of words) { const l = out[out.length - 1]; if (!l) out[out.length - 1] = w; else if (span(l + ' ' + w) <= ROOM) out[out.length - 1] = l + ' ' + w; else out.push(w); }
  return out.slice(0, 2);
}

/** A word as rows of 0 and 1, for signs. */
export const word = (s) => Array.from({ length: 5 }, (_, y) => [...s].map((c) => { const g = FONT[c], w = (g?.length || 10) / 5; return g ? g.slice(y * w, y * w + w) : '0'.repeat(w); }).join('0'));

const PATTERNS = {
  stripes: (x, y, k) => k[Math.floor(y / 3) % 3],
  zigzag: (x, y, k) => k[Math.floor((y + Math.abs((x % 10) - 5)) / 3) % 3],
  candy: (x, y, k) => k[Math.floor((x + y) / 4) % 2],
  checks: (x, y, k) => k[(Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? 0 : (x + y) % 2 ? 1 : 0],
  dots: (x, y, k) => ((x + (Math.floor(y / 6) % 2) * 4) % 8 < 3 && y % 6 < 3 ? k[1] : k[0]),
  argyle: (x, y, k) => { const u = Math.abs((x % 14) - 7), v = Math.abs((y % 14) - 7); return u === v ? k[2] : u + v < 7 ? k[1] : k[0]; },
  hearts: (x, y, k) => (['01010', '11111', '11111', '01110', '00100'][y % 8]?.[(x + (Math.floor(y / 8) % 2) * 4) % 8] === '1' ? k[1] : k[0]),
  trees: (x, y, k) => { const t = ['0001000', '0011100', '0001000', '0011100', '0111110', '0011100', '0111110', '1111111', '0001000'][y % 11]; return t?.[x % 9] === '1' ? k[y % 11 === 8 ? 2 : 1] : k[0]; },
};
const FLAKE = ['0010100', '1001001', '0101010', '0010100', '0101010', '1001001', '0010100'];

/** Which part of the sweater a stitch belongs to: body, left, right (sleeves), neck, hem, cuff, or null. */
export function part(x, y) {
  const c = (COLS - 1) / 2, d = Math.abs(x - c);
  const top = 5 + Math.max(0, d - 11) * 0.16;
  const hole = (d / 11) ** 2 + ((y - 4) / 7.5) ** 2, collar = (d / 14.5) ** 2 + ((y - 4) / 11) ** 2;
  if (d <= 28 && y >= top && y < ROWS) {
    if (hole < 1) return null;
    if (collar < 1) return 'neck';
    return y >= ROWS - 7 ? 'hem' : 'body';
  }
  const outer = 28 + (y - 8) * 0.37, inner = outer - 17.5;
  if (y >= 8.5 && y <= 67 && d <= Math.min(outer, 51.6) && d >= Math.max(28, inner)) return y > 61 ? 'cuff' : x < c ? 'left' : 'right';
  return null;
}

/** The whole sweater as data. chart: ["..ab", ...], yarn: [{name,hex}]. */
export function plan({ chart, chart2, label, yarn, seed }) {
  const r = rng(seed || label), C = yarn.map((y) => rgb(y.hex));
  const used = {}; for (const row of chart) for (const ch of row) if (ch !== '.') { const i = KEYS.indexOf(ch); used[i] = (used[i] || 0) + 1; }
  const total = Object.values(used).reduce((a, b) => a + b, 0) || 1;
  const rank = (score) => C.map((_, i) => i).sort((a, b) => score(b) - score(a));
  // Panel: must let the present be seen. Everything else: must hurt.
  const see = (i) => Object.entries(used).reduce((s, [k, n]) => s + (n / total) * Math.min(far(C[i], C[k]), 0.75), 0) + r() * 0.06 + sat(C[i]) * 0.12;
  const panel = rank(see)[0];
  const loud = rank((i) => clash(C[i], C[panel]) + r() * 0.75).filter((i) => i !== panel && sat(C[i]) > 0.5);
  const [base, second, third, fourth] = loud, light = rank((i) => far(C[i], C[base]) + r() * 0.1).find((i) => i !== panel);
  const readable = rank((i) => far(C[i], C[second]))[0]; // the label must be legible, vanity demands it
  const names = Object.keys(PATTERNS), pick = () => names.splice(Math.floor(r() * names.length), 1)[0];
  const body = pick(), left = pick(), right = pick(), rib = [third, fourth, light];
  const ch = Math.min(chart.length, 24), cw = Math.min(chart[0].length, 26), cx0 = Math.round((COLS - cw) / 2), text = lines(label);
  const py0 = 18, py1 = 18 + 28, cy0 = Math.round((py0 + py1 - ch) / 2);
  const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(-1));
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const p = part(x, y); if (!p) continue;
    let c;
    if (p === 'neck') c = rib[Math.floor(x / 2) % 2];
    else if (p === 'hem') c = rib[Math.floor(x / 2) % 3];
    else if (p === 'cuff') c = rib[(Math.floor(x / 2) + 1) % 3];
    else if (p === 'left') c = PATTERNS[left](x, y, [second, light, fourth]);
    else if (p === 'right') c = PATTERNS[right](x, y, [fourth, light, base]);
    else {
      c = PATTERNS[body](x, y, [base, light, third]);
      const bx = x - 24;
      const inPanel = x >= cx0 - 3 - (26 - cw) / 2 && x < cx0 + cw + 3 + (26 - cw) / 2 && y >= py0 && y < py1;
      const edge = x >= cx0 - 5 - (26 - cw) / 2 && x < cx0 + cw + 5 + (26 - cw) / 2 && y >= py0 - 2 && y < py1 + 2;
      if (edge && !inPanel) c = (x + y) % 2 ? second : light;
      if (inPanel) { c = panel; const k = chart[y - cy0]?.[x - cx0]; if (k && k !== '.') c = KEYS.indexOf(k); }
      if (!edge && y >= py0 + 4 && y < py0 + 4 + 21 && bx >= 0) { // snowflakes left and right of the panel
        const sx = x < COLS / 2 ? bx - 1 : COLS - 25 - x, sy = (y - py0 - 4) % 14; if (sx >= 0 && sx < 7 && sy < 7) c = FLAKE[sy][sx] === '1' ? light : base;
      }
      if (y >= py1 + 3 && y < py1 + 3 + text.length * 7 + 1) { // the label, on a plain band
        c = second; const ty = y - py1 - 4, li = Math.floor(ty / 7), s = text[li];
        if (s && ty >= 0 && ty % 7 < 5) { let tx = x - Math.round((COLS - span(s)) / 2); for (const l of s) { const g = FONT[l], w = (g?.length || 10) / 5; if (tx >= 0 && tx < w && g?.[(ty % 7) * w + tx] === '1') c = readable; tx -= w + 1; } }
      }
    }
    grid[y][x] = c;
  }
  // three extras nobody asked for
  const lights = []; for (let i = 0; i < 26; i++) { const t = i / 25, x = 25 + t * 53, y = 15.5 + Math.sin(t * Math.PI * 5) * 1.6; if (part(Math.round(x), Math.round(y)) === 'body') lights.push([x, y, i % 4]); }
  const poms = [[24, 71.5], [33, 72.5], [42, 71.5], [61, 72.5], [70, 71.5], [79, 72.5], [51.5, 72.5]].map(([x, y], i) => [x, y, [second, light, panel, base][i % 4]]);
  const face = [cx0 + cw / 2, cy0 + ch * 0.36];
  const count = {}; let stitches = 0; for (const row of grid) for (const c of row) if (c >= 0) { count[c] = (count[c] || 0) + 1; stitches++; }
  const top = Object.keys(count).map(Number).sort((a, b) => count[b] - count[a]).slice(0, 6); let s = 0, n = 0;
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) { s += clash(C[top[i]], C[top[j]]); n++; }
  return { grid, lights, poms, face, colours: top.map((i) => yarn[i].name), stitches, patterns: [body, left, right], ugliness: Math.min(100, Math.round(52 + (s / n) * 62)), chart2: chart2 || null };
}

const mask = (() => { // one knitted V: how much yarn covers each pixel, and how the light falls on it
  const h = Math.round(SH * 1.75), out = []; const leg = (x, y, side) => { const px = (x - (side < 0 ? SW * 0.27 : SW * 0.73)), py = y - h * 0.5, a = side * -0.42; const u = px * Math.cos(a) + py * Math.sin(a), v = -px * Math.sin(a) + py * Math.cos(a); return 1 - ((u / (SW * 0.27)) ** 2 + (v / (h * 0.52)) ** 2); };
  for (let y = 0; y < h; y++) for (let x = 0; x < SW; x++) { const a = leg(x + 0.5, y + 0.5, -1), b = leg(x + 0.5, y + 0.5, 1), m = Math.max(a, b); if (m > -0.12) out.push([x, y, Math.min(1, (m + 0.12) * 4), 0.66 + 0.46 * Math.sqrt(Math.max(0, m)) - (y / h) * 0.1]); }
  return out;
})();
const put = (buf, x, y, c, a, l) => { if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return; const i = (y * WIDTH + x) * 4, A = buf[i + 3] / 255, o = a + A * (1 - a); for (let k = 0; k < 3; k++) buf[i + k] = (Math.min(255, c[k] * l) * a + buf[i + k] * A * (1 - a)) / (o || 1); buf[i + 3] = o * 255; };

/** Draws rows from..to (top to bottom) of the plan into an RGBA buffer. */
export function paint(p, yarn, buf = new Uint8ClampedArray(WIDTH * HEIGHT * 4), from = 0, to = ROWS) {
  const C = yarn.map((y) => rgb(y.hex)), r = rng('fuzz' + from);
  for (let y = from; y < to; y++) for (let x = 0; x < COLS; x++) {
    const c = p.grid[y][x]; if (c < 0) continue; const X = PAD + x * SW, Y = PAD + y * SH;
    for (let j = 0; j < SH + 1; j++) for (let i = 0; i < SW; i++) put(buf, X + i, Y + j, C[c], 1, 0.42);
  }
  for (let y = from; y < to; y++) for (let x = 0; x < COLS; x++) {
    const c = p.grid[y][x]; if (c < 0) continue; const X = PAD + x * SW, Y = PAD + y * SH - 3, t = 0.93 + r() * 0.13;
    for (const [i, j, a, l] of mask) put(buf, X + i, Y + j, C[c], a, l * t);
    if (r() < 0.16) { let fx = X + r() * SW, fy = Y + r() * SH; const dx = r() - 0.5, dy = r() - 0.5; for (let k = 0; k < 7; k++) { put(buf, Math.round(fx), Math.round(fy), C[c], 0.35, 1.35); fx += dx * 1.6; fy += dy * 1.6; } }
  }
  return buf;
}
export function pompoms(p, yarn, buf) {
  const C = yarn.map((y) => rgb(y.hex)), r = rng('poms');
  for (const [gx, gy, c] of p.poms) { const X = PAD + gx * SW, Y = PAD + gy * SH; for (let n = 0; n < 900; n++) { const a = r() * 6.283, len = 9 + r() * 13, l = 0.62 + r() * 0.62; for (let k = n < 500 ? 0 : len * 0.4; k < len; k++) put(buf, Math.round(X + Math.cos(a) * k), Math.round(Y + Math.sin(a) * k), C[c], 0.5, l * (0.75 + k / 60)); } }
  return buf;
}
export const LED = ['#ff3b30', '#36e25c', '#ffd60a', '#3fa9ff'];
export function leds(p, buf) { for (const [gx, gy, k] of p.lights) { const X = PAD + gx * SW, Y = PAD + gy * SH, c = rgb(LED[k]); for (let j = -20; j <= 20; j++) for (let i = -20; i <= 20; i++) { const d = Math.hypot(i, j); if (d < 20) put(buf, Math.round(X + i), Math.round(Y + j), d < 3 ? [255, 255, 240] : c, d < 6 ? 0.97 : 0.55 * (1 - d / 20) ** 1.6, 1); } } return buf; }
export function eyes(p, buf, look = [0.4, 0.5]) { for (const s of [-1, 1]) { const X = PAD + p.face[0] * SW + s * 25, Y = PAD + p.face[1] * SH, R = s < 0 ? 23 : 19; for (let j = -R - 2; j <= R + 2; j++) for (let i = -R - 2; i <= R + 2; i++) { const d = Math.hypot(i, j), q = Math.hypot(i - look[0] * R * 0.4, j - look[1] * R * 0.4); if (d < R + 2) put(buf, Math.round(X + i), Math.round(Y + j), d > R ? [40, 36, 48] : q < R * 0.52 ? [18, 16, 24] : [252, 252, 250], Math.min(1, R + 2 - d), 1); } } return buf; }
