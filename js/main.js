// ぜんたいの すすみ・カメラ・そうさ・がめん
import { THREE, V3, CFG, U, VERSION, clamp, lerp, damp, rand, smooth, angDiff } from 'core';
import * as City from 'city'; import * as Sky from 'sky'; import { Hero, S } from 'hero'; import * as FX from 'fx';
import * as PL from 'player'; import * as MD from 'modes'; import * as AU from 'audio'; import { Post } from 'post'; import * as MP from 'map';
const P = PL.P, T = MD.T, D = MD.D, $ = i => document.getElementById(i), QP = new URLSearchParams(location.search);
const store = { get(k, d) { try { const v = localStorage.getItem('byoon_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('byoon_' + k, JSON.stringify(v)); } catch (e) {} } };
$('ver').textContent = VERSION;

/* ---------- えがく じゅんび ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); $('stage').appendChild(renderer.domElement); renderer.domElement.style.touchAction = 'none';
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setPixelRatio(1);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, 0.3, 5200), post = new Post(renderer);
const TIERS = [{ d: 0.9, ms: 0, bloom: false, sh: 1024 }, { d: 1.2, ms: 2, bloom: true, sh: 1024 }, { d: 1.6, ms: 4, bloom: true, sh: 2048 }, { d: 2, ms: 4, bloom: true, sh: 2048 }];
let quality = store.get('q', 'auto'), tier = QP.has('q') ? +QP.get('q') : clamp(store.get('tier', 2), 0, 3), portrait = true, W = 1, H = 1, shMap = 0; if (quality === 'light') tier = 0;
function resize() {
  W = innerWidth; H = innerHeight; portrait = H > W; const t = TIERS[tier], d = Math.min(devicePixelRatio || 1, t.d), pw = Math.max(2, Math.round(W * d)), ph = Math.max(2, Math.round(H * d)); renderer.setSize(pw, ph, false); post.size(pw, ph, t.ms, t.bloom); cam.aspect = W / H; U.uRooms.value = tier > 0 ? 1 : 0;
  if (shMap !== t.sh) { shMap = t.sh; Sky.sunL.shadow.mapSize.set(t.sh, t.sh); if (Sky.sunL.shadow.map) { Sky.sunL.shadow.map.dispose(); Sky.sunL.shadow.map = null; } }
}
addEventListener('resize', resize); let ftA = 0, ftN = 0, ftS = 60;
function watch(ms) { if (quality !== 'auto' || QP.has('q') || document.hidden || ms > 250) return; if (ftS > 0) { ftS--; return; } ftA += ms; if (++ftN < 80) return; const a = ftA / ftN; ftA = ftN = 0; if (a > 22.5 && tier > 0) { tier--; ftS = 50; store.set('tier', tier); resize(); } }

let hero, time = 0, slow = 0, shake = 0, kick = 0, state = 'title', paused = false, webNow = null, webNow2 = null, slingW = [], course = 0, freeMood = 'sunset', ended = 0;
const best = store.get('best', {}); store.get('gold', []).forEach(i => MD.got.add(i)); let assist = store.get('assist2', 0);
const setAssist = () => P.assist = [0, 0.3, 2][assist]; setAssist();

/* ---------- カメラ ---------- */
const C = { yaw: 0, pitch: 0.15, pos: new V3(), look: new V3(), dist: 9, roll: 0, fov: 70, snap: true }, v1 = new V3(), v2 = new V3(), v3 = new V3(), vF = new V3(), vR = new V3(), UP = new V3(0, 1, 0);
function camera(dt) {
  const base = portrait ? 74 : 60; if (state === 'title') {
    const s = City.STARTS[0], sway = Math.sin(time * 0.22) * 0.1; v1.copy(P.pos); const a = P.h + (portrait ? 0.42 : 0.5) + sway, d = portrait ? 8.6 : 7.4; cam.position.set(v1.x - Math.sin(a) * d, v1.y + 2.2 + Math.sin(time * 0.3) * 0.2, v1.z - Math.cos(a) * d); PL.fwd(vF); PL.right(vR); v2.copy(v1).addScaledVector(vF, 6).addScaledVector(vR, portrait ? -0.1 : -0.6); v2.y += portrait ? -0.7 : 0.9; cam.up.copy(UP); cam.fov = base - 10; cam.lookAt(v2); cam.updateProjectionMatrix(); C.snap = true; return;
  }
  const sl = P.state === 'sling', sp = P.vel.length(), wall = P.state === 'wall'; let yaw = P.h + (sl ? P.aim : 0), dist = (portrait ? 7.3 : 7.8) + clamp(sp - 20, 0, 40) * 0.05, pit = sl ? 0.1 : wall ? -0.2 : clamp(0.2 - P.vel.y * 0.013, -0.28, 0.62); if (P.state === 'perch') { yaw += Math.sin(time * 0.12) * 0.7; pit = 0.22; dist = 7; } if (wall) dist = 9.5; if (sl) dist = 8.6 + P.pull * 2.6;
  if (C.snap) { C.yaw = yaw; C.pitch = pit; C.dist = dist; C.roll = 0; } C.yaw += angDiff(yaw, C.yaw) * damp(P.state === 'perch' ? 1.5 : wall ? 3 : 4, dt); C.pitch += (pit - C.pitch) * damp(3.2, dt); C.dist += (dist - C.dist) * damp(4, dt);
  const cp = Math.cos(C.pitch), tx = P.pos.x, ty = P.pos.y + 1.5, tz = P.pos.z; v1.set(-Math.sin(C.yaw) * cp, Math.sin(C.pitch), -Math.cos(C.yaw) * cp); v2.set(tx, ty, tz); const free = City.ray3(v2, v1, C.dist + 0.8) - 0.8; C.hit = Math.min(C.hit ?? 99, 99); C.hit += (Math.max(1.6, Math.min(free, C.dist)) - C.hit) * (free < C.hit ? 1 : damp(5, dt)); const dd = Math.min(C.dist, C.hit);
  cam.position.copy(v2).addScaledVector(v1, dd); cam.position.y = Math.max(1.1, cam.position.y); if (shake > 0) { shake = Math.max(0, shake - dt * 1.8); const q = shake * shake * 0.5; cam.position.x += rand(-q, q); cam.position.y += rand(-q, q); cam.position.z += rand(-q, q); }
  v3.set(Math.sin(C.yaw) * cp, -Math.sin(C.pitch), Math.cos(C.yaw) * cp); v2.addScaledVector(v3, 9); v2.y += portrait ? 0.9 : 0.6; const rl = clamp(-P.turn * 0.05, -0.08, 0.08); C.roll += (rl - C.roll) * damp(4, dt); cam.up.copy(UP).applyAxisAngle(v3, -C.roll);
  kick *= Math.exp(-dt * 2.4); const fv = base + smooth(18, 60, sp) * 11 + kick; C.fov = C.snap ? fv : C.fov + (fv - C.fov) * damp(6, dt); cam.fov = C.fov; cam.lookAt(v2); cam.updateProjectionMatrix(); C.snap = false;
}

/* ---------- しゅじんこう ---------- */
const hUp = new V3(0, 1, 0), hF = new V3(); let hand = 'R', footT = 0;
function heroPose(dt) {
  PL.fwd(vF); PL.right(vR); let st = P.state, k = 0, up = v1.set(0, 1, 0), f = hF.copy(vF);
  if (state === 'title') { st = 'perch'; }
  else if (st === 'sling') { st = 'sling'; k = P.pull; f.applyAxisAngle(UP, P.aim); }
  else if (st === 'swing') { k = clamp(P.ang / 52, -1, 1); up.copy(P.Av).sub(P.pos).normalize().lerp(v2.copy(P.A).sub(P.pos).normalize(), 0.6).normalize(); up.lerp(UP, 0.12).normalize(); }
  else if (st === 'air') { const vy = P.vel.y, sp = Math.hypot(P.vel.x, P.vel.z); if (hero.spin) st = 'ball'; else if (P.zip > 0.25) { st = 'zip'; up.copy(P.vel).normalize(); f.copy(UP).negate(); } else if (vy < -17) { st = 'dive'; up.copy(P.vel).normalize().lerp(vF, 0.15).normalize(); f.copy(UP).negate(); } else if (vy < 2) { st = 'fall'; const a = clamp(0.35 - vy * 0.04, 0.3, 1.15); up.set(0, Math.cos(a), 0).addScaledVector(vF, Math.sin(a)); } else { st = 'rise'; up.addScaledVector(vF, 0.18).normalize(); } }
  else if (st === 'wall') { st = 'run'; up.copy(P.wallN); f.copy(P.vel).normalize(); }
  else if (st === 'run' && P.speed < 3 && P.stopOk) st = 'perch';
  if (st === 'run' && !paused) { footT -= dt; if (footT < 0) { footT = P.state === 'wall' ? 0.11 : 0.17; AU.play('foot'); if (P.pos.y < 40 || P.state === 'wall') FX.burst(v2.copy(P.pos).addScaledVector(up, -0.9), 2, [0.5, 0.46, 0.4], 2, { life: 0.4, g: -1, size: 0.8 }); } }
  v3.copy(P.pos); if (st === 'sling') { v3.addScaledVector(f, -P.pull * 5.2); v3.y -= P.pull * 0.9 - 0.1; } if (P.state === 'run' || P.state === 'perch' || state === 'title') v3.y += 0.12; if (P.state === 'wall') v3.addScaledVector(P.wallN, 0.15);
  hero.update(dt, { pos: v3, vel: P.vel, wind: state === 'title' || P.state === 'perch' || P.state === 'sling' ? v2.set(-5 - Math.sin(time) * 1.5, 0.6, 1.5) : P.vel, up, fwd: f, state: st, k, side: hand, speed: P.speed || 0, snap: C.snap });
}
const handF = k => o => hero.hand(k, o);
/* ---------- ゴールの あとの ゆうし ---------- */
let cine = null; const sv = new V3(), sc = new V3();
function startShow() {
  const p = P.pos; let roof = 0; for (const c of City.cols) if (p.x > c.x0 - 14 && p.x < c.x1 + 14 && p.z > c.z0 - 14 && p.z < c.z1 + 14) roof = Math.max(roof, c.y1);
  cine = { t: 0, from: p.clone(), to: new V3(p.x, clamp(Math.max(p.y, roof + 7), 24, 215), p.z), h: P.h, cam: cam.position.clone(), fov: cam.fov, fx: 0, done: false, web: null };
  FX.clearWebs(); webNow = null; P.state = 'air'; P.vel.set(0, 0, 0); P.speed = 0; P.turn = 0; P.zip = 0; slow = 0; shake = kick = 0; hero.spin = Math.PI * 2; hero.tw = 0; hero.squash = 0.8;
  const top = cine.to.clone(); top.y += 45; cine.web = FX.web(handF('R'), top, { th: 0.4 });
  $('pops').innerHTML = '';
  $('hud').classList.add('show'); $('arrow').classList.remove('on'); $('lock').classList.remove('on'); hint('');
}
function stepShow(dt) {
  const s = cine; s.t += dt; const k = smooth(0, 1.3, s.t); P.pos.lerpVectors(s.from, s.to, k); P.pos.x += Math.sin(s.t * 1.1) * 0.35 * k; P.pos.y += Math.sin(s.t * 1.7) * 0.18 * k;
  if (s.t > 1 && (s.fx -= dt) <= 0) { s.fx = 0.55; sv.copy(P.pos); sv.x += rand(-4, 4); sv.y += rand(0.5, 3.5); sv.z += rand(-4, 4); FX.burst(sv, 16, [OR, YE, WH, TL], 7, { up: 2, g: 6, life: 1.3, size: 0.55 }); }
  if (s.t > 1.4 && !s.done) hint('タップで けっかへ', 'show');
  if (s.t > 7 && !s.done) endShow();
}
function endShow() { if (!cine || cine.done) return; cine.done = true; ended = 99; hint(''); result(); }
function showView(dt) {
  const s = cine, k = smooth(0, 1.7, s.t);
  // うしろから ぐるっと まえへ まわる
  const a = s.h + lerp(Math.PI, 0.28, k) + Math.sin(Math.max(0, s.t - 1.7) * 0.35) * 0.35, d = lerp(7.5, portrait ? 6.2 : 5.6, k);
  sc.set(P.pos.x + Math.sin(a) * d, P.pos.y + lerp(2.4, 0.5, k), P.pos.z + Math.cos(a) * d); cam.position.lerpVectors(s.cam, sc, smooth(0, 0.6, s.t));
  sv.copy(cam.position).sub(P.pos).setY(0).normalize(); v2.set(-3, 0.5, 1);
  hero.update(dt, { pos: P.pos, vel: P.vel, wind: v2, up: UP, fwd: s.t > 0.5 ? sv : PL.fwd(vF), state: 'hero', k: 0, side: 'R', speed: 0 });
  s.off = (s.off || 0) + ((s.done ? 1 : 0) - (s.off || 0)) * damp(4, dt); v3.set(sv.z, 0, -sv.x);   // けっかの がめんに かくれない ように ずらす
  sv.copy(P.pos); if (!portrait) sv.addScaledVector(v3, s.off * d * 0.42); sv.y += portrait ? lerp(0.55, -1.6, s.off) : 0.45; cam.up.copy(UP); cam.fov = lerp(s.fov, portrait ? 58 : 46, k); cam.lookAt(sv); cam.updateProjectionMatrix(); C.snap = true;
}
function clearShow() { cine = null; $('hud').classList.remove('show'); }

/* ---------- できごと ---------- */
const proj = (p, o = {}) => { v3.copy(p).project(cam); o.x = (v3.x * 0.5 + 0.5) * W; o.y = (0.5 - v3.y * 0.5) * H; o.back = v3.z > 1; return o; };
function pop(t, cls = '', p = P.pos, dx = 0, dy = -90) { const o = proj(p), e = document.createElement('div'); e.className = 'pop ' + cls; e.textContent = t; const m = cls.includes('big') ? Math.min(W * 0.4, 180) : 60; e.style.cssText = `left:${clamp(o.back ? W / 2 : o.x + dx, m, W - m)}px;top:${clamp(o.back ? H / 2 : o.y + dy, 168, H - 150)}px;--r:${rand(-9, 9)}deg`; if (cls.includes('big')) $('pops').querySelectorAll('.big,.y').forEach(x => x.remove()); $('pops').appendChild(e); const hw = e.offsetWidth / 2 + 8; e.style.left = clamp(o.back ? W / 2 : o.x + dx, Math.min(hw, W / 2), Math.max(W - hw, W / 2)) + 'px'; setTimeout(() => e.remove(), 1050); while ($('pops').children.length > 5) $('pops').firstChild.remove(); }
const OR = [2.4, 1.0, 0.25], WH = [1.6, 1.6, 1.7], YE = [2.4, 1.7, 0.4], TL = [0.3, 1.9, 1.7];
let hintS = '', tut = store.get('tut', 0), slid = store.get('slid', 0);
const hint = (h, k = h) => { if (hintS === k) return; hintS = k; $('hint').classList.toggle('on', !!h); if (h) $('hint').innerHTML = h; };
P.ev = (n, a) => {
  const play = state === 'play'; switch (n) {
    case 'web': FX.freeWeb(webNow); hand = a.side > 0 ? 'R' : 'L'; webNow = FX.web(handF(hand), a.p); hero.bobV = 34; hero.spin = hero.tw = 0; if (a.cloud) FX.puff(a.p); else setTimeout(() => { FX.splat(a.p, a.nx, 0, a.nz); FX.burst(a.p, 8, WH, 7, { life: 0.4, g: 6, size: 0.6 }); }, 80); AU.play('web'); if (play && P.webT % 3 === 1) pop('シュッ', 's', P.pos, a.side * 70, -120); break;
    case 'drop': FX.freeWeb(webNow); webNow = null; break;
    case 'release': FX.freeWeb(webNow); webNow = null; if (a) { AU.play('best', P.combo - 1); if (Math.random() < 0.5) hero.spin = Math.PI * 2; else { hero.spin = -Math.PI * 2; hero.tw = Math.PI * 2; } hero.squash = 1; kick = 4; pop(P.combo > 1 ? `ビョーン！×${P.combo}` : 'ビョーン！', 's', P.pos, 0, -H);   /* まえが みえる ように うえに ちいさく */ FX.burst(P.pos, 12, [OR, YE, WH], 11, { v: v1.copy(P.vel).multiplyScalar(0.6), life: 0.8, size: 0.8 }); if (tut < 3) { tut = 3; store.set('tut', 3); } } else { AU.play('rel'); hero.squash = 0.5; } break;
    case 'launch': slingW.forEach(FX.freeWeb); slingW = []; AU.play('launch'); hero.squash = 1.3; hero.spin = Math.PI * 4; kick = 22; shake = 0.7; pop('ビョーーン！', 'big'); FX.burst(P.pos, 40, [OR, YE, WH], 18, { life: 0.9 }); MD.begin(); hint(''); cardT = 0.01; ended = 0; break;
    case 'jump': case 'leap': AU.play('jump'); hero.squash = 0.8; FX.burst(P.pos, 8, WH, 5, { life: 0.4 }); break;
    case 'kick': AU.play('kick'); hero.squash = 0.7; hero.spin = -Math.PI * 2; FX.burst(P.pos, 12, WH, 8, { life: 0.5 }); break;
    case 'top': hero.spin = Math.PI * 2; AU.play('jump'); break; case 'vault': AU.play('foot'); break;
    case 'wall': AU.play('wall'); shake = Math.max(shake, 0.4); break; case 'graze': AU.play('graze'); FX.burst(P.pos, 8, YE, 7, { v: v1.copy(P.vel).multiplyScalar(0.5), life: 0.35, size: 0.45 }); break;
    case 'land': AU.play('land', a); hero.squash = -clamp(a / 30, 0.2, 1); shake = Math.max(shake, clamp(a / 60, 0, 0.6)); hero.spin = 0; if (a > 16) FX.burst(P.pos, 18, [0.6, 0.55, 0.48], 9, { life: 0.6, g: 2, size: 1.2 }); break;
    case 'splash': AU.play('splash'); FX.burst(P.pos, 46, [[0.7, 1.1, 1.3], WH], 17, { up: 9, g: 26, life: 1.1, size: 0.9 }); if (play) pop('バシャーン！', 't'); hero.spin = Math.PI * 2; break;
    case 'tramp': AU.play('tramp'); hero.squash = 1.5; hero.spin = Math.PI * 4; kick = 14; if (play) pop('ボヨーン！', 'big'); FX.burst(P.pos, 24, [TL, WH], 14, { up: 8, life: 0.8 }); break;
    case 'zip': { FX.freeWeb(webNow); webNow = null; PL.fwd(vF); PL.right(vR); for (const s of [-1, 1]) { const w = FX.web(handF(s > 0 ? 'R' : 'L'), v1.copy(P.pos).addScaledVector(vF, 60).addScaledVector(vR, s * 11).add(v2.set(0, 16, 0)), { T: 0.07 }); setTimeout(() => FX.freeWeb(w), 420); } AU.play('zip'); kick = 26; shake = 0.5; hero.squash = 1.4; hero.spin = hero.tw = 0; if (play) pop('ビューーン！', 'big'); FX.burst(P.pos, 34, [OR, YE, WH], 16, { life: 0.7 }); break; }
  }
};
MD.onEv((n, a) => {
  switch (n) {
    case 'coin': AU.play('coin', a.n); FX.burst(a.p, 7, YE, 6, { life: 0.45, size: 0.6 }); break;
    case 'ring': AU.play('ring', a.n - 1); kick = Math.max(kick, 8); FX.ringBurst(a.p, a.d, a.r, [YE, WH, OR]); break; case 'miss': AU.play('miss'); break;
    case 'gold': store.set('gold', [...MD.got]); AU.play('gold'); FX.burst(a.p, 50, [YE, WH, OR], 16, { life: 1.1 }); card(`のこり ${City.golds.length - a.n}`, a.n >= City.golds.length ? 'ぜんぶ みつけた！' : '金の クモ ゲット！'); break;
    case 'spawn': AU.play('drone'); if (a.big) card('さいごの 1き', 'でっかい ドローン！'); break;
    case 'hit': case 'caught': { const w = FX.web(handF(hand), o => o.copy(D.p), { th: 1.6, T: 0.06 }); setTimeout(() => FX.freeWeb(w), n === 'caught' ? 900 : 300); AU.play('hit'); shake = 0.6; slow = n === 'caught' ? 0.42 : 0.18; FX.burst(a.d, 30, [WH, YE], 15, { life: 0.7 }); FX.freeWeb(webNow); webNow = null; if (P.state === 'swing') { P.state = 'air'; P.air = 0; } if (n === 'caught') { AU.play('caught'); pop('つかまえた！', 'big'); } else pop(`あと ${a.left}かい！`, 'y', D.p, 0, -70); break; }
    case 'pop': AU.play('gold'); FX.burst(a.p, 60, [YE, OR, TL, WH], 18, { life: 1.2 }); break;
    case 'finish': ended = 0.001; slow = 0.8; AU.play('fanfare'); card('', T.mode === 'race' ? 'ゴール！' : 'ぜんぶ つかまえた！'); break;
  }
});
let cardT = 0; function card(s, b) { $('cardS').textContent = s; $('cardB').textContent = b; $('card').classList.add('on'); cardT = 1.9; }

/* ---------- すすめる ---------- */
const fade = f => { $('fade').classList.add('on'); setTimeout(() => { f(); $('fade').classList.remove('on'); }, 290); };
function mood(n) { Sky.mood(n, scene); }
function toTitle() { clearShow(); state = 'title'; paused = false; MD.start('title'); PL.toSling(0); P.pos.y = City.STARTS[0].y + 0.95; P.pos.z -= 5.1; FX.clearWebs(); webNow = null; slingW = []; mood('sunset'); $('title').hidden = false; $('hud').hidden = true; hint(''); C.snap = true; hero.resetScarf(); drawTitle(); AU.bgm('title'); $('pops').innerHTML = ''; hero.spin = 0; }
function startMode(m, o = {}) {
  clearShow(); state = 'play'; paused = false; lastMode = [m, o]; course = o.course || 0; const c = MD.COURSES[course]; MD.start(m, o); PL.toSling(m === 'race' ? c.start : 0); mood(m === 'race' ? c.mood : m === 'free' ? o.mood : 'sunset'); setAssist(); FX.clearWebs(); webNow = null; $('title').hidden = true; $('hud').hidden = false; C.snap = true; C.hit = 99; hero.resetScarf(); hero.spin = hero.tw = 0; ended = 0; kick = shake = slow = 0; $('pops').innerHTML = '';
  slingW = [0, 1].map(i => FX.web(handF(i ? 'R' : 'L'), P.start.posts[i], { th: 2.4, T: 0.01 })); hintS = '-'; hint('<b>したに ひっぱって はなす</b>', 'sling'); $('infoI').setAttribute('href', { free: '#i-gold', race: '#i-ring', chase: '#i-drone' }[m]); $('time').hidden = m === 'free'; AU.bgm(m); card(m === 'race' ? `コース ${course + 1}` : '', m === 'race' ? c.name : m === 'chase' ? 'ドローンを つかまえろ！' : 'じゆうに とぼう！');
}
let lastMode = ['free', { mood: 'sunset' }];
const fmt = t => t >= 60 ? `${Math.floor(t / 60)}ふん ${String(Math.floor(t % 60)).padStart(2, '0')}びょう` : `${t.toFixed(1)}びょう`;
function result() {
  const race = T.mode === 'race', n = T.list.length, t = T.t, key = race ? 'r' + course : 'chase'; let st;
  if (race) { const q = T.hit / n; st = q >= 0.75 && t <= T.par ? 3 : q >= 0.6 ? 2 : 1; } else st = t <= 135 ? 3 : t <= 230 ? 2 : 1;
  const b = best[key] || { s: 0, t: 1e9 }, nw = st > b.s || (st === b.s && t < b.t); if (nw) { best[key] = { s: st, t: +t.toFixed(1) }; store.set('best', best); }
  $('rT').textContent = race ? MD.COURSES[course].name : 'ドローンを つかまえた！'; $('rBig').textContent = fmt(t); $('rNew').hidden = !nw; $('rList').innerHTML = (race ? `<div><dt>くぐった わっか</dt><dd>${T.hit} / ${n}</dd></div><div><dt>ほし 3つの めやす</dt><dd>${T.par}びょう</dd></div>` : `<div><dt>つかまえた かず</dt><dd>${T.caught}</dd></div><div><dt>ほし 3つの めやす</dt><dd>2ふん 15びょう</dd></div>`) + `<div><dt>あつめた いとだま</dt><dd>${T.coins}</dd></div>`;
  const s = [...$('rStars').children]; s.forEach(e => e.classList.remove('on')); for (let i = 0; i < st; i++) setTimeout(() => { s[i].classList.add('on'); AU.play('star', i); }, 350 + i * 330);
  const nx = race && course < 2; $('btnNext').textContent = nx ? 'つぎの コース' : 'ほかの あそび'; $('btnNext').onclick = () => { $('ovRes').hidden = true; fade(() => nx ? startMode('race', { course: course + 1 }) : toTitle()); }; $('ovRes').hidden = false; $('ovRes').classList.add('low'); $('hud').hidden = true;
}
function drawTitle() {
  $('tFree').textContent = `金の クモ ${MD.got.size} / ${City.golds.length}`; const r = [0, 1, 2].reduce((a, i) => a + (best['r' + i]?.s || 0), 0); $('tRace').textContent = `ほし ${r} / 9`; $('tChase').textContent = best.chase ? `さいこう ${fmt(best.chase.t)}` : '5き つかまえよう';
  const star = n => '<span class="sts">' + [0, 1, 2].map(i => `<svg class="${i < n ? 'on' : ''}"><use href="#i-star"/></svg>`).join('') + '</span>'; $('courses').innerHTML = MD.COURSES.map((c, i) => `<button class="m-${c.mood}" data-c="${i}"><span>${c.name}<small>${best['r' + i] ? 'さいこう ' + fmt(best['r' + i].t) : ['やさしい', 'ふつう', 'むずかしい'][i]}</small></span>${star(best['r' + i]?.s || 0)}</button>`).join('');
}
function drawSet() { document.querySelectorAll('.seg').forEach(g => { const v = { assist, snd: AU.isOn() ? 1 : 0, q: quality }[g.dataset.set]; g.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.v === String(v))); }); $('assistT').textContent = ['いとと ゆびで じぶんで まがる。', 'まっすぐの ときだけ もくひょうへ すこし よる。', 'もくひょうへ かってに まがる。おすだけで あそべる。'][assist]; }

/* ---------- そうさ ---------- */
let pid = null, sx = 0, sy = 0; const pad = $('pad'), stick = $('stick'), keys = {};
const canPlay = () => state === 'play' && !paused && !ended;
pad.addEventListener('pointerdown', e => { AU.init(); if (cine && cine.t > 1.4) { endShow(); return; } if (!canPlay() || pid !== null) return; pid = e.pointerId; sx = e.clientX; sy = e.clientY; try { pad.setPointerCapture(pid); } catch (x) {} stick.classList.add('on'); if (P.state !== 'sling') PL.press(0); });
const knob = (x, y) => stick.firstChild.style.transform = `translate(${x}px, ${y}px)`;
pad.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; const dx = e.clientX - sx, dy = e.clientY - sy;
  if (P.state === 'sling') { const o = P.pull, room = clamp(H - sy - 12, 50, Math.min(230, H * 0.26)); P.pull = clamp(dy / room, 0, 1); P.aim = clamp(dx / 260, -0.5, 0.5); knob(clamp(dx, -40, 40), P.pull * 40); if (Math.floor(o * 9) !== Math.floor(P.pull * 9)) AU.play('pull', P.pull); return; }
  // よこに ずらした ほうへ まがる（いとも そちらの てに かわる）
  const ax = Math.abs(dx); let side = P.sideWant; if (ax > 30 && ax > Math.abs(dy) * 0.6) side = Math.sign(dx); else if (ax < 14) side = 0; else if (side) side = Math.sign(dx);
  if (side !== P.sideWant) { PL.aim(side); if (side && !slid) store.set('slid', slid = 1); }
  P.steer = side * clamp((ax - 14) / 70, 0, 1); knob(clamp(dx, -46, 46), 0); });
