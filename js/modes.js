// あそび：いとだま・わっか・金の クモ・ドローン
import { THREE, V3, U, G, CFG, bake, col, put, modelMat, rng, rand, clamp, lerp, damp } from 'core';
import { stX, golds, ray2, ray3, isWater, floorAt, cols } from 'city';
import { P } from 'player';
export const group = new THREE.Group(); let ev = () => {}; export const onEv = f => ev = f;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), a = new V3(), b = new V3();

/* ---------- いとだま ---------- */
const NC = 520; let cm; const coins = []; let coinN = 0;
function buildCoins() {
  const g = new THREE.Group(), w = col(0xffffff, 0.35), k = col(0xd8d8d8, 0.2); put(g, G.sph(0.62, 8, 6), k); for (const r of [[0, 0, 0], [1.2, 0.5, 0], [0.5, 1.4, 0], [2.4, 0.3, 1]]) put(g, G.tor(0.6, 0.09, 3, 11), w, 0, 0, 0, ...r);
  cm = new THREE.InstancedMesh(bake(g), modelMat({ rim: 0.9, vert: 'float ca=uTime*2.4+instanceMatrix[3].x*0.2+instanceMatrix[3].z*0.2; transformed.xz=mat2(cos(ca),-sin(ca),sin(ca),cos(ca))*transformed.xz; transformed.y+=sin(ca*1.2)*0.16;' }), NC); cm.frustumCulled = false; group.add(cm); const c = new THREE.Color(); for (let i = 0; i < NC; i++) cm.setColorAt(i, c.set([0xff7a2e, 0xffc53a, 0x2fd0c0, 0xff5d8f][i % 4])); cm.count = 0;
}
function setCoins(list) { coins.length = 0; list.slice(0, NC).forEach((p, i) => { const c = { p, r: 0, i }; coins.push(c); cm.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z)); cm.setColorAt(i, new THREE.Color([0xff7a2e, 0xffc53a, 0x2fd0c0, 0xff5d8f][Math.floor(i / 7) % 4])); }); cm.count = coins.length; cm.instanceMatrix.needsUpdate = true; cm.instanceColor.needsUpdate = true; }
function cityCoins() { const r = rng(9), L = []; let g = 0; while (L.length < 490 && g++ < 900) { const v = r() < 0.5, k = stX(Math.floor(r() * 11) - 5), s = stX(Math.floor(r() * 11) - 5) + 42, lo = 10 + r() * 7; if (L.some(o => Math.hypot(o.x - (v ? k : s), o.z - (v ? s : k)) < 30)) continue; for (let i = -3; i <= 3; i++) { const t = i * 5.5, y = lo + i * i * 1.6; L.push(v ? new V3(k, y, s + t) : new V3(s + t, y, k)); } } return L; }
function stepCoins(dt) {
  let up = false; for (const c of coins) {
    if (c.r > 0) { c.r -= dt; if (c.r <= 0 && T.mode !== 'race') { cm.setMatrixAt(c.i, M.makeTranslation(c.p.x, c.p.y, c.p.z)); up = true; } continue; }
    const d = c.p.distanceToSquared(P.pos); if (d < 34) { c.r = 45; cm.setMatrixAt(c.i, ZERO); up = true; T.coins++; coinN = T.t - (T.coinT || -9) < 1.4 ? coinN + 1 : 0; T.coinT = T.t; P.gauge = Math.min(1, P.gauge + 0.035); ev('coin', { p: c.p, n: coinN }); }
  } if (up) cm.instanceMatrix.needsUpdate = true;
}
/* ---------- 金の クモ ---------- */
let gm, gp, beam; export const got = new Set();
function buildGold() {
  const g = new THREE.Group(), y = col(0xffb91c, 0.55), y2 = col(0xffe08a, 0.8), k = col(0x3a2208); put(g, G.sph(0.9, 14, 10), y, 0, 0, -0.3).scale.set(1, 0.9, 1.1); put(g, G.sph(0.6, 14, 10), y2, 0, 0.1, 0.85); for (const s of [-1, 1]) { put(g, G.sph(0.13, 8, 6), k, s * 0.24, 0.24, 1.36); for (let i = 0; i < 4; i++) { const an = (i - 1.5) * 0.5, m = put(g, G.cap(0.1, 0.9, 3, 6), y, s * 1.15, 0.35, 0.25 + (1.5 - i) * 0.34); m.rotation.set(0, s * an, s * 1.0); const n = put(g, G.cap(0.08, 0.8, 3, 6), y2, s * 1.85, 0.25, 0.25 + (1.5 - i) * 0.62); n.rotation.set(0, 0, s * -0.5); } }
  gm = new THREE.InstancedMesh(bake(g), modelMat({ rim: 1, vert: 'float ca=uTime*1.6; transformed.xz=mat2(cos(ca),-sin(ca),sin(ca),cos(ca))*transformed.xz; transformed.y+=sin(uTime*2.2)*0.3;' }), golds.length); gm.frustumCulled = false; group.add(gm);
  gp = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.5, 1.5, 1, 14, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: U, vertexShader: 'varying float vy; varying float vd; varying vec3 n; varying vec3 e; void main(){ vy=uv.y; vec4 w=instanceMatrix*vec4(position,1.0); n=normal; e=normalize(cameraPosition-w.xyz); vd=length(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float vy,vd; varying vec3 n; varying vec3 e; uniform float uTime; void main(){ float a=pow(clamp(1.0-vy,0.0,1.0),1.4)*pow(abs(dot(normalize(vec3(n.x,0.,n.z)),normalize(vec3(e.x,0.,e.z)))),2.0)*(1.0-smoothstep(150.0,520.0,vd))*(0.75+0.25*sin(uTime*3.0-vy*20.0)); gl_FragColor=vec4(vec3(1.0,0.72,0.2)*a*0.6,1.0); }' }), golds.length); gp.frustumCulled = false; gp.renderOrder = 7; group.add(gp);
  const bm = gp.material.clone(); bm.uniforms = U; bm.fragmentShader = bm.fragmentShader.replace('smoothstep(150.0,520.0,vd)', 'smoothstep(700.0,1300.0,vd)').replace('vec3(1.0,0.72,0.2)*a*0.6', 'vec3(1.0,0.22,0.55)*a*1.25*smoothstep(14.0,60.0,vd)');
  beam = new THREE.InstancedMesh(gp.geometry, bm, 1); beam.frustumCulled = false; beam.renderOrder = 8; beam.visible = false; group.add(beam);
}
function drawGold() { golds.forEach((p, i) => { const on = T.mode === 'free' && !got.has(i); gm.setMatrixAt(i, on ? M.makeTranslation(p.x, p.y, p.z) : ZERO); gp.setMatrixAt(i, on ? M.makeScale(1, 90, 1).setPosition(p.x, p.y + 45, p.z) : ZERO); }); gm.instanceMatrix.needsUpdate = gp.instanceMatrix.needsUpdate = true; }

