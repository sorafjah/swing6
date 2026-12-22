// まちを つくる（かたちの データ・あたり判定・みため）
import { THREE, V3, U, patch, share, rng, clamp, lerp, smooth, bake, col, put, G, modelMat, canvasTex } from 'core';
export const P = 84, N = 12, HALF = 504, LAND = 556, ROAD = 13, RIVER_X = 210, RIVER_W = 29;
export const stX = k => k * P;                       // とおりの まんなか
const bc = i => (i - 5.5) * P;                       // ブロックの まんなか
const R = rng(20261222), rr = (a, b) => a + R() * (b - a), pick = a => a[Math.floor(R() * a.length)];

/* ---------- あたり判定 ---------- */
export const cols = []; const grid = new Map(), CELL = 42;
const gk = (a, b) => (a + 500) * 1000 + b + 500;
export function addCol(x, y0, z, w, h, d, tag) {
  const c = { x0: x - w / 2, x1: x + w / 2, y0, y1: y0 + h, z0: z - d / 2, z1: z + d / 2, tag }; cols.push(c);
  for (let a = Math.floor((c.x0 - 2) / CELL); a <= Math.floor((c.x1 + 2) / CELL); a++) for (let b = Math.floor((c.z0 - 2) / CELL); b <= Math.floor((c.z1 + 2) / CELL); b++) { const k = gk(a, b); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
  return c;
}
const NONE = [];
export const near = (x, z) => grid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE;
export function isWater(x, z) {
  if (Math.max(Math.abs(x), Math.abs(z)) > LAND) return !(Math.abs(x) < 14 && Math.abs(z) < 580) && !(Math.abs(z) < 14 && Math.abs(x) < 580);
  if (Math.abs(x - RIVER_X) > RIVER_W) return false;
  const q = Math.abs(z - Math.round(z / P) * P); return !(q < 9 && Math.abs(z) < HALF + 10);
}
export function floorAt(x, z, y) { let f = 0; for (const c of near(x, z)) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && c.y1 <= y + 0.5 && c.y1 > f) f = c.y1; return f; }
// よこむきの レイ。みつけた いちばん ちかい かべ（たかさが yMin より うえの もの）
export function ray2(x, z, dx, dz, far, yMin) {
  let best = null, bt = far;
  for (const c of cols) {
    if (c.y1 < yMin) continue;
    let t0 = 0, t1 = bt, ax = 0;
    if (Math.abs(dx) < 1e-6) { if (x < c.x0 || x > c.x1) continue; } else { let a = (c.x0 - x) / dx, b = (c.x1 - x) / dx; if (a > b) [a, b] = [b, a]; if (a > t0) { t0 = a; ax = 0; } if (b < t1) t1 = b; }
    if (t0 > t1) continue;
    if (Math.abs(dz) < 1e-6) { if (z < c.z0 || z > c.z1) continue; } else { let a = (c.z0 - z) / dz, b = (c.z1 - z) / dz; if (a > b) [a, b] = [b, a]; if (a > t0) { t0 = a; ax = 1; } if (b < t1) t1 = b; }
    if (t0 > t1 || t0 <= 0.01 || t0 >= bt) continue;
    bt = t0; best = { t: t0, c, nx: ax ? 0 : -Math.sign(dx), nz: ax ? -Math.sign(dz) : 0 };
  }
  return best;
}
export function ray3(p, d, far) {   // カメラや みとおし ようの レイ
  let bt = far;
  for (const c of cols) {
    let t0 = 0, t1 = bt;
    for (const [o, v, a, b] of [[p.x, d.x, c.x0, c.x1], [p.y, d.y, c.y0, c.y1], [p.z, d.z, c.z0, c.z1]]) {
      if (Math.abs(v) < 1e-6) { if (o < a || o > b) { t0 = 1; t1 = 0; break; } continue; }
      let q = (a - o) / v, w = (b - o) / v; if (q > w) [q, w] = [w, q]; if (q > t0) t0 = q; if (w < t1) t1 = w; if (t0 > t1) break;
    }
    if (t0 <= t1 && t0 < bt) bt = t0;
  }
  return bt;
}

/* ---------- はこの リスト（ぜんぶ 1かいで えがく） ---------- */
// style 0:まど 1:よこながの まど 2:ガラス 3:マンション 4:むじ 5:ひかる むじ
const boxes = [], cyls = [], trees = [], signsV = [], signsH = [], lamps = [];
const box = (x, y0, z, w, h, d, c, style = 4, o = {}) => { boxes.push({ x, y: y0 + h / 2, z, w, h, d, c, style, seed: R(), base: o.base ?? 0, ry: o.ry || 0, rx: o.rx || 0, rz: o.rz || 0 }); };
const cyl = (x, y0, z, r, h, c) => cyls.push({ x, y: y0 + h / 2, z, r, h, c });
const beam = (a, b, t, c, style = 4) => { const d = b.clone().sub(a), l = d.length(), m = a.clone().add(b).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.divideScalar(l)); boxes.push({ x: m.x, y: m.y, z: m.z, w: t, h: l, d: t, c, style, seed: R(), base: 50, q }); };
const PAL = [0xf2dcc0, 0xe8b48c, 0xd98a6a, 0xc9d3cf, 0x8fb0b5, 0xf5efe2, 0xb9705c, 0xd8c49a, 0x9aa7bd, 0xe6a9a0];
const GLS = [0x2f5d6e, 0x3a4f78, 0x2c6a66, 0x51486f, 0x4b6f8c];