const endP = e => { if (e && e.pointerId !== pid) return; pid = null; stick.classList.remove('on'); knob(0, 0); P.steer = 0; if (!canPlay()) { P.hold = false; return; } if (P.state === 'sling') { PL.launch(Math.max(P.pull, 0.45), P.aim); return; } PL.up(); };
pad.addEventListener('pointerup', endP); pad.addEventListener('pointercancel', endP); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest('.ov')) e.preventDefault(); }, { passive: false }); let lt = 0; document.addEventListener('touchend', e => { const n = Date.now(); if (n - lt < 320 && !e.target.closest('button')) e.preventDefault(); lt = n; }, { passive: false });
addEventListener('keydown', e => { if (e.repeat) { if (e.code === 'Space' && canPlay()) e.preventDefault(); return; } if (cine && cine.t > 1.4 && e.code === 'Space') { e.preventDefault(); endShow(); return; } if (e.code === 'KeyP' || e.code === 'Escape') { if (state === 'play' && !ended) pause(!paused); return; } if (!canPlay()) return; keys[e.code] = 1; AU.init(); if (e.code === 'Space') { e.preventDefault(); if (P.state !== 'sling') PL.press(0); } if (e.code === 'KeyX') PL.zip(); });
addEventListener('keyup', e => { const w = keys[e.code]; keys[e.code] = 0; if (!canPlay()) return; if (e.code === 'Space' && w) P.state === 'sling' ? PL.launch(Math.max(0.5, P.pull)) : PL.up(); });
function keySteer(dt) { if (pid !== null) return; const l = keys.ArrowLeft || keys.KeyA, r = keys.ArrowRight || keys.KeyD; const k = (r ? 1 : 0) - (l ? 1 : 0); P.steer += (k - P.steer) * damp(9, dt); if (P.state === 'sling' && keys.Space) P.pull = Math.min(1, P.pull + dt * 1.1); }
const tap = (id, f) => $(id).addEventListener('click', () => { AU.init(); AU.play('tick'); f(); });
function pause(v) { if (state !== 'play' || ended) return; paused = v; $('ovPause').hidden = !v; $('ovMap').hidden = true; stick.classList.toggle('show', !v); if (v) { pid = null; P.hold = false; P.steer = 0; stick.classList.remove('on'); stick.firstChild.style.transform = ''; } }
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { AU.init(); AU.play('tick'); const g = b.dataset.go; if (g === 'chase') fade(() => startMode('chase')); else $(g === 'race' ? 'ovRace' : 'ovFree').hidden = false; }));
$('courses').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; AU.play('tick'); $('ovRace').hidden = true; fade(() => startMode('race', { course: +b.dataset.c })); });
$('moods').addEventListener('click', e => { const b = e.target.closest('[data-mood]'); if (!b) return; AU.play('tick'); $('ovFree').hidden = true; fade(() => startMode('free', { mood: b.dataset.mood })); });
document.querySelectorAll('.x').forEach(b => b.addEventListener('click', () => { AU.play('tick'); b.closest('.ov').hidden = true; }));
tap('btnPause', () => pause(true)); tap('btnMapX', () => pause(false));
tap('btnMap', () => { if (state !== 'play' || paused || ended) return; pause(true); $('ovPause').hidden = true; $('ovMap').hidden = false; $('mapT').innerHTML = { free: '<span><i class="g"></i>つぎに いく ところ</span> <span><i class="y"></i>のこりの 金の クモ</span>', race: '<span><i class="g"></i>つぎの わっか</span> <span><i class="o"></i>これから とおる みち</span>', chase: '<i class="g"></i>ドローンの いる ところ' }[T.mode]; MP.draw($('mapBig'), goal(), 0, 0.3, true); }); tap('btnResume', () => pause(false)); tap('btnRetry', () => { $('ovPause').hidden = true; fade(() => startMode(...lastMode)); }); tap('btnQuit', () => { $('ovPause').hidden = true; fade(toTitle); }); tap('btnRe', () => { $('ovRes').hidden = true; fade(() => startMode(...lastMode)); }); tap('btnBack', () => { $('ovRes').hidden = true; fade(toTitle); });
for (const i of ['btnHow', 'btnHow2']) tap(i, () => $('ovHow').hidden = false); tap('btnHowX', () => $('ovHow').hidden = true); for (const i of ['btnSet', 'btnSet2']) tap(i, () => { drawSet(); $('ovSet').hidden = false; }); tap('btnSetX', () => $('ovSet').hidden = true);
document.querySelectorAll('.seg').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const s = g.dataset.set, v = b.dataset.v; AU.init(); if (s === 'assist') { assist = +v; store.set('assist2', assist); setAssist(); } if (s === 'snd' && (v === '1') !== AU.isOn()) AU.toggle(); if (s === 'q') { quality = v; store.set('q', v); tier = v === 'light' ? 0 : 2; ftS = 60; resize(); } AU.play('tick'); drawSet(); }));
$('btnZip').addEventListener('pointerdown', e => { e.stopPropagation(); AU.init(); if (canPlay()) PL.zip(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play' && P.state !== 'sling') pause(true); });

/* ---------- がめんの ひょうじ ---------- */
let hudT = 0, wasFull = true; const o1 = {};
let arA = 0; const goal = () => T.mode === 'race' ? (T.list[T.idx] ? T.list[T.idx].p : null) : !T.on ? null : T.mode === 'free' ? T.near : P.target;
function hud(dt) {
  stick.classList.toggle('show', state === 'play' && !cine && !paused);
  if (cardT > 0 && (cardT -= dt) <= 0) $('card').classList.remove('on'); if (state !== 'play' || cine) return; hudT -= dt; if (hudT <= 0) {
    hudT = 0.08; $('spN').textContent = Math.round((P.state === 'sling' ? 0 : P.speed || 0) * 3.6); const g = Math.floor(P.gauge * 100); $('zipG').style.strokeDasharray = `${g} 100`; const full = P.gauge >= 0.999; $('btnZip').classList.toggle('full', full); wasFull = full;
    if (T.mode === 'free') { $('infoN').textContent = MD.got.size; $('infoS').textContent = '/ ' + City.golds.length; } if (T.mode === 'race') { $('infoN').textContent = T.hit; $('infoS').textContent = '/ ' + T.list.length; } if (T.mode === 'chase') { $('infoN').textContent = T.caught; $('infoS').textContent = '/ ' + T.goal; } $('time').textContent = T.t.toFixed(1);
  }
  // やじるし
  const g = goal(), ar = $('arrow'), rch = MD.inReach(); if (g) {   // ばしょは うごかさず、むきだけ まわす
    // わっかの すぐ まえでは その つぎを さす。まうえを とおる ときは むきを かえない
    const flat = q => Math.hypot(q.x - P.pos.x, q.z - P.pos.z), nx = T.mode === 'race' && T.list[T.idx + 1], q = nx && flat(g) < 45 ? nx.p : g, b = flat(q) < 14 ? arA : angDiff(P.h, Math.atan2(q.x - P.pos.x, q.z - P.pos.z)), d = g.distanceTo(P.pos); arA += angDiff(b, arA) * damp(8, dt); ar.firstChild.style.transform = `rotate(${(arA * 57.3).toFixed(1)}deg)`; const m = Math.round(d / 5) * 5 + 'm'; if ($('arrowT').textContent !== m) $('arrowT').textContent = m; } ar.classList.toggle('on', !!g && T.on);
  MP.draw($('map'), g, dt, time);
  const lk = $('lock'); if (rch) { proj(D.p, o1); lk.style.transform = `translate(${o1.x}px,${o1.y}px)`; } lk.classList.toggle('on', rch);
  // はじめての ひとへの ヒント
  if (T.on && tut < 3) { if (P.webT < 1 || (P.state !== 'swing' && !P.hold)) hint('<b>まる</b>を おして<br>いとを シュッ！', 'a'); else if (P.state === 'swing' && P.ang > 14 && P.ang < 54 && P.vel.y > 0) hint('いま <b>はなす！</b>', 'c'); else if (!slid && tut > 0) hint('おしたまま <b>よこに ずらす</b>と<br>まがる', 's'); else hint('のぼる ときに はなそう', 'b'); } else if (T.on && P.state === 'perch') hint('おすと ジャンプ！', 'p'); else if (P.state !== 'sling') hint('');
}

/* ---------- くりかえし ---------- */
const fx = { th: 1, ray: 0, bloom: 0.4, blur: 0, flash: 0, flashCol: new THREE.Color(1, 1, 1), tint: new THREE.Color(1, 1, 1), sat: 1.1, sun: new THREE.Vector2() }; let logoT = 0;
function step(dt) {
  if (paused) return; if (slow > 0) { slow -= dt; dt *= 0.32; } time += dt; U.uTime.value = time; const g = dt * CFG.pace; keySteer(dt);
  if (state === 'play') { if (!cine) PL.sim(g); MD.update(g); if (T.on) T.t += dt - g; if (P.state !== 'swing' && webNow && webNow.st !== 'free') { FX.freeWeb(webNow); webNow = null; } if (ended && (ended += dt) > 1.5 && !cine && ended < 90) startShow(); if (cine) stepShow(dt); if (ended) P.hold = ended < 1.2; }
  else MD.update(dt);
  if (cine) showView(dt); else { heroPose(state === 'play' ? g : dt); camera(dt); } City.update(time, dt); PL.fwd(vF); Sky.follow(P.pos, vF, portrait ? 85 : 105, shMap); const sp = state === 'play' && P.state !== 'sling' ? P.speed || 0 : 0; FX.update(dt, cam, P.vel, smooth(24, 58, sp) * 0.55, renderer.domElement.height); hud(dt);
  AU.mix(sp, paused ? 0.4 : 1, state === 'play' && (P.state === 'perch' || P.state === 'sling'));
}
function draw() {
  const m = Sky.cur; v1.copy(cam.position).addScaledVector(m.sun, 1000).project(cam); const vis = v1.z < 1 ? smooth(1.7, 0.6, Math.max(Math.abs(v1.x), Math.abs(v1.y))) : 0; fx.sun.set(v1.x * 0.5 + 0.5, v1.y * 0.5 + 0.5); fx.ray = m.ray * vis; fx.th = m.th; fx.bloom = m.bloom; fx.tint.copy(m.exp); fx.sat = m.sat; const sp = state === 'play' ? P.speed || 0 : 0; fx.blur = smooth(44, 72, sp) * 0.085; post.mOut.uniforms.vig.value = 0.35; post.render(scene, cam, fx);
}
function logo(t) { const y = Math.sin(t * 0.011) * Math.exp(-(t % 3200) / 420) * 26, d = `M8 30Q100 ${30 + y * 2} 192 30`; $('lineO').setAttribute('d', d); $('lineW').setAttribute('d', d); }
let last = 0; function loop(t) { requestAnimationFrame(loop); const ms = t - last; last = t; if (state === 'title') logo(t); if (window.__stop) return; step(Math.min(ms / 1000, 1 / 24) || 0.016); draw(); watch(ms); }

City.build(); Sky.build(); FX.build(); MD.build(); scene.add(City.city, Sky.sky, FX.group, MD.group); hero = new Hero(scene); mood('sunset'); resize(); toTitle();
window.__G = { THREE, AU, P, PL, T, D, MD, City, Sky, C, cam, scene, renderer, hero, FX, fx, post, CFG, best, startMode, toTitle, step, draw, resize, get state() { return state; }, get ended() { return ended; }, get tier() { return tier; }, set assist(v) { assist = v; setAssist(); } };
requestAnimationFrame(t => { last = t; step(0.016); draw(); const l = $('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 520); requestAnimationFrame(loop); });
