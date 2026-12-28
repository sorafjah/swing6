// しゅじんこうの うごき（みためは さわらない）
import { V3, CFG as C, clamp, lerp, damp, angDiff } from 'core';
import { near, ray2, floorAt, isWater, tramps, STARTS } from 'city';
const UP = new V3(0, 1, 0), t1 = new V3(), t2 = new V3();
export const P = {
  pos: new V3(), vel: new V3(), h: 0, state: 'sling', hold: false, holdT: 0, steer: 0, side: 1, sideWant: 0,
  A: new V3(), Av: new V3(), L: 0, Lt: 0, st: 0, ang: 0, air: 0, refire: 0, wall: null, wallN: new V3(), wallT: 0, idle: 0, groundT: 0, zip: 0, combo: 0, gauge: 1,
  start: STARTS[0], pull: 0, aim: 0, target: null, assist: 0.8, stopOk: false, maxH: 0, webT: 0, ev: () => {}, capture: null, turn: 0, guide: null, chose: 0, show: false,
};
export const fwd = (o = new V3()) => o.set(Math.sin(P.h), 0, Math.cos(P.h));
export const right = (o = new V3()) => o.set(-Math.cos(P.h), 0, Math.sin(P.h));
const hs = () => Math.hypot(P.vel.x, P.vel.z);
export function toSling(i) { P.start = STARTS[i]; P.state = 'sling'; P.chose = 0; P.sideWant = 0; P.pos.copy(P.start.pos); P.vel.set(0, 0, 0); P.h = P.start.h; P.pull = P.aim = 0; P.hold = false; P.combo = 0; P.zip = 0; P.gauge = 1; P.steer = 0; P.air = 0; }
export function launch(pw, aim = 0) { const k = clamp(pw, 0.45, 1); P.h = P.start.h + aim; fwd(P.vel).multiplyScalar(lerp(26, 50, k)); P.vel.y = lerp(12, 17, k); P.state = 'air'; P.air = 0; P.refire = 0; P.ev('launch', k); }