function roofStuff(x, y, z, w, d, big) {
  const n = 1 + Math.floor(R() * (big ? 5 : 3));
  for (let i = 0; i < n; i++) { const a = rr(1.6, 4), b = rr(1.4, 3); box(x + rr(-0.34, 0.34) * w, y, z + rr(-0.34, 0.34) * d, a, b, rr(1.6, 4), pick([0xb8bfc4, 0xd7d2c6, 0x8d99a3])); }
  if (R() < 0.45) { const tx = x + rr(-0.3, 0.3) * w, tz = z + rr(-0.3, 0.3) * d; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(tx + a, y, tz + b, 0.25, 2.4, 0.25, 0x6d6a70); cyl(tx, y + 2.4, tz, 1.9, 3, pick([0xc97b4e, 0x7f9aa8, 0xe9e1d0])); }
  if (R() < 0.4) { const ax = x + rr(-0.3, 0.3) * w, az = z + rr(-0.3, 0.3) * d, h = rr(6, 14); box(ax, y, az, 0.28, h, 0.28, 0xe8e4dc); box(ax, y + h, az, 0.6, 0.6, 0.6, 0xff4a30, 5); }
}
function parapet(x, y, z, w, d, c) { const t = 0.7, h = 1.1; box(x, y, z - d / 2 + t / 2, w, h, t, c); box(x, y, z + d / 2 - t / 2, w, h, t, c); box(x - w / 2 + t / 2, y, z, t, h, d - 2 * t, c); box(x + w / 2 - t / 2, y, z, t, h, d - 2 * t, c); }
function building(x, z, w, d, h) {
  const glass = h > 55 ? R() < 0.6 : R() < 0.15, c = glass ? pick(GLS) : pick(PAL), style = glass ? 2 : (h < 38 ? pick([0, 3, 3]) : pick([0, 1, 1]));
  let y = 0, cw = w, cd = d;
  const tiers = h > 80 ? 3 : h > 48 ? (R() < 0.6 ? 2 : 1) : 1, hs = tiers === 3 ? [0.55, 0.3, 0.15] : tiers === 2 ? [0.7, 0.3] : [1];
  hs.forEach((f, i) => {
    const th = h * f; box(x, y, z, cw, th, cd, c, style, { base: y }); addCol(x, y, z, cw, th, cd, 'b'); y += th;
    if (i < hs.length - 1) { box(x, y - 0.1, z, cw + 0.8, 0.9, cd + 0.8, glass ? 0xd9d4c8 : 0xf3ead8); const s = rr(0.68, 0.82); cw *= s; cd *= s; }
  });
  parapet(x, y, z, cw, cd, glass ? 0xcfd5d6 : c); roofStuff(x, y, z, cw * 0.8, cd * 0.8, h > 50);
  if (h > 95) { box(x, y, z, cw * 0.3, 7, cd * 0.3, 0xe6e2d8); box(x, y + 7, z, 0.8, 22, 0.8, 0xf4f0e6); box(x, y + 29, z, 1.4, 1.4, 1.4, 0xff4a30, 5); }
  // かんばん
  if (h > 20 && h < 90 && R() < 0.75) {
    const sx = Math.abs(x) % P > P / 2 ? 1 : -1, sd = R() < 0.5, sg = Math.sign(sd ? x - nearestSt(x) : z - nearestSt(z)) || sx, vh = Math.min(16, h * hs[0] * 0.55), vy = 6 + vh / 2 + rr(0, Math.max(0, h * hs[0] * 0.8 - vh - 8));
    const o = sd ? { x: x - sg * (w / 2 + 1.5), z: z + rr(-0.35, 0.35) * d, ry: 0 } : { x: x + rr(-0.35, 0.35) * w, z: z - sg * (d / 2 + 1.5), ry: Math.PI / 2 };
    signsV.push({ ...o, y: vy, w: vh / 4.4, h: vh, i: Math.floor(R() * 8) });
  }
  if (h > 24 && h < 75 && R() < 0.32) { const sw = Math.min(cw, 20) * 0.92, ry = pick([0, Math.PI / 2]); signsH.push({ x, y: y + 2.2 + sw / 8, z, w: sw, h: sw / 4, i: Math.floor(R() * 8), ry }); for (const k of [-0.35, 0.35]) box(x + (ry ? 0 : k * sw), y, z + (ry ? k * sw : 0), 0.4, 3, 0.4, 0x5b5560); }
}
const nearestSt = v => Math.round(v / P) * P;

/* ---------- ブロックを ならべる ---------- */
export const types = []; for (let i = 0; i < N; i++) { types.push([]); for (let j = 0; j < N; j++) types[i].push('b'); }
const SP = { '5,5': 'tower', '10,3': 'wheel', '2,8': 'pagoda', '3,3': 'site', '7,9': 'site', '10,8': 'site', '6,8': 'park', '1,2': 'park', '10,10': 'park', '5,1': 'park' };
export const tramps = [], golds = [], spinners = [], balloons = [];
const tree = (x, z, s = 1, y = 0) => trees.push({ x, y, z, s: s * rr(0.8, 1.25), c: R() < 0.45 ? pick([0xf2b02c, 0xe98a25, 0xd9572c]) : pick([0x5f9a4c, 0x4c8a55, 0x7dab47]) });
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  const x = bc(i), z = bc(j), t = i === 8 ? 'river' : SP[i + ',' + j] || 'b'; types[i][j] = t;
  if (t === 'river') continue;
  if (t === 'b') {
    const dist = Math.hypot(x + 42, z + 42), dn = Math.exp(-((dist / 250) ** 2)), H = () => lerp(30, 100, dn) * rr(0.72, 1.3), B = 58, k = R();
    if (dn > 0.45 && k < 0.45) building(x, z, rr(42, 52), rr(42, 52), H() * 1.12);
    else if (k < 0.72) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { if (R() < 0.08) { for (let q = 0; q < 4; q++) tree(x + a * 14.5 + rr(-9, 9), z + b * 14.5 + rr(-9, 9)); continue; } building(x + a * 14.75, z + b * 14.75, rr(23, 27), rr(23, 27), H() * 0.86); }
    else { const v = R() < 0.5; for (const a of [-1, 1]) building(x + (v ? a * 14.75 : 0), z + (v ? 0 : a * 14.75), v ? rr(23, 27) : B - 6, v ? B - 6 : rr(23, 27), H()); }
  }
  if (t === 'park') { tramps.push({ x, z, y: 0 }); for (let q = 0; q < 16; q++) { const a = q / 16 * 6.283 + rr(-0.1, 0.1), r = rr(17, 25); tree(x + Math.cos(a) * r, z + Math.sin(a) * r, 1.2); } }
  if (t === 'site') {
    const h = rr(42, 60), nf = Math.round(h / 7), w = 17; const C = 0xd96a34;
    for (let f = 0; f <= nf; f++) { const y = f * 7; for (const s of [-1, 1]) { if (f) { box(x + s * w, y, z, 0.9, 0.9, w * 2, C); box(x, y, z + s * w, w * 2, 0.9, 0.9, C); } if (f && f < nf) box(x, y, z + s * w * 0.33, w * 2, 0.6, 0.6, C); } if (f && f < nf - 2) box(x, y + 0.5, z, w * 2, 0.5, w * 2, 0xb9b0a2); }
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) box(x + a * w, 0, z + b * w, 1.2, nf * 7, 1.2, C);
    addCol(x, 0, z, w * 2, (nf - 2) * 7 + 7, w * 2, 'b');
    const cx = x + 23, cz = z + 23, ch = h + 42, Y = 0xf4b92a;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(cx + a, 0, cz + b, 0.4, ch, 0.4, Y);
    for (let y = 0; y < ch - 3; y += 4) { const s = (y / 4) % 2 ? 1 : -1; beam(new V3(cx - s, y, cz - 1), new V3(cx + s, y + 4, cz - 1), 0.22, Y); beam(new V3(cx - s, y, cz + 1), new V3(cx + s, y + 4, cz + 1), 0.22, Y); beam(new V3(cx - 1, y, cz - s), new V3(cx - 1, y + 4, cz + s), 0.22, Y); }
    addCol(cx, 0, cz, 2.6, ch, 2.6, 'crane'); box(cx, ch, cz, 3.4, 3.4, 3.4, 0xf0ece2);
    const jl = 58, jx = cx - jl / 2 + 10; for (const [oy, oz] of [[0, -0.9], [0, 0.9], [1.7, 0]]) box(jx, ch + 3.5 + oy, cz + oz, jl, 0.35, 0.35, Y);
    for (let q = 0; q < 14; q++) beam(new V3(cx + 10 - q * 4, ch + 3.7, cz - 0.9), new V3(cx + 8 - q * 4, ch + 5.3, cz), 0.2, Y);
    addCol(jx, ch + 3.2, cz, jl, 2.4, 2.2, 'crane'); box(cx + 8, ch + 1.4, cz, 4, 2.6, 2.6, 0x9aa0a6); box(cx, ch + 3.4, cz, 0.5, 8, 0.5, Y); beam(new V3(cx, ch + 11, cz), new V3(cx - 32, ch + 5.2, cz), 0.14, 0x554f55); beam(new V3(cx, ch + 11, cz), new V3(cx + 9, ch + 4, cz), 0.14, 0x554f55);
  }
}
// がいろじゅ・がいとう
for (let k = -6; k <= 6; k++) for (let s = -HALF + 26; s < HALF - 20; s += 21) {
  const q = Math.abs(s - nearestSt(s)); if (q < 15) continue;
  for (const sd of [-1, 1]) {
    const a = stX(k) + sd * 10.6; if (R() < 0.5) { if (!isWater(a, s) && R() < 0.62) tree(a, s, 0.72); } else if (!isWater(a, s)) lamps.push([a, s, sd, 0]);
    if (R() < 0.5) { if (!isWater(s, a) && R() < 0.62) tree(s, a, 0.72); } else if (!isWater(s, a)) lamps.push([s, a, sd, 1]);
  }
}
for (const [x, z, sd, v] of lamps) { box(x, 0, z, 0.22, 7, 0.22, 0x4d5663); box(x - (v ? 0 : sd * 1.2), 6.9, z - (v ? sd * 1.2 : 0), v ? 0.3 : 2.6, 0.2, v ? 2.6 : 0.3, 0x4d5663); box(x - (v ? 0 : sd * 2.2), 6.6, z - (v ? sd * 2.2 : 0), 0.8, 0.3, 0.8, 0xffd9a0, 5); }
// どうろの うえの トランポリン
for (const [a, b] of [[0, 3], [-3, 1], [3, -3], [-4, -4], [1, -5], [4, 4], [-2, 4], [5, 0]]) tramps.push({ x: stX(a), z: stX(b) + 42, y: 0 });
// うみべの なみき
for (let s = -540; s <= 540; s += 15) for (const e of [-1, 1]) { if (Math.abs(s) < 24) continue; if (!isWater(s, e * 536) && Math.abs(s - RIVER_X) > 34) tree(s, e * 536, 0.9); if (Math.abs(s) < 525) tree(e * 536, s, 0.9); }

