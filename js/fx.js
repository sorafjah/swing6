// いと・くものす・つぶ・スピードの せん
import { THREE, V3, U, share, clamp, lerp, damp, rand, canvasTex } from 'core';
import { cloudMat } from 'sky';
export const group = new THREE.Group();
const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false };
/* ---------- いと ---------- */
const NW = 9, SEG = 30; const webs = []; let wp, wa, wm; const a = new V3(), b = new V3(), d = new V3(), s = new V3(), e = new V3(), c = new V3(), n1 = new V3(), n2 = new V3();
function buildWebs() {
  const g = new THREE.BufferGeometry(), N = NW * (SEG + 1) * 2; wp = new Float32Array(N * 3); wa = new Float32Array(N * 2); const ix = [];
  g.setAttribute('position', new THREE.BufferAttribute(wp, 3)); g.setAttribute('aA', new THREE.BufferAttribute(wa, 2)); for (let w = 0; w < NW; w++) for (let i = 0; i < SEG; i++) { const o = (w * (SEG + 1) + i) * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(ix);
  wm = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: 'attribute vec2 aA; varying vec2 v; void main(){ v=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 v; uniform float uNight; void main(){ float k=1.0-abs(v.x); float a=smoothstep(0.0,0.35,k)*v.y; if(a<0.01) discard; gl_FragColor=vec4(mix(vec3(0.78,0.84,1.0),vec3(1.0,0.98,0.94),smoothstep(0.2,0.8,k))*mix(1.35,1.15,uNight),a); }' }));
  wm.frustumCulled = false; wm.renderOrder = 8; group.add(wm); for (let i = 0; i < NW; i++) webs.push({ on: false });
}
// from: V3 を かきこむ かんすう、to: V3
export function web(from, to, o = {}) { const w = webs.find(w => !w.on) || webs[0]; Object.assign(w, { on: true, from, to: typeof to === 'function' ? to : (t => v => v.copy(t))(to.clone()), t: 0, st: 'shoot', T: o.T || 0.09, tens: 1, ft: 0, th: o.th || 1, a: 1, hx: null }); return w; }
export function freeWeb(w) { if (w && w.on && w.st !== 'free') { w.st = 'free'; w.ft = 0; w.hx = w.from(new V3()).clone(); w.hv = new V3(0, 0, 0); w.fx = w.to(new V3()).clone(); } }
export function clearWebs() { webs.forEach(w => w.on = false); }
function drawWebs(dt, cam) {
  let o = 0, q = 0;
  for (const w of webs) {
    if (!w.on) { for (let i = 0; i < (SEG + 1) * 2; i++) { wp[o] = wp[o + 1] = wp[o + 2] = 0; o += 3; wa[q + 1] = 0; q += 2; } continue; }
    w.t += dt; let f = 1, wob = 0, sag = 0, al = 1;
    if (w.st === 'free') { w.ft += dt; w.hv.y -= 26 * dt; w.hx.addScaledVector(w.hv, dt); a.copy(w.hx); b.copy(w.fx); al = clamp(1 - w.ft / 0.75, 0, 1); sag = Math.min(w.ft * 14, 9); wob = 0.5 * al; if (al <= 0) w.on = false; }
    else { w.from(a); w.to(b); if (w.t < w.T) { f = w.t / w.T; wob = 1.5; } else wob = 0.5 * Math.exp(-(w.t - w.T) * 5); }
    d.subVectors(b, a); const len = d.length() || 1; d.divideScalar(len); n1.set(0, 1, 0); if (Math.abs(d.y) > 0.95) n1.set(1, 0, 0); n1.cross(d).normalize(); n2.crossVectors(d, n1);
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG * f, en = Math.sin(u / f * Math.PI), z = u * len; c.copy(a).addScaledVector(d, z);
      const ang = z * 0.55 - w.t * 46; c.addScaledVector(n1, Math.cos(ang) * wob * en).addScaledVector(n2, Math.sin(ang) * wob * en); c.y -= sag * en;
      e.subVectors(cam.position, c); const ds = e.length(); s.crossVectors(d, e).normalize(); const wd = w.th * Math.max(0.042, ds * 0.0021) * (w.st === 'shoot' && w.t < w.T ? 1.5 : 1);
      for (const k of [-1, 1]) { wp[o] = c.x + s.x * wd * k; wp[o + 1] = c.y + s.y * wd * k; wp[o + 2] = c.z + s.z * wd * k; o += 3; wa[q] = k; wa[q + 1] = al * (0.78 + 0.22 * Math.sin(z * 5)); q += 2; }
    }
  }
  wm.geometry.attributes.position.needsUpdate = wm.geometry.attributes.aA.needsUpdate = true;
}
/* ---------- かべに つく くものす ---------- */
const spl = []; let sTex;
function buildSpl() {
  sTex = canvasTex(256, 256, g => { g.translate(128, 128); g.strokeStyle = '#fff'; g.lineCap = 'round'; const A = [...Array(11)].map((_, i) => i / 11 * 6.283 + Math.sin(i * 7) * 0.16), R = A.map((_, i) => 96 + Math.sin(i * 5.3) * 24); g.lineWidth = 6; A.forEach((q, i) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(q) * R[i], Math.sin(q) * R[i]); g.stroke(); }); g.lineWidth = 4; for (const k of [0.25, 0.45, 0.66, 0.86]) { g.beginPath(); A.forEach((q, i) => { const j = (i + 1) % 11, q2 = A[j] + (j ? 0 : 6.283), m = (q + q2) / 2, r1 = R[i] * k, r2 = R[j] * k, rm = (r1 + r2) / 2 * 0.8; if (!i) g.moveTo(Math.cos(q) * r1, Math.sin(q) * r1); g.quadraticCurveTo(Math.cos(m) * rm, Math.sin(m) * rm, Math.cos(q2) * r2, Math.sin(q2) * r2); }); g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); });
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, color: new THREE.Color(1.2, 1.2, 1.2), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.visible = false; m.userData.t = 9; group.add(m); spl.push(m); }
}
export function splat(p, nx, ny, nz, size = 4.4) { const m = spl.reduce((x, y) => y.userData.t > x.userData.t ? y : x); m.position.copy(p).add(d.set(nx, ny, nz).multiplyScalar(0.12)); m.lookAt(e.copy(m.position).add(d)); m.rotateZ(rand(0, 6)); m.userData.t = 0; m.userData.s = size; m.visible = true; }
/* ---------- あしばの くも ---------- */
const pf = [];
function buildPuffs() { const g = new THREE.IcosahedronGeometry(1, 2), mt = cloudMat({ fog: false }); for (let i = 0; i < 4; i++) { const q = new THREE.Group(); [[0, 0, 0, 2.6], [2.4, -0.3, 0.3, 1.8], [-2.5, -0.2, -0.2, 1.9], [1.1, 1.2, -0.4, 1.7], [-1.1, 1, 0.5, 1.6]].forEach(([x, y, z, r]) => { const m = new THREE.Mesh(g, mt); m.position.set(x, y, z); m.scale.set(r, r * 0.8, r); q.add(m); }); q.visible = false; q.userData.t = 9; group.add(q); pf.push(q); } }
export function puff(p) { const q = pf.reduce((x, y) => y.userData.t > x.userData.t ? y : x); q.position.copy(p); q.position.y += 1.4; q.userData.t = 0; q.visible = true; q.rotation.y = rand(0, 6); }
/* ---------- つぶ ---------- */
const NP = 420; let pt, pi = 0; const pv = new Float32Array(NP * 3), pl = new Float32Array(NP), pL = new Float32Array(NP), pg = new Float32Array(NP), pz = new Float32Array(NP); let pp, pc;
function buildParts() {
  const g = new THREE.BufferGeometry(); pp = new Float32Array(NP * 3); pc = new Float32Array(NP * 4); g.setAttribute('position', new THREE.BufferAttribute(pp, 3)); g.setAttribute('aC', new THREE.BufferAttribute(pc, 4)); g.setAttribute('aS', new THREE.BufferAttribute(pz, 1));
  pt = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, uniforms: { uH: { value: 800 } }, vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 vC; void main(){ vC=aC; vec4 m=viewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*m; gl_PointSize=clamp(aS*uH*projectionMatrix[1][1]*0.5/max(-m.z,0.5),0.0,uH*0.045)*step(0.01,aC.a); }', fragmentShader: 'varying vec4 vC; void main(){ vec2 q=abs(gl_PointCoord*2.0-1.0); float r=length(q); float st=max(0.0,1.0-r)*0.7+(1.0-smoothstep(0.0,0.16,q.x*q.y*3.0+r*0.14))*0.7; gl_FragColor=vec4(vC.rgb*st*vC.a,1.0); }' }));
  pt.frustumCulled = false; pt.renderOrder = 9; group.add(pt);
}
export function burst(p, n, color, sp, o = {}) { for (let k = 0; k < n; k++) { const i = pi = (pi + 1) % NP; pp[i * 3] = p.x; pp[i * 3 + 1] = p.y; pp[i * 3 + 2] = p.z; const u = rand(-1, 1), q = rand(0, 6.283), r = Math.sqrt(1 - u * u), v = sp * rand(0.35, 1); pv[i * 3] = Math.cos(q) * r * v + (o.v ? o.v.x : 0); pv[i * 3 + 1] = u * v + (o.v ? o.v.y : 0) + (o.up || 0); pv[i * 3 + 2] = Math.sin(q) * r * v + (o.v ? o.v.z : 0); pl[i] = pL[i] = (o.life || 0.7) * rand(0.6, 1.1); pg[i] = o.g ?? 9; pz[i] = (o.size || 0.7) * rand(0.6, 1.2); const c = Array.isArray(color[0]) ? color[k % color.length] : color; pc.set([c[0], c[1], c[2], 1], i * 4); } }
/* ---------- スピードの せん ---------- */
let ln; const uS = { uA: { value: 0 }, uV: { value: new V3() }, uCam: { value: new V3() }, uSkyHor: U.uSkyHor };
function buildLines() {
  const n = 90, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); const r = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) r[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 3)); g.instanceCount = n;
  ln = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: uS, vertexShader: 'attribute vec3 aR; uniform vec3 uV,uCam; uniform float uA; varying float vA; void main(){ vec3 B=vec3(46.0,34.0,46.0); vec3 c=mod(aR*B*1.0-uCam,B)-B*0.5; vec3 w=uCam+c; float sp=length(uV); vec3 dir=uV/max(sp,0.1); w-=dir*position.y*sp*0.1; vec3 sd=normalize(cross(dir,uCam-w)+1e-4); float ds=length(uCam-w); w+=sd*position.x*0.0011*ds; vA=(1.0-position.y)*uA*smoothstep(3.0,9.0,length(cross(c,dir)))*(1.0-smoothstep(14.0,24.0,length(c))); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }', fragmentShader: 'varying float vA; uniform vec3 uSkyHor; void main(){ gl_FragColor=vec4((uSkyHor*0.5+0.35)*vA,1.0); }' }));
  ln.frustumCulled = false; ln.renderOrder = 9; group.add(ln);
}
export function build() { buildWebs(); buildSpl(); buildPuffs(); buildParts(); buildLines(); }
export function update(dt, cam, vel, lines, H) {
  drawWebs(dt, cam); pt.material.uniforms.uH.value = H; uS.uA.value = lines; uS.uV.value.copy(vel); uS.uCam.value.copy(cam.position);
  for (const m of spl) { const u = m.userData; u.t += dt; if (!m.visible) continue; m.scale.setScalar(u.s * (1 + 0.5 * Math.exp(-u.t * 9) * Math.cos(u.t * 30)) * Math.min(1, u.t * 16 + 0.2)); m.material.opacity = clamp((3 - u.t) / 0.8, 0, 1); if (u.t > 3) m.visible = false; }
  for (const q of pf) { const u = q.userData; u.t += dt; if (!q.visible) continue; const k = u.t < 2.2 ? 1 - Math.exp(-u.t * 13) * Math.cos(u.t * 20) : Math.max(0, 1 - (u.t - 2.2) * 2.5); q.scale.setScalar(Math.max(0.001, k)); if (k <= 0) q.visible = false; }
  for (let i = 0; i < NP; i++) { if (pl[i] <= 0) { pc[i * 4 + 3] = 0; continue; } pl[i] -= dt; const j = i * 3, k = Math.exp(-dt * 1.6); pv[j] *= k; pv[j + 1] = pv[j + 1] * k - pg[i] * dt; pv[j + 2] *= k; pp[j] += pv[j] * dt; pp[j + 1] += pv[j + 1] * dt; pp[j + 2] += pv[j + 2] * dt; pc[i * 4 + 3] = clamp(pl[i] / pL[i] * 1.6, 0, 1); }
  for (const k of ['position', 'aC', 'aS']) pt.geometry.attributes[k].needsUpdate = true;
}
export function ringBurst(p, d, r, color) { const s = new V3().crossVectors(d, new V3(0, 1, 0)).normalize(), q = new V3(), v = new V3(); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283; v.copy(s).multiplyScalar(Math.cos(a)); v.y += Math.sin(a); q.copy(p).addScaledVector(v, r); burst(q, 1, color[i % color.length], 2, { v: v.multiplyScalar(9).addScaledVector(d, 16), life: 0.8, g: 3, size: 0.9 }); } }