/* ---------- わっかの コース ---------- */
export const COURSES = [
  { name: 'あさの さんぽみち', start: 0, mood: 'morning', r: 10.5, gap: 66, pts: [[0, 5], [0, 1], [-3, 1], [-3, -2], [-1, -2], [-1, -5]], gold: 56 },
  { name: 'ゆうやけ ツイスト', start: 1, mood: 'sunset', r: 9.5, gap: 62, pts: [[-5, 0], [-2, 0], [-2, -3], [1, -3], [1, 0], [4, 0], [4, -3], [5, -3]], gold: 70 },
  { name: 'よるの だいぼうけん', start: 2, mood: 'night', r: 8.5, gap: 60, pts: [[0, -5], [0, -2], [-3, -2], [-3, 2], [-1, 2], [-1, 4], [1, 4], [1, 0], [4, 0], [4, 3], [5, 3]], gold: 92 },
];
export function coursePath(c) {   // とおりの まがりかどを まるくした みち
  const s = [[0, 500], [-500, 0], [0, -500]][c.start], pts = [new V3(s[0], 0, s[1]), ...c.pts.map(p => new V3(stX(p[0]), 0, stX(p[1])))], out = []; const R = 27;
  for (let i = 0; i < pts.length - 1; i++) { const A = pts[i], B = pts[i + 1], d = B.clone().sub(A), l = d.length(); d.divideScalar(l); const s0 = i ? R : 0, s1 = i < pts.length - 2 ? R : 0; for (let t = s0; t < l - s1; t += 2) out.push(A.clone().addScaledVector(d, t)); if (s1) { const C = pts[i + 2].clone().sub(B).normalize(), p0 = B.clone().addScaledVector(d, -R), p2 = B.clone().addScaledVector(C, R); for (let q = 0; q < 1; q += 0.05) out.push(p0.clone().multiplyScalar((1 - q) ** 2).addScaledVector(B, 2 * q * (1 - q)).addScaledVector(p2, q * q)); } }
  let s2 = 0; out[0].w = 0; for (let i = 1; i < out.length; i++) { s2 += out[i].distanceTo(out[i - 1]); out[i].w = s2; } return out;
}
export const rings = []; let rg, rMats;
function buildRings() {
  const g = new THREE.Group(), w = col(0xffffff, 0.7), o = col(0xffffff, 1.0); put(g, G.tor(1, 0.045, 8, 48), o); for (let i = 0; i < 16; i++) { const an = i / 16 * 6.283; put(g, G.tor(0.075, 0.022, 5, 12), w, Math.cos(an), Math.sin(an), 0, 0, Math.PI / 2 + 0.4, an); } rg = bake(g);
  rMats = [0xffb01f, 0x35d8c8, 0x8fa0b8].map((c, i) => { const m = modelMat({ rim: 0.6, glowMul: i === 0 ? '*mix(1.15,0.55,uNight)' : '' }); m.color.set(c); if (i === 2) { m.transparent = true; m.opacity = 0.45; } return m; });
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(rg, rMats[1]); m.visible = false; group.add(m); rings.push(m); }
  rFlash = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.5), transparent: true, depthWrite: false, fog: false })); rFlash.visible = false; group.add(rFlash);
}
let rFlash, rfT = 9;
function setupRace(ci) {
  const c = COURSES[ci], path = coursePath(c), L = path[path.length - 1].w, n = Math.floor((L - 80) / c.gap); T.list = []; const co = [];
  const at = s => { let i = path.findIndex(p => p.w >= s); if (i < 1) i = 1; const A = path[i - 1], B = path[i], k = (s - A.w) / Math.max(0.01, B.w - A.w); return { p: A.clone().lerp(B, k), d: B.clone().sub(A).normalize() }; };
  for (let i = 0; i <= n; i++) { const s = 80 + i * c.gap, q = at(Math.min(s, L - 1)); q.p.y = clamp(30 + Math.sin(i * 1.15 + ci) * 9 + (i === 0 ? 14 : 0), 16, 48); T.list.push({ p: q.p, d: q.d, r: c.r }); if (i < n) for (let k = 1; k <= 4; k++) { const u = k / 5, e = at(s + u * c.gap); e.p.y = 30 + Math.sin((i + u) * 1.15 + ci) * 9 - Math.sin(u * Math.PI) * 9; e.p.y = Math.max(7, e.p.y); co.push(e.p); } }
  setCoins(co); T.idx = 0; T.hit = 0; T.len = L; T.par = Math.round(c.gold / CFG.pace);
}
// もくひょうへ すこし ひきよせる
function home(p, dist, k, dt, on = true, side = k) {
  if (!on || (P.state !== 'air' && P.state !== 'swing')) return; const v = P.vel, tt = clamp(dist / Math.max(12, Math.hypot(v.x, v.z)), 0.15, 2), dx = p.x - P.pos.x, dy = p.y - P.pos.y, dz = p.z - P.pos.z, h = Math.hypot(dx, dz) || 1, fx = Math.sin(P.h), fz = Math.cos(P.h);
  const wy = dy / tt + (P.state === 'air' && P.zip <= 0 ? 11 * tt : 0); v.y += clamp((wy - v.y) * 4, -k, k) * dt; const la = dx * -fz + dz * fx, lv = la / tt; v.x += -fz * clamp(lv * 3, -side * 0.6, side * 0.6) * dt; v.z += fx * clamp(lv * 3, -side * 0.6, side * 0.6) * dt;
}
function stepRace(dt) {
  const r = T.list[T.idx]; if (!r) return; a.subVectors(P.pos, r.p); const s = a.dot(r.d), s0 = T.ps ?? s; T.ps = s; const lat = a.addScaledVector(r.d, -s).length();
  if (s < 0 && s > -52 && lat < 30) { const lv = P.assist >= 2 ? 2 : P.assist > 0 ? 1 : 0, own = P.chose || Math.abs(P.steer) > 0.1; home(r.p, -s, [9, 16, 60][lv], dt, lat > r.r * 0.35, own && lv < 2 ? 0 : [0, 9, 60][lv]); }
  if (s0 < 0 && s >= 0 && lat < 60 || s > 24 && lat < 80 || (s >= 0 && s0 === s && lat < 60)) {
    const ok = lat < r.r + (P.assist >= 2 ? 1 : 2.5); T.ps = undefined; if (ok) { T.hit++; P.gauge = Math.min(1, P.gauge + 0.12); rFlash.position.copy(r.p); rFlash.quaternion.setFromUnitVectors(new V3(0, 0, 1), r.d); rfT = 0; } ev(ok ? 'ring' : 'miss', { p: r.p, d: r.d, r: r.r, n: T.hit }); T.idx++;
    if (T.idx >= T.list.length) finish();
  }
}
function drawRings(dt) { rings.forEach((m, k) => { const r = T.mode === 'race' && T.on ? T.list[T.idx + k] : null; m.visible = !!r; if (!r) return; m.position.copy(r.p); Q.setFromUnitVectors(b.set(0, 0, 1), r.d); m.quaternion.copy(Q); m.rotateZ(U.uTime.value * (k ? 0.3 : 0.9)); m.scale.setScalar(r.r * (k ? 1 : 1 + Math.sin(U.uTime.value * 5) * 0.025)); m.material = k ? rMats[1] : rMats[0]; }); rfT += dt; rFlash.visible = rfT < 0.45; if (rFlash.visible) { rFlash.scale.setScalar(10 + rfT * 34); rFlash.material.opacity = 1 - rfT / 0.45; } }

