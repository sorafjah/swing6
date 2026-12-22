// どうぐ・調整値（ここの すうじを かえると てごたえが かわる）
import * as THREE from 'three';
export { THREE };
export const V3 = THREE.Vector3;
export const VERSION = 'v2026-12-22c';
export const CFG = {
  R: 0.95, g: 23, gSwing: 27, fallMax: 46,
  reel: 17, clear: 5.5, minRope: 9, drive: 13, vSwing: 36, vMax: 48,
  autoDeg: 55, okDeg: [20, 54],
  rel: { up: 4.5, fwd: 3 }, best: { up: 10.5, fwd: 8 },
  pace: 0.74, steer: 1.2, bendSide: 0.64, bendAuto: 0.15, dragPx: 80,
  runV: 15, jump: 17, wallV: 24, tramp: 43,
  zipV: 54, zipT: 1.3,
  bgmVol: 0.42,
};
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (k, dt) => 1 - Math.exp(-k * dt);
export const rand = (a, b) => a + Math.random() * (b - a);
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* くりかえせる ノイズの テクスチャ */
export const noiseTex = (() => {
  const N = 256, d = new Uint8Array(N * N * 4);
  const layer = (seed, base) => {
    const out = new Float32Array(N * N); let amp = 0.5;
    for (let o = 0; o < 5; o++) {
      const c = base << o, r = rng(seed + o * 17), g = new Float32Array(c * c); for (let i = 0; i < c * c; i++) g[i] = r();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * c, v = y / N * c, i = u | 0, j = v | 0; let f = u - i, h = v - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h);
        const i1 = (i + 1) % c, j1 = (j + 1) % c;
        out[y * N + x] += amp * lerp(lerp(g[j * c + i], g[j * c + i1], f), lerp(g[j1 * c + i], g[j1 * c + i1], f), h);
      }
      amp *= 0.5;
    }
    let mn = 9, mx = -9; out.forEach(v => { mn = Math.min(mn, v); mx = Math.max(mx, v); });
    return out.map(v => (v - mn) / (mx - mn));
  };
  const L = [layer(3, 4), layer(31, 8), layer(71, 4), layer(97, 16)];
  for (let i = 0; i < N * N; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = L[k][i] * 255;
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();

/* みんなで つかう uniform と、たいようの ほうが あかるく なる かすみ */
export const U = {
  uTime: { value: 0 }, uNoise: { value: noiseTex }, uNight: { value: 0 }, uRooms: { value: 1 },
  uSunDir: { value: new V3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uFogSunCol: { value: new THREE.Color() },
  uSkyTop: { value: new THREE.Color() }, uSkyHor: { value: new THREE.Color() },
};
const SC = THREE.ShaderChunk;
SC.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRay;\n#endif';
SC.fog_vertex = '#ifdef USE_FOG\n vFogRay = (vec4(mvPosition.xyz,0.0)*viewMatrix).xyz;\n#endif';
SC.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; uniform vec3 uSunDir; uniform vec3 uFogSunCol; varying vec3 vFogRay;
#endif`;
SC.fog_fragment = `#ifdef USE_FOG
 { float fd=length(vFogRay); float ff=1.0-exp(-pow(max(fd-fogNear,0.0)/fogFar,1.25));
   float sa=max(dot(vFogRay/max(fd,0.001),uSunDir),0.0);
   gl_FragColor.rgb=mix(gl_FragColor.rgb, fogColor+uFogSunCol*(pow(sa,14.0)*0.6+pow(sa,3.0)*0.25), ff); }
#endif`;
export function share(sh) { for (const k in U) sh.uniforms[k] = U[k]; }
let pk = 0;
// ふつうの ざいりょうに しかけを たす
export function patch(mat, o = {}) {
  const key = 'p' + (++pk);
  mat.onBeforeCompile = sh => {
    share(sh); if (o.uniforms) Object.assign(sh.uniforms, o.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform sampler2D uNoise; varying vec3 vWP; varying vec3 vWN;\n${o.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert || ''}\n#ifdef USE_INSTANCING\n vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz; vWN=mat3(modelMatrix)*normalize(mat3(instanceMatrix)*(normal/max(vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)),vec3(1e-6))));\n#else\n vWP=(modelMatrix*vec4(transformed,1.0)).xyz; vWN=normalize(mat3(modelMatrix)*normal);\n#endif`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime,uNight,uRooms; uniform sampler2D uNoise; uniform vec3 uSkyTop,uSkyHor,uSunCol;\n#ifndef USE_FOG\nuniform vec3 uSunDir;\n#endif\nvarying vec3 vWP; varying vec3 vWN;\n`)
      .replace('void main() {', `${o.fpars || ''}\nvoid main() {`);
    if (o.color) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${o.color}`);
    let em = o.emis || '';
    if (o.rim) em += `\n{ vec3 vv=normalize(cameraPosition-vWP); float rm=1.0-abs(dot(normalize(vWN),vv)); totalEmissiveRadiance+=mix(uSkyHor,uSunCol,0.35)*${o.rim.toFixed(3)}*rm*rm*rm*(0.6+0.4*vWN.y); }`;
    f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${em}`);
    // fog_pars は common の あとに くるので、uSunDir を さきに つかえるように ならべかえる
    f = f.replace('#include <fog_pars_fragment>', '').replace('#include <common>', '#include <common>\n#include <fog_pars_fragment>');
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/* かたちを 1つに まとめる（色は 頂点へ、aGlow＝ひかる つよさ） */
export function bake(group) {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert();
  const P = [], N = [], C = [], G = [], v = new V3(), nm = new THREE.Matrix3(), m = new THREE.Matrix4();
  group.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; if (!g.attributes.normal) g.computeVertexNormals();
    m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m); const flip = m.determinant() < 0;
    const p = g.attributes.position, n = g.attributes.normal, c = o.material.color, gl = o.material.userData.glow || 0;
    for (let i = 0; i < p.count; i += 3) for (let k = 0; k < 3; k++) {
      const j = i + (flip ? 2 - k : k);
      v.fromBufferAttribute(p, j).applyMatrix4(m); P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, j).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); G.push(gl);
    }
  });
  const out = new THREE.BufferGeometry(), F = (n, a, s) => out.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  F('position', P, 3); F('normal', N, 3); F('color', C, 3); F('aGlow', G, 1); return out;
}
export const col = (c, glow) => { const m = new THREE.MeshBasicMaterial({ color: c }); if (glow) m.userData.glow = glow; return m; };
export const put = (p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); p.add(m); return m; };
export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d), sph: (r, a = 14, b = 10, ...c) => new THREE.SphereGeometry(r, a, b, ...c),
  cyl: (a, b, h, n = 12, ...c) => new THREE.CylinderGeometry(a, b, h, n, ...c), tor: (r, t, a = 8, b = 24, ...c) => new THREE.TorusGeometry(r, t, a, b, ...c),
  cap: (r, h, a = 5, b = 10) => new THREE.CapsuleGeometry(r, h, a, b),
};
// まとめた モデル ようの ざいりょう
export const modelMat = (o = {}) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: o.side || THREE.FrontSide }), {
  rim: o.rim ?? 0.5, vpars: 'attribute float aGlow; varying float vGlow;' + (o.vpars || ''), vert: 'vGlow=aGlow;' + (o.vert || ''), fpars: 'varying float vGlow;' + (o.fpars || ''),
  emis: `totalEmissiveRadiance+=diffuseColor.rgb*vGlow*mix(0.7,1.7,uNight)${o.glowMul || ''};` + (o.emis || ''), color: o.color, uniforms: o.uniforms,
});
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
