// うえから みた ちず（むいている ほうが いつも うえ）
import { clamp, damp, angDiff } from 'core';
import { cols, golds, isWater, LAND } from 'city';
import { P } from 'player';
import { T, D, got, COURSES, coursePath } from 'modes';
const K = 0.6, SZ = Math.round(LAND * 2 * K); let base = null, range = 300, ang = 0, path = null, pathC = -1;
function build() {
  base = document.createElement('canvas'); base.width = base.height = SZ; const c = base.getContext('2d'); c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, SZ, SZ);
  c.fillStyle = '#5fb4dc'; for (let x = -LAND; x < LAND; x += 5) for (let z = -LAND; z < LAND; z += 5) if (isWater(x + 2, z + 2)) c.fillRect((x + LAND) * K, (z + LAND) * K, 5 * K + 0.6, 5 * K + 0.6);
  for (const b of cols) { const w = b.x1 - b.x0, d = b.z1 - b.z0; if (b.y1 < 6 || w < 5 || d < 5) continue; const k = clamp(b.y1 / 110, 0, 1); c.fillStyle = `rgb(${Math.round(158 - 70 * k)},${Math.round(160 - 66 * k)},${Math.round(186 - 46 * k)})`; c.fillRect((b.x0 + LAND) * K, (b.z0 + LAND) * K, w * K, d * K); }
}
/* full：まち ぜんぶ（むきは 90ど きざみ）。goal：つぎの もくひょう */
export function draw(cv, goal, dt, time, full = false) {
  if (!base) build(); const dpr = Math.min(devicePixelRatio || 1, 2), css = cv.clientWidth || 120, px = Math.round(css * dpr); if (cv.width !== px) cv.width = cv.height = px;
  const c = cv.getContext('2d'), R = css / 2, dist = goal ? Math.hypot(goal.x - P.pos.x, goal.z - P.pos.z) : 200;
  if (P.state === 'sling') ang = P.h;
  if (!full) { range += (clamp(dist * 1.25, 190, 460) - range) * damp(dt > 1 ? 99 : 1.5, dt); ang += angDiff(P.h, ang) * damp(9, dt); }
  const s = full ? R / (LAND + 14) : R / range, h = full ? Math.round(P.h / (Math.PI / 2)) * Math.PI / 2 : ang, cx = full ? 0 : P.pos.x, cz = full ? 0 : P.pos.z, co = Math.cos(h), si = Math.sin(h), m = full ? 1.5 : 1;
  const at = (x, z) => { x -= cx; z -= cz; return [R + (-x * co + z * si) * s, R - (x * si + z * co) * s]; };
  const dot = (x, y, r, f, st, w = 2) => { c.beginPath(); c.arc(x, y, r, 0, 6.3); if (st) { c.lineWidth = w * 2; c.strokeStyle = st; c.stroke(); } c.fillStyle = f; c.fill(); };
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#5fb4dc'; c.fillRect(0, 0, css, css);
  c.save(); const o = at(0, 0); c.translate(o[0], o[1]); c.transform(-co * s, -si * s, si * s, -co * s, 0, 0); c.drawImage(base, -LAND, -LAND, LAND * 2, LAND * 2); c.restore();
  const [px0, py0] = at(P.pos.x, P.pos.z);
  if (T.mode === 'race') {   // コースの みち（とおった ところは うすく）
    if (pathC !== T.course) { path = coursePath(COURSES[pathC = T.course]); } const n = T.list.length, w0 = 80 + (T.idx - 1) * COURSES[T.course].gap, wE = 80 + (n - 1) * COURSES[T.course].gap;
    const line = (f, col, w) => { c.beginPath(); let on = false; path.forEach((p, i) => { if (i % 4 && p.w < wE - 8 || !f(p.w)) return; const q = at(p.x, p.z); on ? c.lineTo(...q) : c.moveTo(...q); on = true; }); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    c.lineCap = c.lineJoin = 'round'; line(w => w <= w0 + 8, '#ffffff99', 3 * m); line(w => w >= w0 && w <= wE, '#1b2a57', 7 * m); line(w => w >= w0 && w <= wE, '#ff8a3a', 4 * m);
    const e = T.list[n - 1]; if (e) { const [x, y] = at(e.p.x, e.p.z); dot(x, y, 5 * m, '#fff', '#1b2a57', 1.5); dot(x, y, 2.4 * m, '#d94a0a'); }
  }
  if (T.mode === 'free') golds.forEach((g, i) => { if (got.has(i)) return; const [x, y] = at(g.x, g.z); dot(x, y, 3.2 * m, '#ffc53a', '#1b2a57', 1); });
  if (goal) {
    let [x, y] = at(goal.x, goal.z); if (!full) { const dx = x - R, dy = y - R, l = Math.hypot(dx, dy), q = R - 11; if (l > q) { x = R + dx / l * q; y = R + dy / l * q; } }
    c.beginPath(); c.setLineDash([4, 5]); c.moveTo(px0, py0); c.lineTo(x, y); c.lineWidth = 2.5; c.strokeStyle = '#d6246e'; if (T.mode !== 'race') c.stroke(); c.setLineDash([]);
    const pu = (time * 0.9) % 1; c.beginPath(); c.arc(x, y, (6 + pu * 9) * m, 0, 6.3); c.lineWidth = 2.5; c.strokeStyle = `rgba(214,36,110,${1 - pu})`; c.stroke(); dot(x, y, 5.5 * m, '#ff3d86', '#fff', 2);
  }
  c.save(); c.translate(px0, py0); c.rotate(angDiff(h, P.h)); c.scale(m, m); c.beginPath(); c.moveTo(0, -10); c.lineTo(7.5, 7.5); c.lineTo(0, 3.5); c.lineTo(-7.5, 7.5); c.closePath(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.stroke(); c.fillStyle = '#1b2a57'; c.fill(); c.restore();
}