/* ---------- いたずら ドローン ---------- */
let dr, cocoon; export const D = { on: false, p: new V3(), v: new V3(), hp: 1, crumbs: [], big: false, t: 0, hitT: 9 };
function buildDrone() {
  const g = new THREE.Group(), w = col(0x7a4fd0), d = col(0x2a2146), y = col(0xffd13b, 1.0), k = col(0x15121f), r = col(0xff4a5e, 1.2); put(g, G.sph(1.1, 20, 14), w).scale.set(1.15, 0.85, 1); put(g, G.tor(1.12, 0.16, 8, 26), d, 0, -0.06, 0, Math.PI / 2).scale.set(1.12, 0.98, 1); put(g, G.sph(0.5, 16, 12), y, 0, 0.08, -0.82); put(g, G.sph(0.22, 12, 8), k, 0, 0.08, -1.24); put(g, G.box(1.15, 0.2, 0.5), d, 0, 0.6, -0.72, -0.35); put(g, G.sph(0.14, 8, 6), r, 0, 1.15, 0); put(g, G.cyl(0.05, 0.05, 0.4, 6), d, 0, 0.95, 0);
  put(g, G.sph(0.75, 12, 10), col(0xd9a35c), 0, -1.35, 0.1).scale.set(1, 1.05, 0.9); put(g, G.cyl(0.18, 0.3, 0.3, 8), col(0xb07b3a), 0, -0.72, 0.1); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { put(g, G.cap(0.1, 1.1, 3, 6), d, x * 1.25, 0.2, z * 1.0, 0, -x * z * 0.75, Math.PI / 2); put(g, G.cyl(0.2, 0.24, 0.35, 10), w, x * 1.75, 0.36, z * 1.45); }
  dr = new THREE.Group(); const m = new THREE.Mesh(bake(g), modelMat({ rim: 1 })); m.castShadow = true; dr.add(m); dr.rot = []; const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, fog: false }); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const q = new THREE.Group(); q.position.set(x * 1.75, 0.6, z * 1.45); const c = new THREE.Mesh(new THREE.CircleGeometry(0.95, 20), bm); c.rotation.x = -Math.PI / 2; q.add(c); const bl = new THREE.Mesh(G.box(1.8, 0.04, 0.14), m.material); bl.geometry = bake(new THREE.Group().add(new THREE.Mesh(G.box(1.8, 0.04, 0.14), d))); q.add(bl); dr.add(q); dr.rot.push(q); }
  const cg = new THREE.Group(); for (let i = 0; i < 16; i++) put(cg, G.tor(1.75, 0.2, 5, 26), col(i % 2 ? 0xffffff : 0xe4e2f5, 0.35), 0, 0, 0, i * 1.3, i * 0.9, i * 2.1); cocoon = new THREE.Mesh(bake(cg), modelMat({ rim: 0.8 })); cocoon.visible = false; dr.add(cocoon); dr.visible = false; group.add(dr);
}
function spawnDrone() {
  D.big = T.caught === T.goal - 1; D.hp = D.big ? 3 : 1; D.on = true; D.caught = 0; D.t = 0; D.crumbs.length = 0; const f = new V3(Math.sin(P.h), 0, Math.cos(P.h)); let best = null, bs = 1e9; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = stX(i), z = stX(j), dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz), s = Math.abs(d - 120) - (dx * f.x + dz * f.z) / d * 60; if (s < bs) { bs = s; best = [i, j]; } }
  D.i = best[0]; D.j = best[1]; D.p.set(stX(D.i), 40, stX(D.j)); D.di = 0; D.dj = 0; pickTurn(); D.hd = Math.atan2(D.di, D.dj); dr.scale.setScalar(D.big ? 2.3 : 1.25); dr.visible = true; cocoon.visible = false; dr.rotation.set(0, D.hd, 0); ev('spawn', { big: D.big });
}
function pickTurn() { const o = []; for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = D.i + x, j = D.j + z; if (Math.abs(i) > 5 || Math.abs(j) > 5 || (x === -D.di && z === -D.dj && (x || z))) continue; const away = (stX(i) - P.pos.x) * x + (stX(j) - P.pos.z) * z; o.push({ x, z, s: Math.random() * 60 + clamp(away, -80, 80) + (x === D.di && z === D.dj ? 34 : 0) }); } o.sort((u, v) => v.s - u.s); const q = o[0]; D.di = q.x; D.dj = q.z; D.i += q.x; D.j += q.z; }
function stepDrone(dt) {
  D.t += dt; D.hitT += dt; dr.rot.forEach((r, i) => r.rotation.y += dt * (i % 2 ? 40 : -40) * (D.caught ? 0.1 : 1));
  if (D.caught) { D.caught += dt; cocoon.scale.setScalar(Math.min(1, D.caught * 5)); a.copy(P.pos).addScaledVector(b.set(Math.sin(P.h), 0, Math.cos(P.h)), 9); a.y += 3; D.p.lerp(a, damp(3.4, dt)); dr.position.copy(D.p); dr.rotation.y += dt * 9; if (D.caught > 1.05) { ev('pop', { p: D.p.clone() }); dr.visible = false; D.on = false; D.caught = 0; T.next = 1.2; if (T.caught >= T.goal) finish(); } return; }
  const tx = stX(D.i), tz = stX(D.j), dx = tx - D.p.x, dz = tz - D.p.z, l = Math.hypot(dx, dz); if (l < 14) pickTurn(); const dist = D.p.distanceTo(P.pos); let sp = lerp(25.5, 10, clamp((dist - 35) / 85, 0, 1)) * (D.big ? 1.05 : 1) * clamp(1.12 - D.t * 0.008, 0.62, 1.12); if (D.hitT < 1) sp *= 0.55;
  const want = Math.atan2(dx, dz); let dh = want - D.hd; while (dh > Math.PI) dh -= 6.283; while (dh < -Math.PI) dh += 6.283; const dd = clamp(dh, -2.6 * dt, 2.6 * dt); D.hd += dd; D.v.set(Math.sin(D.hd) * sp, 0, Math.cos(D.hd) * sp); const y = 33 + Math.sin(D.t * 0.8) * 9; D.v.y = (y - D.p.y) * 1.5; D.p.addScaledVector(D.v, dt);
  dr.position.copy(D.p); dr.position.y += Math.sin(D.t * 5) * 0.25; dr.rotation.set(0.24, D.hd, clamp(-dd / dt * 0.2, -0.5, 0.5)); if (D.hitT < 0.5) dr.rotation.z += Math.sin(D.hitT * 40) * (0.5 - D.hitT); const C = D.crumbs; if (!C.length || C[C.length - 1].distanceTo(D.p) > 9) { C.push(D.p.clone()); if (C.length > 90) C.shift(); }
  if (dist < 7 && D.hitT > 0.8) capture(true);
}
export const inReach = () => { if (T.mode !== 'chase' || !T.on || !D.on || D.caught || D.hitT < 0.9) return false; a.subVectors(D.p, P.pos); const d = a.length(); if (d > (D.big ? 48 : 40)) return false; a.divideScalar(d); return a.x * Math.sin(P.h) + a.z * Math.cos(P.h) > 0.15 && ray3(P.pos, a, d) >= d - 2.5; };
export function capture(touch) {
  if (!touch && !inReach()) return false; D.hp--; D.hitT = 0; const done = D.hp <= 0; if (done) { D.caught = 0.001; T.caught++; cocoon.visible = true; cocoon.scale.setScalar(0.01); }
  a.subVectors(D.p, P.pos).normalize(); P.vel.addScaledVector(a, 9); P.vel.y = Math.max(P.vel.y, 13); ev(done ? 'caught' : 'hit', { p: D.p, d: D.p, n: T.caught, left: D.hp }); return true;
}