/* ---------- めじるしの たてもの ---------- */
export const LM = { tower: { x: bc(5), z: bc(5), top: 171 }, wheel: { x: bc(10), z: bc(3), y: 46, r: 37 }, pagoda: { x: bc(2), z: bc(8) } };
{ // いとまきタワー
  const { x, z } = LM.tower, C = 0xf6efe2, O = 0xff7430, leg = y => lerp(21, 3.4, Math.pow(y / 128, 0.62));
  let py = 0; for (const y of [13, 25, 37, 49, 61, 73, 85, 97, 109, 120, 130]) {
    const a = leg(py), b = leg(y), tc = Math.floor(py / 26) % 2 ? O : C;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(new V3(x + u * a, py, z + v * a), new V3(x + u * b, y, z + v * b), lerp(2.2, 1, y / 130), tc);
    for (let q = 0; q < 4; q++) { const c1 = [[-1, -1], [1, -1], [1, 1], [-1, 1]][q], c2 = [[1, -1], [1, 1], [-1, 1], [-1, -1]][q]; if (py > 0) { beam(new V3(x + c1[0] * a, py, z + c1[1] * a), new V3(x + c2[0] * b, y, z + c2[1] * b), 0.6, tc); beam(new V3(x + c2[0] * a, py, z + c2[1] * a), new V3(x + c1[0] * b, y, z + c1[1] * b), 0.6, tc); } beam(new V3(x + c1[0] * b, y, z + c1[1] * b), new V3(x + c2[0] * b, y, z + c2[1] * b), 0.8, tc); }
    py = y;
  }
  box(x, 0, z, 5, 130, 5, 0x9fb2b8, 1); addCol(x, 0, z, 6.5, 130, 6.5, 'b'); box(x, 48, z, 24, 5, 24, 0x36546a, 2); box(x, 53, z, 25.5, 0.8, 25.5, C); box(x, 47.4, z, 25.5, 0.8, 25.5, C); addCol(x, 47.4, z, 25.5, 6.4, 25.5, 'b');
  cyl(x, 130, z, 15, 3, C); cyl(x, 133, z, 13, 0.8, O); cyl(x, 153, z, 15, 3, C); box(x, 156, z, 2.4, 15, 2.4, C); box(x, 171, z, 0.9, 18, 0.9, O); box(x, 189, z, 2, 2, 2, 0xff4a30, 5);
  addCol(x, 130, z, 24, 26, 24, 'b');
  for (let q = 0; q < 6; q++) { const a = q / 6 * 6.283; cyl(x + Math.cos(a) * 24, 0, z + Math.sin(a) * 24, 1, 1, C); tree(x + Math.cos(a + 0.5) * 26, z + Math.sin(a + 0.5) * 26, 0.9); }
}
{ // ごじゅうのとう
  const { x, z } = LM.pagoda, C = 0xb8412f, W = 0xf3e8d2; box(x, 0, z, 26, 2, 26, 0xb6b0a6); let y = 2;
  for (let f = 0; f < 5; f++) { const s = 15 - f * 1.7; box(x, y, z, s, 5.4, s, W); for (const a of [-1, 0, 1]) for (const b of [-1, 1]) { box(x + a * s / 2, y, z + b * s / 2, 0.7, 5.4, 0.7, C); box(x + b * s / 2, y, z + a * s / 2, 0.7, 5.4, 0.7, C); } box(x, y + 0.9, z, s + 0.5, 0.5, s + 0.5, C); addCol(x, y, z, s + 3, 8.4, s + 3, 'b'); y += 8.4; }
  box(x, y, z, 0.5, 11, 0.5, 0xe0a93a); LM.pagoda.top = y;
  for (const s of [-1, 1]) { box(x + s * 6, 0, z + 34, 1.1, 11, 1.1, C); } box(x, 9.8, z + 34, 17, 1.1, 1.3, C); box(x, 7.4, z + 34, 13, 0.8, 0.8, C); box(x, 10.9, z + 34, 18.5, 0.7, 1.7, 0x3a3540);
  for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283 + 0.26; if (Math.abs(Math.sin(a) - 1) < 0.1) continue; tree(x + Math.cos(a) * 24, z + Math.sin(a) * 24, 1.15); }
}
{ // つりばし（かわの まんなか）
  const C = 0xe9573f; for (const s of [-1, 1]) for (const b of [-1, 1]) { const x = RIVER_X + s * 24, z = b * 10.5; box(x, 0, z, 2.4, 62, 2.4, C); addCol(x, 0, z, 3, 62, 3, 'b'); }
  for (const s of [-1, 1]) for (const y of [16, 36, 58]) { box(RIVER_X + s * 24, y, 0, 2, 2.4, 21, C); addCol(RIVER_X + s * 24, y, 0, 2.4, 2.4, 21, 'b'); }
  for (const b of [-1, 1]) { const f = t => new V3(RIVER_X + t * 24, 14 + 47 * t * t, b * 10.5); for (let q = -10; q < 10; q++) { beam(f(q / 10), f((q + 1) / 10), 0.55, C); beam(new V3(f(q / 10).x, 1, b * 10.5), f(q / 10), 0.16, 0xf6d9c9); } for (const s of [-1, 1]) beam(new V3(RIVER_X + s * 24, 61, b * 10.5), new V3(RIVER_X + s * 62, 1, b * 10.5), 0.55, C); }
  for (let k = -6; k <= 6; k++) for (const b of [-1, 1]) { box(RIVER_X, 0.2, stX(k) + b * 9, 58, 1.1, 0.4, k ? 0xe8e0d0 : C); }
}
// しゅっぱつの とう（みなみ・にし・きた）
export const STARTS = [[0, 535, Math.PI], [-535, 0, Math.PI / 2], [0, -535, 0]].map(([x, z, h]) => {
  const H = 74, C = 0xf6efe2; box(x, 0, z, 15, 5, 15, 0xc9b79c, 0, { base: 5 }); box(x, 5, z, 10, H - 8, 10, 0xe98d5e, 0, { base: 5 }); for (const y of [22, 42]) box(x, y, z, 11.4, 1, 11.4, C); box(x, H - 3, z, 16, 3, 16, C); addCol(x, 0, z, 10, H - 3, 10, 'b'); addCol(x, H - 3, z, 16, 3, 16, 'b');
  const f = new V3(Math.sin(h), 0, Math.cos(h)), r = new V3(-Math.cos(h), 0, Math.sin(h)), posts = [-1, 1].map(s => { const p = new V3(x, H, z).addScaledVector(f, 5.5).addScaledVector(r, s * 5.6); box(p.x, H, p.z, 1, 7, 1, 0xff7430); box(p.x, H + 7, p.z, 1.5, 1.5, 1.5, 0xffd166, 5); return p.setY(H + 6.4); });
  return { x, z, h, y: H, posts, pos: new V3(x, H + 1.2, z).addScaledVector(f, 1.5) };
});