const wantY = () => P.target ? clamp(P.target.y, 22, 190) : 30;            // めざす たかさ
const lidY = () => Math.max(50, P.climb || 0, P.target ? P.target.y + 9 : 0); // くもが でる いちばん たかい ところ
// いとを つける ばしょを さがす
export function findAnchor(side, only = false) {
  const p = P.pos; let best = null, bs = -1e9;
  for (const s of only ? [side] : [side, -side]) for (const yo of [0.3, 0.5, 0.72, 0.95, 1.25]) {
    const a = P.h - s * yo, dx = Math.sin(a), dz = Math.cos(a), r = ray2(p.x, p.z, dx, dz, 62, p.y + 10); if (!r || r.t < 5) continue;
    const y = Math.min(r.c.y1 - 0.7, p.y + clamp(r.t * 0.95, 16, 40)); if (y < r.c.y0 || y > 185) continue;
    const f = r.t * Math.cos(yo), l = r.t * Math.sin(yo), sc = -Math.abs(f - 22) - Math.max(0, l - 14) * 0.6 - (y - p.y < 15 ? 9 : 0) - (s !== side ? 14 : 0);
    if (sc > bs) { bs = sc; best = { p: new V3(p.x + dx * r.t, y, p.z + dz * r.t), nx: r.nx, nz: r.nz, side: s, cloud: false }; }
  }
  if (best && bs > -48) return best;
  if (p.y > lidY()) return null;                                    // たかい ところでは つかない（きゅうこうか）
  const u = lerp(30, 17, clamp((p.y - 25) / 27, 0, 1)); fwd(t1); right(t2);   // ビルが ない ときは くもが でる
  return { p: new V3().copy(p).addScaledVector(t1, 21).addScaledVector(t2, side * (only ? 11 : 6)).add(t2.set(0, u, 0)), side, cloud: true };
}
function shoot() {
  if (P.capture && P.capture()) { P.refire = 0.5; return; }
  const side = P.sideWant || -P.side, a = findAnchor(side, !!P.sideWant); if (!a) { P.refire = 0.12; return; }
  P.side = a.side; P.chose = P.sideWant; P.Av.copy(a.p); fwd(t1); right(t2); const rel = a.p.clone().sub(P.pos), f = clamp(rel.dot(t1), 13, 27), r = clamp(rel.dot(t2), -30, 30);
  P.A.copy(P.pos).addScaledVector(t1, f).addScaledVector(t2, P.chose ? a.side * clamp(Math.abs(r), 6, 9) : 0); P.A.y = a.p.y; const L0 = P.A.distanceTo(P.pos);
  const fl = Math.max(floorAt(P.pos.x, P.pos.z, P.pos.y), floorAt(P.A.x, P.A.z, P.pos.y)); P.L = L0; P.Lt = clamp(P.A.y - Math.max(fl + C.clear, wantY() - 17), C.minRope, Math.max(L0 + 16, 40));
  P.state = 'swing'; P.st = 0; P.webT++; P.ev('web', a);
}
function release(manual) {
  const lo = C.okDeg[0], hi = C.okDeg[1], good = manual && P.ang > lo && P.ang < hi && P.vel.y > 1 && P.st > 0.25, k = good ? C.best : C.rel; fwd(t1);
  if (P.vel.dot(t1) > 0 || good) P.vel.addScaledVector(t1, k.fwd); P.vel.y = Math.min(P.vel.y + (P.st > 0.2 ? k.up : 1), good ? 27 : 21); const lim = good ? C.vMax + 4 : C.vMax, q = hs(); if (q > lim && P.zip <= 0) { P.vel.x *= lim / q; P.vel.z *= lim / q; }
  P.state = 'air'; P.air = 0; P.refire = good ? 0.55 : 0.34; if (good) { P.combo++; P.gauge = Math.min(1, P.gauge + 0.22); } else if (manual) P.combo = 0; P.ev('release', good);
}
export function press(side = 0) {
  P.hold = true; P.holdT = 0; P.sideWant = side; P.idle = 0;
  if (P.state === 'air') shoot(); else if (P.state === 'run' || P.state === 'perch') jump(); else if (P.state === 'wall') kick();
}
export function aim(s) { if (P.hold) P.sideWant = s; }   // おしたまま むきを かえる
export function up() { if (!P.hold) return; P.hold = false; P.sideWant = 0; if (P.state === 'swing') release(true); }
function jump() { P.state = 'air'; P.air = 0; P.vel.y = C.jump; const q = hs(); if (q < 13) fwd(t1), P.vel.x = t1.x * 13, P.vel.z = t1.z * 13; P.refire = 0.24; P.pos.y += 0.1; P.ev('jump'); }
function kick() {   // かべを けって とおりへ もどる
  const n = P.wallN, tx = -n.z, tz = n.x; fwd(t1); let s = Math.sign(t1.x * tx + t1.z * tz) || 1; if (P.sideWant) { right(t2); s = (Math.sign(t2.x * tx + t2.z * tz) || 1) * P.sideWant; } else if (P.assist > 0 && P.target && Math.abs(t1.x * tx + t1.z * tz) < 0.5) s = Math.sign((P.target.x - P.pos.x) * tx + (P.target.z - P.pos.z) * tz) || s;
  P.vel.set(n.x * 13 + tx * s * 19, 14, n.z * 13 + tz * s * 19); P.h = Math.atan2(n.x * 0.45 + tx * s, n.z * 0.45 + tz * s); P.state = 'air'; P.air = 0; P.refire = 0.16; P.wallCd = 0.35; P.ev('kick');
}
export function zip() {
  if (P.gauge < 0.999 || P.state === 'sling') return false; P.gauge = 0; P.zip = C.zipT; if (P.state === 'swing') P.ev('drop'); fwd(P.vel).multiplyScalar(C.zipV); P.vel.y = P.pos.y < 14 ? 19 : 9; P.pos.y += 0.3; P.state = 'air'; P.air = 0; P.refire = 0.9; P.ev('zip'); return true;
}
function turn(a) { if (!a) return; P.h += a; const c = Math.cos(a), s = Math.sin(a), x = P.vel.x, z = P.vel.z; P.vel.x = x * c + z * s; P.vel.z = z * c - x * s; if (P.state === 'swing') { const dx = P.A.x - P.pos.x, dz = P.A.z - P.pos.z; P.A.x = P.pos.x + dx * c + dz * s; P.A.z = P.pos.z + dz * c - dx * s; } }
function steering(h) {
  const p = P.pos, edge = Math.max(Math.abs(p.x), Math.abs(p.z)); P.out = edge > 585;
  // いとを だした ほうへ まがる（＋が ひだり）。side は −1 が ひだり
  const want = P.hold ? P.sideWant : 0;
  const bend = want ? -want * C.bendSide : P.state === 'swing' ? -(P.chose ? P.chose * C.bendSide : P.side * C.bendAuto) : P.state === 'air' && P.chose && P.air < 0.45 ? -P.chose * C.bendSide * 0.45 : 0;
  const own = Math.max(Math.min(1, Math.abs(P.steer) * 1.6), want || (P.chose && (P.state === 'swing' || P.air < 0.45)) ? 1 : 0);   // じぶんで そうさ している つよさ
  let y = -P.steer * C.steer + bend;
  const picked = want || (P.state === 'swing' || P.air < 0.45 ? P.chose : 0);   // えらんだ ほうと ぎゃくには まがらない
  if (picked < 0) y = Math.max(0, y); else if (picked > 0) y = Math.min(0, y);
  if (P.out) y = clamp(angDiff(Math.atan2(-p.x, -p.z), P.h) * 3, -2.4, 2.4);
  else if ((P.guide || P.target) && P.assist > 0) {
    const g = P.guide || P.target, dx = g.x - p.x, dz = g.z - p.z; if (dx * dx + dz * dz > 25) { const d = angDiff(Math.atan2(dx, dz), P.h), auto = P.assist >= 2, w = auto ? 1 - own * 0.8 : (1 - own) * P.assist; y += clamp(d * 3, -2.1, 2.1) * w; }
  }
  if (P.state !== 'wall' && own < 0.5 && !P.out && hs() > 8) {   // かべに ちかづいたら すこし よける
    let q = 0; for (const s of [-1, 1]) { const a = P.h - s * 0.42, r = ray2(p.x, p.z, Math.sin(a), Math.cos(a), 17, p.y + 1); if (r) q += s * (1 - r.t / 17); } if (!P.wallAt || Math.abs(q) > 0.05) y += q * 2.1;
  }
  P.turn += (y - P.turn) * damp(5.5, h); turn(P.turn * h);
}
function land(y, box) {
  const imp = -P.vel.y; P.pos.y = y + C.R; P.vel.y = 0; if (P.state === 'swing') { P.ev('drop'); } P.state = 'run'; P.groundT = 0; P.idle = 0; P.combo = 0; P.floor = box; P.ev('land', imp);
}
function collide() {
  const p = P.pos, r = C.R;
  for (const c of near(p.x, p.z)) {
    const cx = clamp(p.x, c.x0, c.x1), cy = clamp(p.y, c.y0, c.y1), cz = clamp(p.z, c.z0, c.z1), dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= r * r) continue;
    let nx = 0, ny = 0, nz = 0, pen;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; nz = dz / d; pen = r - d; if (Math.abs(ny) > 0.6 && p.y > c.y1) { nx = nz = 0; ny = 1; pen = c.y1 + r - p.y; } }
    else { const m = [[p.x - c.x0, -1, 0, 0], [c.x1 - p.x, 1, 0, 0], [p.z - c.z0, 0, 0, -1], [c.z1 - p.z, 0, 0, 1], [c.y1 - p.y, 0, 1, 0], [p.y - c.y0, 0, -1, 0]].reduce((a, b) => b[0] < a[0] ? b : a); pen = m[0] + r; nx = m[1]; ny = m[2]; nz = m[3]; }
    // かどに ひっかからない ように、うえの はしは のりこえる
    if (Math.abs(ny) < 0.6 && c.y1 - p.y < 1.6 && P.state !== 'run' && !near(p.x, p.z).some(o => o !== c && o.y0 < c.y1 + 1.5 && o.y1 > c.y1 + 0.5 && p.x > o.x0 - r && p.x < o.x1 + r && p.z > o.z0 - r && p.z < o.z1 + r)) { p.y = c.y1 + r + 0.05; P.vel.y = Math.max(P.vel.y, 6); P.ev('vault'); continue; }
    p.x += nx * pen; p.y += ny * pen; p.z += nz * pen; const vn = P.vel.x * nx + P.vel.y * ny + P.vel.z * nz; if (vn >= 0) continue;
    if (ny > 0.6) { if (P.state !== 'run' && P.state !== 'perch') land(c.y1, c); else P.vel.y = 0; continue; }
    if (ny < -0.6) { P.vel.y = Math.min(P.vel.y, -2); continue; }
    const sp = hs(); if (Math.abs(nx) > Math.abs(nz)) { nx = Math.sign(nx); nz = 0; } else { nz = Math.sign(nz); nx = 0; }
    const v2 = P.vel.x * nx + P.vel.z * nz; P.vel.x -= v2 * nx; P.vel.z -= v2 * nz;
    if (P.state === 'wall') continue;
    if (-v2 < sp * 0.55 || sp < 5) { P.vel.x += nx * 3; P.vel.z += nz * 3; if (hs() > 4) P.h = Math.atan2(P.vel.x, P.vel.z); if (!(P.graze > 0)) { P.ev('graze'); P.graze = 0.4; } continue; }   // かすった
    if (P.wallCd > 0) continue; if (P.state === 'swing') P.ev('drop');
    P.state = 'wall'; P.wall = c; P.wallN.set(nx, 0, nz); P.wallT = 0; P.vel.set(P.vel.x * 0.35, Math.max(C.wallV, Math.min(34, sp * 0.8)), P.vel.z * 0.35); P.h = Math.atan2(-nx, -nz); P.ev('wall');
  }
}
export function step(h) {
  const p = P.pos, v = P.vel; if (P.state === 'sling') return; if (P.hold) P.holdT += h; P.wallCd = Math.max(0, (P.wallCd || 0) - h); P.graze = Math.max(0, (P.graze || 0) - h); P.zip = Math.max(0, P.zip - h);
  if (P.state !== 'perch' && P.state !== 'wall') steering(h);
  if (P.state === 'air') {
    P.air += h; if (P.zip > 0) { v.y += (-v.y * 1.6 + (p.y < 12 ? 9 : 1)) * h; } else { v.y = Math.max(-C.fallMax, v.y - C.g * h * (P.hold && v.y < 0 ? 0.75 : 1)); const q = hs(); if (q > C.vMax) { const k = 1 - 0.7 * h; v.x *= k; v.z *= k; } }
    P.refire -= h; if (P.hold && P.refire <= 0 && (v.y < 5 || P.air > 0.8) && (P.first || p.y < wantY() + 9 || p.y < (P.climb || 0))) shoot();
  } else if (P.state === 'swing') {
    if (P.hold && P.sideWant !== P.chose && P.st > 0.2) shoot();   // いとを つけかえる
    P.st += h; v.y -= C.gSwing * h; if (P.L > P.Lt) P.L = Math.max(P.Lt, P.L - C.reel * h); else P.L = Math.min(P.Lt, P.L + 13 * h);
    t1.subVectors(p, P.A); const d = t1.length(); t1.divideScalar(d); fwd(t2);
    t2.addScaledVector(t1, -t2.dot(t1)); if (t2.lengthSq() > 1e-4) t2.normalize(); const sp = v.length(); if (sp < C.vSwing) v.addScaledVector(t2, C.drive * h * (t2.y > -0.1 && sp < 16 ? 1.9 : 1)); else if (sp > C.vMax + 6 && P.zip <= 0) v.multiplyScalar(1 - 0.8 * h);
    if (d > P.L) { const vr = v.dot(t1), s0 = v.length(); p.addScaledVector(t1, P.L - d); if (vr > 0) { v.addScaledVector(t1, -vr); const s1 = v.length(); if (s1 > 1) v.multiplyScalar(Math.min(s0, s1 * 1.04) / s1); } }
    fwd(t2); const al = (p.x - P.A.x) * t2.x + (p.z - P.A.z) * t2.z; P.ang = Math.atan2(al, Math.max(0.1, P.A.y - p.y)) * 57.3;
    if (P.st > 0.3 && ((P.ang > C.autoDeg && v.y > 0) || p.y > P.A.y - 2 || P.st > 3.4 || (v.dot(t2) < 2 && P.st > 0.8))) release(false);
  } else if (P.state === 'wall') {
    P.wallT += h; const c = P.wall, n = P.wallN; v.y = Math.max(C.wallV * 0.75, v.y - 7 * h); v.x += -n.x * 6 * h; v.z += -n.z * 6 * h;
    const off = p.x < c.x0 - 1.3 || p.x > c.x1 + 1.3 || p.z < c.z0 - 1.3 || p.z > c.z1 + 1.3;
    if (p.y > c.y1 - 0.4 || off) { P.state = 'air'; P.air = 0; P.refire = 0.3; v.set(-n.x * 13, off ? 8 : 11, -n.z * 13); if (!off) p.y = Math.max(p.y, c.y1 + C.R); P.ev('top'); }
    else if (P.wallT > (c.y1 - p.y > 45 ? 1.5 : 2.6)) kick();
  } else if (P.state === 'run') {
    P.groundT += h; P.idle += h; const stop = P.stopOk && P.idle > 2.4 && !P.hold, want = stop ? 0 : C.runV; fwd(t1); let q = v.x * t1.x + v.z * t1.z; q += (want - q) * damp(stop ? 3.5 : q > want ? 1.6 : 6, h); v.x = t1.x * q; v.z = t1.z * q; v.y = -2;
    if (stop && q < 0.6) { P.state = 'perch'; v.set(0, 0, 0); P.ev('perch'); }
    if (P.hold && P.groundT > 0.16) jump();
  }
  if (P.state !== 'perch') p.addScaledVector(v, h);
  const was = P.state; collide();
  if (p.y < C.R + 0.02 && P.state !== 'perch') {
    if (isWater(p.x, p.z)) { p.y = C.R; v.y = 25; if (P.state === 'swing') P.ev('drop'); P.state = 'air'; P.air = 0; P.refire = 0.4; P.ev('splash'); }
    else { if (P.state !== 'run') land(0, null); p.y = C.R; if (v.y < 0) v.y = 0; }
  } else if (P.state === 'run' && was === 'run' && floorAt(p.x, p.z, p.y) < p.y - C.R - 0.6) { P.state = 'air'; P.air = 0; v.y = 8; P.refire = 0.3; fwd(t1); v.addScaledVector(t1, 4); P.ev('leap'); }
  if (p.y < 3.4) for (const t of tramps) if ((p.x - t.x) ** 2 + (p.z - t.z) ** 2 < 56) { v.y = C.tramp; p.y = 3.5; if (P.state === 'swing') P.ev('drop'); P.state = 'air'; P.air = 0; P.refire = 1.1; t.k = 1; t.t = 0; P.gauge = Math.min(1, P.gauge + 0.3); P.ev('tramp'); break; }
  if (hs() > 3 && P.state !== 'wall' && (P.state !== 'swing' || v.x * Math.sin(P.h) + v.z * Math.cos(P.h) > 0)) P.h = Math.atan2(v.x, v.z); P.maxH = Math.max(P.maxH, p.y); P.speed = v.length();
}
export function sim(dt) { const n = Math.max(1, Math.ceil(dt * 120 - 0.01)), h = dt / n; for (let i = 0; i < n; i++) step(h); }