/* ---------- ぜんたい ---------- */
export const T = { mode: '', on: false, t: 0, coins: 0, list: [], idx: 0, hit: 0, caught: 0, goal: 5, next: 0, target: null, course: 0 };
export function build() { buildCoins(); buildGold(); buildRings(); buildDrone(); drawGold(); }
export function start(mode, o = {}) {
  Object.assign(T, { mode, on: false, t: 0, coins: 0, idx: 0, hit: 0, caught: 0, next: 1.5, coinT: -9, ps: undefined, course: o.course || 0, done: false, list: [], lock: -1, near: null }); D.on = false; D.caught = 0; dr.visible = beam.visible = false; guideT = 0; P.guide = P.target = null; P.climb = 0; P.capture = mode === 'chase' ? () => capture() : null; P.stopOk = mode === 'free';
  if (mode === 'race') setupRace(T.course); else setCoins(mode === 'title' ? [] : cityCoins()); drawGold();
}
export function begin() { T.on = true; T.t = 0; }
function finish() { T.on = false; T.done = true; P.target = P.guide = null; ev('finish'); }
export const tgt = new V3(); let guideT = 0;
function losPt(q) { b.subVectors(q, P.pos); const d = Math.hypot(b.x, b.z); return d < 3 || !ray2(P.pos.x, P.pos.z, b.x / d, b.z / d, d, P.pos.y - 2); }
export function update(dt) {
  const bt = !T.on ? null : T.mode === 'free' ? T.near : T.mode === 'chase' && D.on && !D.caught ? D.p : null; beam.visible = !!bt; if (bt) { const w = clamp(bt.distanceTo(P.pos) / 70, 1, 3.2); beam.setMatrixAt(0, M.makeScale(w, 170, w).setPosition(bt.x, bt.y + 85, bt.z)); beam.instanceMatrix.needsUpdate = true; }
  drawRings(dt); stepCoins(dt); if (!T.on) { if (D.caught) stepDrone(dt); return; } T.t += dt; guideT -= dt; P.target = null;
  if (T.mode === 'race') { stepRace(dt); if (T.on) { P.target = tgt.copy(T.list[T.idx].p); P.guide = null; } }
  if (T.mode === 'chase') {
    if (D.on) stepDrone(dt); else if (T.on && T.caught < T.goal && (T.next -= dt) <= 0) spawnDrone();
    if (D.on && !D.caught) { P.target = tgt.copy(D.p); if (guideT <= 0) { guideT = 0.25; P.guide = null; if (!losPt(D.p)) { for (let i = D.crumbs.length - 1; i >= 0; i--) if (losPt(D.crumbs[i])) { P.guide = D.crumbs[i]; break; } } } } else P.guide = null;
  }
  if (T.mode === 'free') {
    golds.forEach((g, i) => { if (!got.has(i) && g.distanceTo(P.pos) < (P.assist >= 2 ? 7 : 12)) { got.add(i); drawGold(); P.gauge = 1; ev('gold', { p: g, n: got.size }); } });
    let n = T.lock ?? -1; if (n < 0 || got.has(n)) { let md = 1e9; n = -1; golds.forEach((g, i) => { const h0 = Math.hypot(g.x - P.pos.x, g.z - P.pos.z) || 1, f = ((g.x - P.pos.x) * Math.sin(P.h) + (g.z - P.pos.z) * Math.cos(P.h)) / h0, d = Math.max(60, h0) * (1.7 - f); if (!got.has(i) && d < md) { md = d; n = i; } }); T.lock = n; }
    const bd = n < 0 ? 1e9 : golds[n].distanceTo(P.pos); T.near = n < 0 ? null : golds[n]; P.climb = 0; if (n >= 0) { const g = golds[n], hd = Math.hypot(g.x - P.pos.x, g.z - P.pos.z); if (hd < 130) P.climb = g.y + 9; if (bd < 70 && (g.x - P.pos.x) * Math.sin(P.h) + (g.z - P.pos.z) * Math.cos(P.h) > 0) {   // たかさは じぶんで かえられないので よせる。よこは じぶんで
      const auto = P.assist >= 2, free = auto || !(P.chose || Math.abs(P.steer) > 0.1); home(g, hd, auto ? 46 : 30, dt, true, auto ? 46 : free && P.assist > 0 ? 10 : 0); } } if (P.assist >= 2) P.target = T.near;
  }
}
export { drawGold };
