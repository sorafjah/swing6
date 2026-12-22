// しゅじんこう「クモすけ」：くもの フードの いとまき にんじゃ
import { THREE, V3, U, G, bake, col, put, modelMat, damp, clamp, lerp } from 'core';
const NAVY = 0x23407e, NAVY2 = 0x172a58, CREAM = 0xfff6e6, OR = 0xff6a22, OR2 = 0xffa057, SKIN = 0xf5c49c, DARK = 0x1a1a2c, TEAL = 0x23b3a7;
const grp = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (p) p.add(g); return g; };
const mat = modelMat({ rim: 1.1 });
const fin = g => { const kids = [...g.children].filter(o => o.isMesh); const t = new THREE.Group(); kids.forEach(k => t.add(k)); const m = new THREE.Mesh(bake(t), mat); m.castShadow = true; m.frustumCulled = false; g.add(m); return m; };
export const S = 1.32;   // おおきさ
export class Hero {
  constructor(scene) {
    this.root = grp(scene); this.root.scale.setScalar(S); this.body = grp(this.root); const J = this.J = {};
    const n = col(NAVY), n2 = col(NAVY2), cr = col(CREAM), o = col(OR), o2 = col(OR2), sk = col(SKIN), dk = col(DARK), te = col(TEAL, 0.35), wh = col(0xffffff, 0.25);
    // こし
    J.hip = grp(this.body, 0, -0.18, 0); put(J.hip, G.sph(0.19, 14, 10), n2).scale.set(1.08, 0.82, 0.95); put(J.hip, G.tor(0.185, 0.045, 6, 20), o, 0, 0.09, 0, Math.PI / 2).scale.set(1.05, 0.95, 1.2); fin(J.hip);
    // むね
    J.tor = grp(this.body, 0, -0.08, 0); const c = put(J.tor, G.cap(0.2, 0.2, 6, 14), n, 0, 0.2, 0); c.scale.set(1.08, 1, 0.88);
    put(J.tor, G.box(0.09, 0.42, 0.04), cr, 0.09, 0.2, 0.165, 0, 0.25, 0.42); put(J.tor, G.box(0.09, 0.42, 0.04), cr, -0.09, 0.2, 0.165, 0, -0.25, -0.42);
    put(J.tor, G.tor(0.15, 0.085, 8, 18), o, 0, 0.42, 0.01, Math.PI / 2); put(J.tor, G.sph(0.085, 10, 8), o, 0.1, 0.42, -0.14);
    for (const s of [-1, 1]) put(J.tor, G.sph(0.105, 10, 8), cr, s * 0.235, 0.33, 0); fin(J.tor);
    // せなかの いとまき
    J.bob = grp(J.tor, 0, 0.2, -0.3); for (const s of [-1, 1]) { put(J.bob, G.cyl(0.2, 0.2, 0.05, 20), cr, s * 0.155, 0, 0, 0, 0, Math.PI / 2); put(J.bob, G.cyl(0.075, 0.075, 0.07, 12), o, s * 0.16, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; put(J.bob, G.box(0.02, 0.045, 0.045), te, s * 0.185, Math.sin(a) * 0.135, Math.cos(a) * 0.135); } }
    for (let i = 0; i < 7; i++) put(J.bob, G.tor(0.138 + (i % 2) * 0.008, 0.028, 6, 20), i % 2 ? wh : col(0xf4efff, 0.2), -0.115 + i * 0.0385, 0, 0, 0, Math.PI / 2); fin(J.bob);
    // あたま（もくもく フード）
    J.head = grp(J.tor, 0, 0.44, 0); const H = 0.29; put(J.head, G.sph(H, 20, 16), cr, 0, 0.27, -0.03).scale.set(1.06, 1, 1.02);
    put(J.head, G.sph(H * 0.86, 18, 14), sk, 0, 0.25, 0.075).scale.set(0.98, 0.82, 0.9); put(J.head, G.sph(H * 0.875, 18, 12, 0, 6.3, 1.75, 1.1), n2, 0, 0.255, 0.082).scale.set(1, 0.86, 0.92);
    for (const s of [-1, 1]) { const e = put(J.head, G.sph(0.062, 12, 10), dk, s * 0.098, 0.262, 0.298); e.scale.set(0.8, 1.25, 0.5); put(J.head, G.sph(0.02, 8, 6), col(0xffffff, 0.8), s * 0.098 + 0.018, 0.293, 0.327); put(J.head, G.box(0.1, 0.022, 0.03), dk, s * 0.1, 0.362, 0.305, 0, 0, s * 0.22); }
    [[0.13, 0.42, -0.04, 0.2], [-0.14, 0.41, -0.03, 0.19], [0, 0.49, -0.05, 0.19], [0.17, 0.27, -0.13, 0.19], [-0.17, 0.27, -0.13, 0.19], [0, 0.31, -0.2, 0.21], [0.02, 0.13, -0.17, 0.17]].forEach(([x, y, z, r]) => put(J.head, G.sph(r, 18, 14), cr, x, y, z)); { const g = fin(J.head).geometry, q = g.attributes.position, m = g.attributes.normal, k = g.attributes.color, a = new V3(), b = new V3(); for (let i = 0; i < q.count; i++) if (k.getZ(i) > 0.7) { a.set(q.getX(i), q.getY(i) - 0.27, q.getZ(i) + 0.05).normalize(); b.fromBufferAttribute(m, i).lerp(a, 0.62).normalize(); m.setXYZ(i, b.x, b.y, b.z); } }
    // うで・あし（ひだりは +x）
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const a = J['sh' + k] = grp(J.tor, s * 0.25, 0.32, 0); put(a, G.cap(0.075, 0.17, 5, 10), n, 0, -0.13, 0); fin(a);
      const e = J['el' + k] = grp(a, 0, -0.27, 0); put(e, G.cap(0.066, 0.13, 5, 10), cr, 0, -0.09, 0); put(e, G.cyl(0.105, 0.105, 0.035, 14), o, 0, -0.06, 0); put(e, G.cyl(0.105, 0.105, 0.035, 14), o, 0, -0.16, 0); put(e, G.cyl(0.088, 0.088, 0.09, 14), wh, 0, -0.11, 0); put(e, G.sph(0.082, 12, 9), n2, 0, -0.245, 0); put(e, G.sph(0.035, 8, 6), n2, -s * 0.06, -0.225, 0.045); fin(e);
      J['hand' + k] = grp(e, 0, -0.29, 0);
      const h = J['hp' + k] = grp(J.hip, s * 0.105, -0.06, 0); put(h, G.cap(0.098, 0.17, 5, 10), n, 0, -0.14, 0); fin(h);
      const q = J['kn' + k] = grp(h, 0, -0.3, 0); put(q, G.cap(0.08, 0.17, 5, 10), n2, 0, -0.12, 0); put(q, G.cyl(0.092, 0.084, 0.13, 12), cr, 0, -0.17, 0); put(q, G.tor(0.09, 0.02, 5, 16), o, 0, -0.11, 0, Math.PI / 2); put(q, G.cap(0.085, 0.1, 5, 10), o, 0, -0.29, 0.055, Math.PI / 2); put(q, G.box(0.16, 0.035, 0.27), cr, 0, -0.36, 0.055); fin(q);
    }
    this.cur = {}; this.quat = new THREE.Quaternion(); this.spin = 0; this.tw = 0; this.bobV = 0; this.phase = 0; this.t = 0; this.squash = 0;
    this.makeScarf(scene);
  }
  makeScarf(scene) {   // マフラー（ひも の けいさん）
    const n = this.sn = 12; this.sc = [0, 1].map(() => [...Array(n)].map(() => ({ p: new V3(), o: new V3() })));
    const g = new THREE.BufferGeometry(); this.sp = new Float32Array(2 * n * 2 * 3); this.snor = new Float32Array(2 * n * 2 * 3); g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.snor, 3));
    const c = [], ix = [], gl = []; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const q = new THREE.Color(i > n - 3 ? CREAM : OR); for (let s = 0; s < 2; s++) { c.push(q.r, q.g, q.b); gl.push(0.18); } if (i < n - 1) { const a = (k * n + i) * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(gl, 1)); g.setIndex(ix);
    this.scarf = new THREE.Mesh(g, modelMat({ side: THREE.DoubleSide, rim: 0.4 })); this.scarf.frustumCulled = false; this.scarf.castShadow = true; scene.add(this.scarf); this.sInit = false;
  }
  anchorScarf(k, out) { return out.set(k ? 0.16 : 0.05, 0.42, -0.17).applyMatrix4(this.J.tor.matrixWorld); }
  resetScarf() { this.sInit = false; }
  stepScarf(dt, vel, right) {
    const a = new V3(), d = new V3(), L = 0.2 * S, w = 0.125 * S;
    for (let k = 0; k < 2; k++) {
      const s = this.sc[k]; this.anchorScarf(k, a);
      if (!this.sInit) s.forEach((q, i) => { q.p.copy(a); q.p.y -= i * L * 0.3; q.p.z += i * 0.02; q.o.copy(q.p); });
      const m = Math.min(dt, 1 / 45); s[0].p.copy(a);
      for (let i = 1; i < this.sn; i++) {   // しゅじんこうと いっしょに うごく かぜの なかで ゆれる
        const q = s[i], ph = this.t * 9 - i * 0.75 + k * 1.9, f = Math.min(1, vel.length() / 22);
        d.copy(vel).multiplyScalar(-1).clampLength(0, 34); d.y -= 7; d.addScaledVector(right, Math.sin(ph) * (5 + 16 * f)); d.y += Math.cos(ph * 0.8) * (2 + 10 * f);
        q.o.lerp(d, damp(9, m)); q.p.addScaledVector(q.o, m * 0.55).addScaledVector(vel, m);
      }
      for (let it = 0; it < 3; it++) for (let i = 1; i < this.sn; i++) { d.subVectors(s[i].p, s[i - 1].p); const l = d.length() || 1e-4; if (l > L) s[i].p.copy(s[i - 1].p).addScaledVector(d, L / l); }
    }
    if (!this.sInit) { this.sInit = true; for (const s of this.sc) for (const q of s) q.o.set(0, 0, 0); }
    const t = new V3(), sd = new V3(), nn = new V3(), P = this.sp, N = this.snor; let o = 0;
    for (let k = 0; k < 2; k++) { const s = this.sc[k]; for (let i = 0; i < this.sn; i++) { t.subVectors(s[Math.min(i + 1, this.sn - 1)].p, s[Math.max(i - 1, 0)].p).normalize(); sd.copy(right).addScaledVector(t, -right.dot(t)).normalize(); const tw = Math.sin(this.t * 5 - i * 0.6 + k) * 0.7; nn.crossVectors(t, sd); sd.multiplyScalar(Math.cos(tw)).addScaledVector(nn, Math.sin(tw)); nn.crossVectors(sd, t); if (nn.y < 0) nn.negate(); const ww = w * lerp(0.55, 1.25, i / this.sn); for (const e of [-1, 1]) { P[o] = s[i].p.x + sd.x * ww * e; P[o + 1] = s[i].p.y + sd.y * ww * e; P[o + 2] = s[i].p.z + sd.z * ww * e; N[o] = nn.x; N[o + 1] = nn.y; N[o + 2] = nn.z; o += 3; } } }
    this.scarf.geometry.attributes.position.needsUpdate = this.scarf.geometry.attributes.normal.needsUpdate = true;
  }
  hand(k, out) { return this.J['hand' + k].getWorldPosition(out); }
  // ポーズの めやす。[x,y,z] の かくど。x が マイナスで まえへ
  pose(p) {
    const T = {}, s = p.side === 'L' ? 'L' : 'R', o = s === 'L' ? 'R' : 'L', sg = s === 'L' ? 1 : -1, ph = this.phase, t = this.t;
    const set = (k, x, y = 0, z = 0) => { T[k] = [x, y, z]; };
    set('tor', 0); set('head', 0);
    switch (p.state) {
      case 'swing': { const k = p.k; // -1（ふりはじめ）〜 +1（ふりあがり）
        set('sh' + s, -3.0, 0, sg * 0.12); set('el' + s, -0.1); set('sh' + o, lerp(-2.4, 0.9, k * 0.5 + 0.5), 0, -sg * lerp(0.3, 0.9, Math.abs(k))); set('el' + o, -0.7);
        const a = lerp(0.75, -1.5, k * 0.5 + 0.5); set('hp' + s, a - 0.15, 0, sg * 0.1); set('hp' + o, a * 0.7 + 0.35, 0, -sg * 0.14); set('kn' + s, lerp(1.0, 0.35, k * 0.5 + 0.5)); set('kn' + o, lerp(0.55, 1.25, k * 0.5 + 0.5)); set('tor', lerp(0.18, -0.22, k * 0.5 + 0.5), sg * 0.18); set('head', lerp(-0.25, 0.3, k * 0.5 + 0.5)); break; }
      case 'hero': { const w = Math.sin(t * 5) * 0.22; set('shR', -3.0, 0, -0.12); set('elR', -0.1); set('shL', -0.35, 0, 2.0 + w); set('elL', -0.5, 0, 0.7 + w); set('hpL', -1.15, 0, 0.22); set('knL', 1.7); set('hpR', 0.1, 0, -0.12); set('knR', 0.35); set('tor', -0.06, -0.12); set('head', -0.05, 0, Math.sin(t * 1.3) * 0.1); break; }
      case 'zip': set('shL', -2.9, 0, 0.12); set('shR', -2.9, 0, -0.12); set('elL', 0); set('elR', 0); set('hpL', 0.25, 0, 0.05); set('hpR', 0.4, 0, -0.05); set('knL', 0.25); set('knR', 0.5); set('head', -0.9); break;
      case 'ball': set('shL', -1.1, 0, 0.5); set('shR', -1.1, 0, -0.5); set('elL', -1.5); set('elR', -1.5); set('hpL', -2.0, 0, 0.1); set('hpR', -2.0, 0, -0.1); set('knL', 2.2); set('knR', 2.2); set('tor', 0.4); set('head', 0.4); break;
      case 'rise': set('shL', 0.75, 0, 0.7); set('shR', 0.75, 0, -0.7); set('elL', -0.35); set('elR', -0.35); set('hpL', -1.25, 0, 0.1); set('hpR', 0.3, 0, -0.1); set('knL', 1.5); set('knR', 0.6); set('tor', -0.12); set('head', -0.25); break;
      case 'fall': { const w = Math.sin(t * 13) * 0.12; set('shL', -0.5, 0, 1.65 + w); set('shR', -0.5, 0, -1.65 + w); set('elL', -0.5); set('elR', -0.5); set('hpL', 0.15, 0, 0.42 - w); set('hpR', 0.3, 0, -0.42 - w); set('knL', 0.9); set('knR', 1.1); set('tor', -0.25); set('head', -0.7); break; }
      case 'dive': set('shL', 0.55, 0, 0.35); set('shR', 0.55, 0, -0.35); set('elL', -0.1); set('elR', -0.1); set('hpL', 0.12, 0, 0.06); set('hpR', 0.05, 0, -0.06); set('knL', 0.15); set('knR', 0.35); set('head', -0.65); break;
      case 'run': { const a = Math.sin(ph), b = Math.cos(ph); set('shL', a * 1.05 + 0.1, 0, 0.18); set('shR', -a * 1.05 + 0.1, 0, -0.18); set('elL', -1.35); set('elR', -1.35); set('hpL', -a * 1.05 - 0.25); set('hpR', a * 1.05 - 0.25); set('knL', 0.35 + Math.max(0, b) * 1.6); set('knR', 0.35 + Math.max(0, -b) * 1.6); set('tor', 0.25, a * 0.2); set('head', -0.2, -a * 0.15); break; }
      case 'sling': { const k = p.k; set('shL', -1.5, 0, 0.6); set('shR', -1.5, 0, -0.6); set('elL', -0.15); set('elR', -0.15); set('hpL', -1.1 - k * 0.5, 0, 0.18); set('hpR', -1.1 - k * 0.5, 0, -0.18); set('knL', 1.6 + k * 0.5); set('knR', 1.6 + k * 0.5); set('tor', 0.15 - k * 0.3); set('head', 0.05); break; }
      default: { const b = Math.sin(t * 2.1) * 0.03; set('shL', -1.0 + b, 0, 0.3); set('shR', 0.15 + b, 0, -0.75); set('elL', -0.5); set('elR', -1.15); set('hpL', -1.95, 0, 0.42); set('hpR', -1.35, 0, -0.36); set('knL', 2.05); set('knR', 2.2); set('tor', 0.42 + b); set('head', -0.38 + b, Math.sin(t * 0.7) * 0.35); } // しゃがむ
    }
    return T;
  }
  update(dt, p) {   // p: {pos,vel,up,fwd,state,k,side,speed}
    this.t += dt; if (p.state === 'run') this.phase += dt * clamp(p.speed * 0.95, 6, 21);
    const T = this.pose(p), kk = p.state === 'run' ? 26 : p.snap ? 1e3 : 12, a = damp(kk, dt);
    for (const k of ['tor', 'head', 'shL', 'shR', 'elL', 'elR', 'hpL', 'hpR', 'knL', 'knR']) { const c = this.cur[k] || (this.cur[k] = [0, 0, 0]), v = T[k] || [0, 0, 0]; for (let i = 0; i < 3; i++) c[i] += (v[i] - c[i]) * a; this.J[k].rotation.set(c[0], c[1], c[2]); }
    // からだの むき
    const y = p.up.clone().normalize(), z = p.fwd.clone().addScaledVector(y, -p.fwd.dot(y)); if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize(); const x = new V3().crossVectors(y, z);
    this.quat.slerp(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), p.snap ? 1 : damp(11, dt)); this.root.quaternion.copy(this.quat);
    if (this.spin) { const s = Math.min(Math.abs(this.spin), dt * 9.6) * Math.sign(this.spin); this.spin -= s; this.rx = (this.rx || 0) + s; } else this.rx = 0;
    if (this.tw) { const s = Math.min(Math.abs(this.tw), dt * 9.6) * Math.sign(this.tw); this.tw -= s; this.ry = (this.ry || 0) + s; } else this.ry = 0;
    this.body.rotation.set(this.rx, this.ry, 0);
    this.squash *= Math.exp(-dt * 7); const q = this.squash * Math.cos(this.t * 26); this.body.scale.set(1 - q * 0.3, 1 + q * 0.5, 1 - q * 0.3);
    this.body.position.y = p.state === 'perch' ? -0.12 : p.state === 'run' ? Math.abs(Math.sin(this.phase)) * 0.05 : 0;
    this.bobV *= Math.exp(-dt * 2.5); this.J.bob.rotation.x += this.bobV * dt;
    this.root.position.copy(p.pos); this.root.updateMatrixWorld(true); this.stepScarf(dt, p.wind || p.vel, x);
  }
}