/* ---------- まちに かくれた 金の クモ ---------- */
{
  const roofs = cols.filter(c => c.tag === 'b' && c.y0 === 0 && c.y1 > 32 && c.x1 - c.x0 > 14 && !cols.some(o => o !== c && o.y0 >= c.y1 - 1 && o.y0 < c.y1 + 1 && o.x0 < c.x1 && o.x1 > c.x0 && o.z0 < c.z1 && o.z1 > c.z0));
  const add = (x, y, z) => golds.push(new V3(x, y, z)), T = LM.tower;
  add(T.x, 194, T.z); add(T.x + 9, 56, T.z + 9); add(LM.wheel.x, 88, LM.wheel.z); add(RIVER_X, 66, 0); add(RIVER_X, 8, 126); add(LM.pagoda.x, LM.pagoda.top + 14, LM.pagoda.z); add(LM.pagoda.x, 5, LM.pagoda.z + 34); add(0, 60, 0);
  let guard = 0; while (golds.length < 20 && guard++ < 4000) { const c = pick(roofs), x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2; if (golds.every(g => Math.hypot(g.x - x, g.z - z) > 135 - guard * 0.02)) add(x, c.y1 + 3, z); }
}

/* ---------- みためを つくる ---------- */
export const city = new THREE.Group(); export const dyn = { cars: [] };
const FACADE_PARS = `
varying vec3 vL; varying vec3 vON; varying vec3 vSz; varying vec3 vInf;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 skyRef(vec3 r){ float u=clamp(r.y,0.0,1.0); vec3 c=mix(uSkyHor,uSkyTop,pow(u,0.55)); float n=texture2D(uNoise,r.xz/(abs(r.y)+0.35)*0.12+0.2).r; c=mix(c,uSkyHor*1.25,smoothstep(0.5,0.85,n)*u); if(r.y<0.0) c=mix(uSkyHor*0.55,uSkyHor,exp(r.y*5.0)); return c; }
float aastep(float e,float w,float x){ return clamp((x-e)/max(w,1e-4)+0.5,0.0,1.0); }
float rectm(vec2 p,vec2 a,vec2 b,vec2 w){ return aastep(a.x,w.x,p.x)*(1.0-aastep(b.x,w.x,p.x))*aastep(a.y,w.y,p.y)*(1.0-aastep(b.y,w.y,p.y)); }
vec3 gEm;`;
const FACADE = `
gEm=vec3(0.0); float st=floor(vInf.x+0.5), seed=vInf.y, base=vInf.z;
vec3 wn=normalize(vWN), rd=normalize(vWP-cameraPosition);
if(st>4.5){ gEm=diffuseColor.rgb*mix(0.6,2.6,uNight); }
else if(st>3.5){ diffuseColor.rgb*=0.93+0.14*texture2D(uNoise,vWP.xz*0.05+vWP.y*0.03).g; }
else if(abs(vON.y)>0.5){
  vec2 e=vSz.xz*0.5-abs(vL.xz); float bd=min(e.x,e.y); vec3 rf=mix(vec3(0.52,0.5,0.48),diffuseColor.rgb,0.3);
  rf*=0.8+0.4*texture2D(uNoise,vWP.xz*0.035+seed).r; rf*=mix(0.75,1.0,smoothstep(0.7,2.2,bd)); vec2 pv=abs(fract(vWP.xz/3.0)-0.5); rf*=mix(0.93,1.0,smoothstep(0.0,0.03,0.5-max(pv.x,pv.y)));
  diffuseColor.rgb=rf;
} else {
  bool sx=abs(vON.x)>0.5; float W=sx?vSz.z:vSz.x; vec2 uv=vec2((sx?vL.z:vL.x)+W*0.5, vL.y+vSz.y*0.5); vec3 T=sx?vec3(0.,0.,1.):vec3(1.,0.,0.);
  vec2 cell=st<0.5?vec2(3.3,3.7):st<1.5?vec2(6.2,3.8):st<2.5?vec2(2.6,3.8):vec2(4.4,3.3);
  float pad=st>1.5&&st<2.5?0.5:1.1; bool shop=base<0.5&&uv.y<5.2;
  if(shop){ cell=vec2(6.0,5.2); }
  float n=max(1.0,floor((W-2.0*pad)/cell.x)); float cw=(W-2.0*pad)/n; vec2 q=vec2((uv.x-pad)/cw,(shop?uv.y:uv.y-(base<0.5?5.2:0.6))/cell.y); vec2 id=floor(q), f=q-id; vec2 w=fwidth(q); float far=smoothstep(0.35,1.1,max(w.x,w.y));
  vec2 a=vec2(0.2,0.2),b=vec2(0.8,0.8); float cov=0.36;
  if(st>0.5){ a=vec2(0.03,0.28); b=vec2(0.97,0.86); cov=0.54; } if(st>1.5){ a=vec2(0.035,0.05); b=vec2(0.965,0.95); cov=0.84; } if(st>2.5){ a=vec2(0.16,0.3); b=vec2(0.84,0.84); cov=0.37; }
  if(shop){ a=vec2(0.05,0.03); b=vec2(0.95,0.6); cov=0.5; }
  float inx=step(0.0,q.x)*step(q.x,n), top=step(uv.y,vSz.y-0.8);
  float win=mix(rectm(f,a,b,w),cov,far)*inx*top;
  float hr=h21(id+floor(seed*977.0)+(sx?37.0:0.0)+wn.x*3.0+wn.z*7.0);
  vec3 wall=diffuseColor.rgb*(0.9+0.2*texture2D(uNoise,uv*0.04+seed).r);
  float fl=(1.0-smoothstep(0.0,0.02+w.y,abs(f.y-0.02)-0.02))*(1.0-far); wall*=1.0-0.22*fl;
  if(st>2.5&&!shop){ float bal=rectm(f,vec2(0.08,0.02),vec2(0.92,0.26),w)*(1.0-far)*inx*top; wall=mix(wall,wall*1.18+0.04,bal); wall*=1.0-0.4*rectm(f,vec2(0.08,0.26),vec2(0.92,0.3),w)*(1.0-far)*inx; }
  // まどの ふちの かげ
  float sh=(rectm(f,a-vec2(0.03,0.03),b+vec2(0.03,0.03),w)-rectm(f,a,b,w))*(1.0-far)*inx*top; wall*=1.0-0.35*max(sh,0.0);
  // へやの なか
  float lit=step(1.0-mix(0.1,0.52,uNight),hr); if(shop) lit=step(0.18,hr);
  vec3 warm=mix(vec3(1.0,0.72,0.4),vec3(0.8,0.92,1.0),step(0.78,fract(hr*13.7))); vec3 room=warm*0.55;
  if(uRooms>0.5&&far<0.9){
    vec3 d=vec3(dot(rd,T),rd.y,-dot(rd,wn)); vec2 p=f*vec2(cw,cell.y); vec2 lim=vec2(d.x>0.0?cw:0.0,d.y>0.0?cell.y:0.0); vec2 t2=(lim-p)/(d.xy+vec2(1e-4)); float dp=shop?6.0:4.5, tz=dp/max(d.z,0.02); float t=min(min(t2.x,t2.y),tz); vec3 hp=vec3(p,0.0)+d*t;
    vec3 wc=mix(vec3(0.95,0.85,0.72),vec3(0.62,0.72,0.8),fract(hr*7.3)); vec3 c=wc*0.62; if(t==tz){ c=wc*0.8; float sf=step(hp.y,cell.y*(0.22+0.3*fract(hr*31.0)))*step(0.35,fract(hp.x*0.45+hr*9.0)); c=mix(c,vec3(0.3,0.2,0.22),sf); } else if(t==t2.y){ c=d.y>0.0?vec3(1.25):vec3(0.42,0.32,0.27); }
    room=mix(warm*c*mix(1.0,0.45,hp.z/dp),room,far);
  }
  float cur=(st>2.5&&!shop)?step(0.62,fract(hr*5.1))*step(0.5+0.2*fract(hr*77.0),abs(f.x-0.5)*2.0):0.0; room=mix(room,vec3(0.8,0.75,0.68)*0.6,cur*(1.0-far));
  float day=1.0-uNight; vec3 glassEm=room*mix(lit*0.32+0.1,lit*1.5+0.025,uNight);
  float fr=0.16+0.84*pow(max(1.0-abs(dot(rd,wn)),0.0),4.0); vec3 rf=reflect(rd,wn); rf.xz+=(hr-0.5)*0.03*(1.0-far); vec3 sr=skyRef(normalize(rf)); float gl=pow(max(dot(normalize(rf),uSunDir),0.0),90.0);
  float rk=(st>1.5&&st<2.5&&!shop)?0.72:0.42; glassEm+=sr*fr*rk*mix(1.0,0.6,uNight)+uSunCol*gl*2.2*day; if(st>1.5&&st<2.5&&!shop) glassEm=mix(glassEm,glassEm*(diffuseColor.rgb*2.2+0.35),0.55)+diffuseColor.rgb*sr*0.35;
  if(shop){ vec3 ac=0.55+0.45*cos(6.283*(fract(seed*7.0+id.x*0.37)+vec3(0.0,0.33,0.62))); float aw=rectm(f,vec2(0.02,0.62),vec2(0.98,0.8),w)*inx; float stp=aastep(0.0,w.x*8.0,sin(f.x*50.0)); wall=mix(wall,mix(ac,vec3(0.96,0.92,0.85),stp*0.75),aw); gEm+=ac*rectm(f,vec2(0.08,0.83),vec2(0.92,0.97),w)*inx*mix(0.08,1.1,uNight); }
  diffuseColor.rgb=mix(wall,vec3(0.03,0.04,0.05),win); gEm+=glassEm*win;
}
diffuseColor.rgb*=mix(0.6,1.0,smoothstep(0.0,20.0,vWP.y));`;
export let facadeMat;
function instBox() {
  const g = new THREE.BoxGeometry(1, 1, 1), n = boxes.length, sz = new Float32Array(n * 3), inf = new Float32Array(n * 3);
  facadeMat = patch(new THREE.MeshLambertMaterial(), {
    vpars: 'attribute vec3 aSize; attribute vec3 aInf; varying vec3 vL; varying vec3 vON; varying vec3 vSz; varying vec3 vInf;', vert: 'vL=position*aSize; vON=normal; vSz=aSize; vInf=aInf;',
    fpars: FACADE_PARS, color: FACADE, emis: 'totalEmissiveRadiance+=gEm;',
  });
  const im = new THREE.InstancedMesh(g, facadeMat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  boxes.forEach((b, i) => { if (b.q) q.copy(b.q); else q.setFromEuler(e.set(b.rx, b.ry, b.rz)); m.compose(new V3(b.x, b.y, b.z), q, new V3(b.w, b.h, b.d)); im.setMatrixAt(i, m); im.setColorAt(i, c.set(b.c)); sz.set([b.w, b.h, b.d], i * 3); inf.set([b.style, b.seed, b.base], i * 3); });
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(sz, 3)); g.setAttribute('aInf', new THREE.InstancedBufferAttribute(inf, 3));
  im.frustumCulled = false; im.castShadow = im.receiveShadow = true; city.add(im);
}
function instCyl() {
  const im = new THREE.InstancedMesh(G.cyl(1, 1, 1, 18), patch(new THREE.MeshLambertMaterial(), { rim: 0.3 }), cyls.length), m = new THREE.Matrix4(), c = new THREE.Color();
  cyls.forEach((b, i) => { m.makeScale(b.r, b.h, b.r).setPosition(b.x, b.y, b.z); im.setMatrixAt(i, m); im.setColorAt(i, c.set(b.c)); }); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; city.add(im);
}
function instTree() {
  const g = new THREE.Group(), lf = col(0xffffff), tk = col(0x3a2b26); put(g, G.cyl(0.18, 0.32, 3.4, 5), tk, 0, 1.7, 0);
  const ico = r => new THREE.IcosahedronGeometry(r, 1); put(g, ico(2.1), lf, 0, 4.6, 0); put(g, ico(1.5), lf, 1.1, 3.9, 0.7, 1); put(g, ico(1.45), lf, -1, 4, -0.8, 2, 1); put(g, new THREE.IcosahedronGeometry(1.3, 0), lf, 0.1, 6, 0.3, 0.4);
  const geo = bake(g), p = geo.attributes.position, n = geo.attributes.normal, v = new V3();   // はっぱは まるく なめらかに
  for (let i = 0; i < p.count; i++) if (geo.attributes.color.getX(i) > 0.5) { v.set(p.getX(i), p.getY(i) - 4.2, p.getZ(i)).normalize(); n.setXYZ(i, lerp(n.getX(i), v.x, 0.65), lerp(n.getY(i), v.y, 0.65), lerp(n.getZ(i), v.z, 0.65)); const k = lerp(0.55, 1.05, smooth(2.6, 6.8, p.getY(i))); geo.attributes.color.setXYZ(i, k, k, k); }
  const mat = modelMat({ rim: 0.35, vert: 'vec4 ip=instanceMatrix[3]; transformed.xz+=sin(uTime*1.7+ip.x*0.3+ip.z*0.2+position.y*0.5)*0.09*max(position.y-2.0,0.0)*0.6;' });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), up = new V3(0, 1, 0), ch = new Map();   // くかくごとに わけて、みえない ところは えがかない
  trees.forEach(t => { const k = Math.floor((t.x + 560) / 187) * 10 + Math.floor((t.z + 560) / 187); if (!ch.has(k)) ch.set(k, []); ch.get(k).push(t); });
  for (const L of ch.values()) { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((t, i) => { q.setFromAxisAngle(up, i * 1.7); m.compose(new V3(t.x, t.y, t.z), q, new V3(t.s, t.s * 1.08, t.s)); im.setMatrixAt(i, m); im.setColorAt(i, c.set(t.c)); }); im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; city.add(im); }
}
function signs() {
  const Vt = ['カラオケ', 'ラーメン', 'くすりや', 'ほんや', 'いとや', 'すしどころ', 'めがね', 'ゲーム'], Ht = ['くもパン', 'まちの でんき', 'そらいろ ホテル', 'シュッと せんたく', 'びょ〜ん たいそう', 'ひかり カメラ', 'げんき ぎゅうにゅう', 'まるまる ドーナツ'];
  const Cs = [['#e23d4b', '#fff'], ['#ffc928', '#b3231b'], ['#1f9e78', '#fff'], ['#2c55a8', '#fff'], ['#ff6a2b', '#fff8e8'], ['#fff6e4', '#17315f'], ['#6b3fa0', '#ffe27a'], ['#10adc4', '#fff']], F = '"Dela Gothic One","BIZ UDPGothic","Hiragino Sans",sans-serif';
  const draw = g => {
    Vt.forEach((t, i) => { const x = i * 128, [b, f] = Cs[i]; g.fillStyle = b; g.fillRect(x, 0, 128, 512); g.strokeStyle = f; g.lineWidth = 5; g.strokeRect(x + 9, 9, 110, 494); g.fillStyle = f; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = t.length, s = Math.min(92, 440 / n); g.font = `900 ${s}px ${F}`; [...t].forEach((c, k) => { const y = 256 + (k - (n - 1) / 2) * (460 / n); g.save(); g.translate(x + 64, y); if (c === 'ー') g.rotate(Math.PI / 2); g.fillText(c, 0, 4); g.restore(); }); });
    Ht.forEach((t, i) => { const x = i % 2 * 512, y = 512 + (i >> 1) * 128, [b, f] = Cs[(i * 3 + 1) % 8]; g.fillStyle = b; g.fillRect(x, y, 512, 128); g.strokeStyle = f; g.lineWidth = 5; g.strokeRect(x + 8, y + 8, 496, 112); g.fillStyle = f; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = Math.min(74, 470 / t.length); g.font = `900 ${s}px ${F}`; g.fillText(t, x + 256, y + 67); });
  };
  const tex = canvasTex(1024, 1024, draw); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { draw(tex.image.getContext('2d')); tex.needsUpdate = true; });
  const all = [...signsV.map(s => ({ ...s, u: [s.i / 8, 0.5, 0.125, 0.5] })), ...signsH.map(s => ({ ...s, u: [s.i % 2 * 0.5, 0.375 - (s.i >> 1) * 0.125, 0.5, 0.125] }))];
  const g = new THREE.BoxGeometry(1, 1, 1), uvA = new Float32Array(all.length * 4); all.forEach((s, i) => uvA.set(s.u, i * 4)); g.setAttribute('aUv', new THREE.InstancedBufferAttribute(uvA, 4));
  const mat = patch(new THREE.MeshLambertMaterial(), { uniforms: { tSign: { value: tex } }, vpars: 'attribute vec4 aUv; varying vec2 vSu; varying float vFace;', vert: 'vSu=aUv.xy+uv*aUv.zw; vFace=abs(normal.z);', fpars: 'varying vec2 vSu; varying float vFace; uniform sampler2D tSign;', color: 'vec3 sg=vFace>0.5?texture2D(tSign,vSu).rgb:vec3(0.25,0.24,0.28); diffuseColor.rgb=sg;', emis: 'totalEmissiveRadiance+=sg*step(0.5,vFace)*mix(0.12,1.25,uNight);' });
  const im = new THREE.InstancedMesh(g, mat, all.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0);
  all.forEach((s, i) => { q.setFromAxisAngle(up, s.ry); m.compose(new V3(s.x, s.y, s.z), q, new V3(s.w, s.h, 0.6)); im.setMatrixAt(i, m); }); im.frustumCulled = false; im.castShadow = true; city.add(im);
}
function ground() {
  const d = new Uint8Array(N * N * 4); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const t = types[i][j]; d[(j * N + i) * 4] = t === 'park' || t === 'pagoda' || t === 'wheel' ? 255 : t === 'tower' ? 128 : 0; }
  const tm = new THREE.DataTexture(d, N, N); tm.needsUpdate = true;
  const mat = patch(new THREE.MeshLambertMaterial(), {
    uniforms: { tMap: { value: tm } }, fpars: `uniform sampler2D tMap; vec3 gEm; float ln(float d,float hw,float w){ return clamp((hw-d)/max(w,1e-4)+0.5,0.0,1.0); }`,
    color: `
    gEm=vec3(0.0); vec2 p=vWP.xz; vec2 q=mod(p+42.0,84.0)-42.0; vec2 aq=abs(q); float fw=max(length(fwidth(p)),0.01); float mx=max(abs(p.x),abs(p.y)); bool inC=mx<513.0;
    float isle=${LAND.toFixed(1)}-mx; float rv=${RIVER_W.toFixed(1)}-abs(p.x-${RIVER_X.toFixed(1)}); float bridge=(aq.y<9.0&&abs(p.y)<514.0)?1.0:0.0;
    bool sea=(isle<0.0&&!(abs(p.x)<14.0&&abs(p.y)<580.0)&&!(abs(p.y)<14.0&&abs(p.x)<580.0))||(rv>0.0&&bridge<0.5);
    float n1=texture2D(uNoise,p*0.013).r, n2=texture2D(uNoise,p*0.11).g; vec3 c;
    if(sea){
      float dist=length(p-cameraPosition.xz); vec2 wv=(texture2D(uNoise,p*0.018+uTime*vec2(0.011,0.007)).rg+texture2D(uNoise,p*0.047-uTime*vec2(0.015,-0.012)).gr-1.0); vec3 nn=normalize(vec3(wv.x*0.5,1.0,wv.y*0.5)); vec3 vd=normalize(vWP-cameraPosition); vec3 r=reflect(vd,nn); r.y=abs(r.y);
      vec3 sk=mix(uSkyHor,uSkyTop,pow(r.y,0.5)); float fr=0.04+0.96*pow(max(1.0-max(dot(-vd,nn),0.0),0.0),5.0); vec3 deep=mix(vec3(0.02,0.17,0.2),vec3(0.03,0.27,0.28),n1)*(uSkyHor*0.8+0.2);
      gEm=mix(deep,sk,clamp(fr*0.9+0.12,0.0,1.0))+uSunCol*pow(max(dot(r,uSunDir),0.0),160.0)*3.0; float ed=min(isle<0.0?-isle:1e3,rv>0.0?rv:1e3); gEm+=uSkyHor*0.5*(1.0-smoothstep(0.4,3.2,ed+wv.x*3.0)); c=vec3(0.0);
    } else if(!inC){ c=mix(vec3(0.72,0.64,0.52),vec3(0.6,0.56,0.5),n2); vec2 t=abs(fract(p/4.0)-0.5); c*=1.0-0.12*ln(0.5-max(t.x,t.y),0.02,fw*0.25); if(isle<2.5) c=vec3(0.82,0.78,0.7); }
    else {
      bool rx=aq.x<8.0, rz=aq.y<8.0; float far=smoothstep(0.4,2.0,fw);
      if(rx||rz){
        c=mix(vec3(0.17,0.17,0.2),vec3(0.24,0.235,0.26),n1*0.6+n2*0.4); vec3 wh=vec3(0.86,0.84,0.8);
        if(rx!=rz){ float a=rx?q.x:q.y, b=rx?q.y:q.x; float dash=step(fract(b/8.0),0.55); float m=ln(abs(a),0.12,fw)*dash+ln(abs(abs(a)-7.4),0.1,fw); float cr=(abs(b)>9.0&&abs(b)<13.0)?mix(step(0.5,fract(a/1.6)),0.5,far):0.0; float sp=(abs(b)>14.0&&abs(b)<14.7)?step(0.0,a*b*(rx?1.0:-1.0)):0.0; c=mix(c,wh,clamp(m*(1.0-far*0.6)*step(13.5,abs(b))+cr*0.85+sp,0.0,1.0)); }
      } else if(aq.x<13.0||aq.y<13.0){ c=mix(vec3(0.66,0.6,0.55),vec3(0.74,0.68,0.6),n2); vec2 t=abs(fract(p/2.0)-0.5); c*=1.0-0.16*ln(0.5-max(t.x,t.y),0.02,fw*0.5)*(1.0-far); float kb=min(abs(aq.x-8.2),abs(aq.y-8.2)); if((aq.x<8.4||aq.y<8.4)) c=vec3(0.8,0.77,0.72); }
      else { float k=texture2D(tMap,(floor(p/84.0)+6.5)/12.0).r; vec3 gr=mix(vec3(0.3,0.44,0.2),vec3(0.46,0.56,0.26),n1)*(0.8+0.4*n2); vec2 cc=q-sign(q)*42.0; float pth=2.0-smoothstep(11.0,11.5,length(cc))-smoothstep(1.8,2.2,min(abs(cc.x),abs(cc.y))); vec3 pv=mix(vec3(0.58,0.53,0.49),vec3(0.66,0.6,0.55),n2); c=k>0.75?mix(gr,vec3(0.8,0.7,0.54),clamp(pth,0.0,1.0)):pv; if(k>0.3&&k<0.75){ float rg=length(cc); c=mix(pv,vec3(0.85,0.45,0.28),step(fract(rg/7.0),0.16)); } }
    }
    diffuseColor.rgb=c;`, emis: 'totalEmissiveRadiance+=gEm;',
  });
  const g = new THREE.PlaneGeometry(6400, 6400, 16, 16); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; city.add(m);
}
function cars() {
  const g = new THREE.Group(), w = col(0xffffff), k = col(0x20242e), hl = col(0xfff0c8, 1.6), tl = col(0xff2a1e, 1.7);
  put(g, G.box(1.9, 0.75, 4.2), w, 0, 0.75, 0); put(g, G.box(1.65, 0.62, 2.2), k, 0, 1.4, -0.2); put(g, G.box(1.6, 0.12, 2), w, 0, 1.75, -0.2);
  for (const s of [-1, 1]) { put(g, G.box(0.45, 0.24, 0.1), hl, s * 0.66, 0.85, 2.12); put(g, G.box(0.45, 0.24, 0.1), tl, s * 0.66, 0.88, -2.12); for (const z of [-1.3, 1.3]) put(g, G.cyl(0.38, 0.38, 0.3, 10), k, s * 0.9, 0.4, z, 0, 0, Math.PI / 2); }
  const n = 130, im = new THREE.InstancedMesh(bake(g), modelMat({ rim: 0.5 }), n), c = new THREE.Color(), CC = [0xe8483c, 0xf6f1e6, 0x2f6fb5, 0xf5b52e, 0x2fa58b, 0x8c93a0, 0xffffff];
  for (let i = 0; i < n; i++) { dyn.cars.push({ v: R() < 0.5, k: stX(Math.floor(R() * 13) - 6), s: R() < 0.5 ? -1 : 1, t: rr(-500, 500), sp: rr(9, 15) }); im.setColorAt(i, c.set(pick(CC))); }
  im.frustumCulled = false; im.castShadow = true; city.add(im); dyn.carMesh = im;
}
function wheel() {
  const { x, z, y, r } = LM.wheel, C = 0xf6efe2, g = new THREE.Group(), w = col(C), o = col(0xff7430), lt = col(0xffd9a0, 1.3);
  for (const s of [-1.6, 1.6]) { put(g, G.tor(r, 0.42, 6, 60), w, 0, 0, s); put(g, G.tor(r * 0.72, 0.26, 5, 48), o, 0, 0, s); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; const b = put(g, G.box(0.28, r, 0.28), w, Math.sin(a) * r / 2, Math.cos(a) * r / 2, s, 0, 0, -a); } for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; put(g, G.box(0.5, 0.5, 0.3), lt, Math.sin(a) * r, Math.cos(a) * r, s * 1.25); } }
  put(g, G.cyl(2.4, 2.4, 6, 18), o, 0, 0, 0, Math.PI / 2);
  const rot = new THREE.Mesh(bake(g), modelMat()); rot.position.set(x, y, z); rot.castShadow = true; city.add(rot);
  const cg = new THREE.Group(); put(cg, G.box(3, 3, 3), w, 0, -2.4, 0); put(cg, G.box(3.1, 1.1, 2.2), col(0x2f4d63), 0, -2, 0); put(cg, G.box(2.2, 1.1, 3.1), col(0x2f4d63), 0, -2, 0); put(cg, G.cyl(0.4, 2.2, 1, 8), w, 0, -0.5, 0);
  const cab = new THREE.InstancedMesh(bake(cg), modelMat(), 16), c = new THREE.Color(); [...Array(16)].forEach((_, i) => cab.setColorAt(i, c.setHSL([0.02, 0.09, 0.13, 0.45, 0.52, 0.58, 0.95, 0.08][i % 8], 0.85, 0.6))); cab.frustumCulled = false; cab.castShadow = true; city.add(cab);
  const st = new THREE.Group(); for (const s of [-1, 1]) for (const u of [-1, 1]) { const a = new V3(u * 15, -y, s * 6), b = new V3(0, 0, s * 3.4), m = put(st, G.cyl(0.7, 1.1, a.distanceTo(b), 8), w); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()); }
  const sm = new THREE.Mesh(bake(st), modelMat()); sm.position.set(x, y, z); sm.castShadow = true; city.add(sm); addCol(x, y - 3, z, 5, 6, 8, 'b'); dyn.wheel = { rot, cab, x, y, z, r };
}
function pagodaRoof() {
  const g = new THREE.Group(), k = col(0x3f4a57), e = col(0xc9503a); let y = 2;
  for (let f = 0; f < 5; f++) { const s = 15 - f * 1.7; const m = put(g, new THREE.CylinderGeometry(s * 0.42, s * 0.98, 2.6, 4, 3), k, 0, y + 6.9, 0, 0, Math.PI / 4); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getY(i) + 1.3) / 2.6; const kx = lerp(1, 0.86, Math.sin(u * Math.PI)); p.setX(i, p.getX(i) * kx); p.setZ(i, p.getZ(i) * kx); } m.geometry.computeVertexNormals(); put(g, new THREE.CylinderGeometry(s * 0.98, s * 0.96, 0.4, 4), e, 0, y + 5.5, 0, 0, Math.PI / 4); y += 8.4; }
  for (let i = 0; i < 6; i++) put(g, G.tor(0.9 - i * 0.09, 0.14, 6, 14), col(0xe0a93a), 0, y + 3 + i * 1.1, 0, Math.PI / 2);
  const m = new THREE.Mesh(bake(g), modelMat()); m.position.set(LM.pagoda.x, 0, LM.pagoda.z); m.castShadow = m.receiveShadow = true; city.add(m);
}
function bobbin() {   // タワーの いとまき
  const g = new THREE.Group(), o = [col(0xff7430), col(0xf25c1c), col(0xff8b47)]; for (let i = 0; i < 20; i++) put(g, G.tor(9.6 + Math.sin(i / 19 * Math.PI) * 1.5, 0.62, 6, 40), o[i % 3], 0, 134.4 + i * 0.96, 0, Math.PI / 2, i * 0.09 - 0.8, 0);
  put(g, G.cyl(9.5, 9.5, 19, 24), o[1], 0, 143.5, 0); const w = col(0xffe2b0, 1.4); for (const y of [131.5, 154.5]) for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; put(g, G.box(0.9, 0.5, 0.9), w, Math.cos(a) * 15, y, Math.sin(a) * 15); }
  const m = new THREE.Mesh(bake(g), modelMat()); m.position.set(LM.tower.x, 0, LM.tower.z); m.castShadow = true; city.add(m);
}
function hotAir() {
  const mk = (a, b) => { const g = new THREE.Group(); const s = G.sph(9, 24, 16), p = s.attributes.position, cA = new THREE.Color(a), cB = new THREE.Color(b); const m = new THREE.Mesh(s, col(0xffffff)); g.add(m); put(g, G.cyl(5.1, 1.5, 6.5, 24, 1, true), col(0xffffff), 0, -9.9, 0); put(g, G.box(2.4, 2, 2.4), col(0x8b5a33), 0, -17, 0); for (const u of [-1, 1]) for (const v of [-1, 1]) put(g, G.box(0.1, 3.4, 0.1), col(0x5a4030), u, -14.6, v); const o = bake(g), q = o.attributes.position, c = o.attributes.color; for (let i = 0; i < q.count; i += 3) { if (q.getY(i) < -13.3) continue; const x = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)), z = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)), k = Math.floor((Math.atan2(z, x) + Math.PI) / 6.2832 * 12) % 2 ? cA : cB; for (let t = 0; t < 3; t++) c.setXYZ(i + t, k.r, k.g, k.b); } return o; };
  [[-150, 120, 210, 0xff7430, 0xfff3dc], [150, 138, 120, 0x1f9e9a, 0xfff3dc], [330, 125, -330, 0xe23d4b, 0xffd166], [-360, 130, -200, 0x3b5fb0, 0xffe9c8], [30, 150, -330, 0xffc928, 0xff7430]].forEach(([x, y, z, a, b], i) => { const m = new THREE.Mesh(mk(a, b), modelMat({ side: THREE.DoubleSide })); m.position.set(x, y, z); m.castShadow = true; city.add(m); balloons.push({ m, y, i }); });
}
function trampMesh() {
  const g = new THREE.Group(), w = col(0xffffff, 0.5), o = col(0xff7430), t = col(0x1fb5a8, 0.4); put(g, G.tor(7, 0.6, 8, 40), o, 0, 1.3, 0, Math.PI / 2); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; put(g, G.cyl(0.3, 0.3, 1.4, 6), o, Math.cos(a) * 7, 0.65, Math.sin(a) * 7); const m = put(g, G.box(0.16, 0.1, 6.8), w, Math.sin(a) * 3.4, 1.25, Math.cos(a) * 3.4, 0, a, 0); }
  for (const r of [1.6, 3.2, 4.8, 6.2]) put(g, G.tor(r, 0.09, 4, 8), w, 0, 1.25, 0, Math.PI / 2, 0, Math.PI / 8); put(g, G.cyl(6.8, 6.8, 0.1, 32), t, 0, 1.1, 0);
  const im = new THREE.InstancedMesh(bake(g), modelMat(), tramps.length); im.frustumCulled = false; im.receiveShadow = true; city.add(im); dyn.tramp = im;
}
export function build() { ground(); instBox(); instCyl(); instTree(); signs(); cars(); wheel(); pagodaRoof(); bobbin(); hotAir(); trampMesh(); return { boxes: boxes.length, cols: cols.length, trees: trees.length }; }

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0), S1 = new V3(1, 1, 1), PV = new V3();
export function update(t, dt) {
  dyn.cars.forEach((c, i) => { c.t += c.sp * c.s * dt; if (c.t > 505) c.t = -505; if (c.t < -505) c.t = 505; const lane = -c.s * 3.7; if (c.v) { Q.setFromAxisAngle(UP, c.s > 0 ? 0 : Math.PI); PV.set(c.k + lane, 0, c.t); } else { Q.setFromAxisAngle(UP, c.s > 0 ? Math.PI / 2 : -Math.PI / 2); PV.set(c.t, 0, c.k - lane); } if (c.v && Math.abs(c.k - RIVER_X) < 30) PV.y = -50; dyn.carMesh.setMatrixAt(i, M4.compose(PV, Q, S1)); }); dyn.carMesh.instanceMatrix.needsUpdate = true;
  const w = dyn.wheel, a0 = t * 0.09; w.rot.rotation.z = -a0; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + a0; w.cab.setMatrixAt(i, M4.makeTranslation(w.x + Math.sin(a) * w.r, w.y + Math.cos(a) * w.r, w.z)); } w.cab.instanceMatrix.needsUpdate = true;
  balloons.forEach(b => { b.m.position.y = b.y + Math.sin(t * 0.35 + b.i * 2) * 5; b.m.rotation.y = t * 0.06 + b.i; });
  tramps.forEach((p, i) => { p.k = (p.k || 0) * Math.exp(-dt * 3.2); p.t = (p.t || 0) + dt; const s = 1 + Math.sin(p.t * 18) * p.k * 0.6; dyn.tramp.setMatrixAt(i, M4.makeScale(1, Math.max(0.2, s), 1).setPosition(p.x, 0, p.z)); }); dyn.tramp.instanceMatrix.needsUpdate = true;
}
