// そら・じかん・ひかり
import { THREE, V3, U, share, rng, lerp, patch } from 'core';
const c = h => new THREE.Color(h), k = (h, s) => new THREE.Color(h).multiplyScalar(s);
const sun = (az, el) => new V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
export const MOODS = {
  morning: { name: 'あさ', top: k(0x2c86d8, 1), hor: k(0xbfe3ee, 1.05), fog: k(0xb9dcea, 0.95), sun: sun(2.35, 0.72), sunC: k(0xfff1d6, 3.0), glow: k(0xffe9c0, 0.35), sky: k(0xbcdcff, 1.5), gnd: k(0xcdb79a, 0.75), near: 90, far: 900, night: 0, exp: c(0xffffff), sat: 1.16, bloom: 0.3, th: 1.2, ray: 0.16, cloud: k(0xffffff, 1) },
  sunset: { name: 'ゆうがた', top: k(0x3a63c4, 0.95), hor: k(0xffb07a, 1.05), fog: k(0xe79c8c, 0.74), sun: sun(2.62, 0.27), sunC: k(0xffb066, 3.5), glow: k(0xff9440, 0.8), sky: k(0xa3a6ea, 1.6), gnd: k(0xc97f5c, 0.75), near: 60, far: 760, night: 0.42, exp: new THREE.Color(1.04, 1, 0.98), sat: 1.16, bloom: 0.42, th: 1.05, ray: 0.34, cloud: k(0xffb48c, 1) },
  night: { name: 'よる', top: k(0x0a1238, 0.9), hor: k(0x3a3f86, 0.62), fog: k(0x27306e, 0.55), sun: sun(2.5, 0.75), sunC: k(0x9db4ff, 0.95), glow: k(0x5a66c8, 0.12), sky: k(0x5a69c0, 0.95), gnd: k(0x6a4a80, 0.5), near: 70, far: 700, night: 1, exp: new THREE.Color(1.08, 1.05, 1.1), sat: 1.2, bloom: 0.62, th: 0.8, ray: 0.05, cloud: k(0x5663a8, 0.8) },
};
export const sky = new THREE.Group(); export const sunL = new THREE.DirectionalLight(0xffffff, 3); export const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
sunL.castShadow = true; const sc = sunL.shadow.camera; sc.near = 1; sc.far = 620; sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.5;
let dome, puffs; const uCloud = { value: new THREE.Color() };
export let cur = MOODS.sunset;
export function build() {
  dome = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uCloud, uFog: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSkyTop,uSkyHor,uSunDir,uSunCol,uFogSunCol,uCloud,uFog; uniform sampler2D uNoise; uniform float uTime,uNight;
      float hh(vec3 p){ p=fract(p*0.3183+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){ vec3 d=normalize(vD); float u=max(d.y,0.0); vec3 c=mix(uSkyHor,uSkyTop,pow(u,0.52)); float s=max(dot(d,uSunDir),0.0);
        c+=uFogSunCol*(pow(s,14.0)*0.6+pow(s,3.0)*0.25)*(1.0-u*0.4);
        if(uNight>0.7){ vec3 g=floor(d*190.0); float h=hh(g); vec3 f=fract(d*190.0)-0.5; float tw=0.6+0.4*sin(uTime*2.0+h*90.0); c+=vec3(0.9,0.95,1.0)*(1.0-smoothstep(0.0,0.35,length(f)))*step(0.9955,h)*tw*smoothstep(0.02,0.3,d.y)*1.6; float md=dot(d,uSunDir); c+=vec3(1.0,0.96,0.85)*smoothstep(0.99885,0.9990,md)*2.0*(0.72+0.4*texture2D(uNoise,d.xy*4.0).r); }
        else c+=uSunCol*smoothstep(0.9991,0.9995,s)*3.0;
        if(d.y>0.0){ vec2 q=d.xz/(d.y+0.16); float t=uTime*0.004; float n=texture2D(uNoise,q*0.11+vec2(t,0.0)).r*0.65+texture2D(uNoise,q*0.31+vec2(t*1.6,0.3)).g*0.35; float cv=smoothstep(0.56,0.8,n)*smoothstep(0.03,0.22,d.y); float n2=texture2D(uNoise,q*0.11+vec2(t,0.0)+uSunDir.xz*0.02).r; vec3 cc=uCloud*(0.75+0.9*clamp((n-n2)*3.0+0.35,0.0,1.0))+uSunCol*pow(s,6.0)*0.16; c=mix(c,cc,cv*0.75); }
        c=mix(uFog+uFogSunCol*(pow(s,14.0)*0.6+pow(s,3.0)*0.25),c,smoothstep(-0.02,0.1,d.y)); gl_FragColor=vec4(c,1.0); }`,
  })); dome.frustumCulled = false; dome.renderOrder = 5; sky.add(dome);
  // とおくの やま
  const g = new THREE.CylinderGeometry(2300, 2300, 1, 160, 1, true), p = g.attributes.position, r = rng(5), ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const h = 120 + 90 * Math.sin(a * 3 + ph[0]) + 60 * Math.sin(a * 7 + ph[1]) + 34 * Math.sin(a * 17 + ph[2]) + 16 * Math.sin(a * 41 + ph[3]); p.setY(i, p.getY(i) > 0 ? Math.max(8, h) : -20); }
  const mm = new THREE.Mesh(g, patch(new THREE.MeshBasicMaterial({ color: 0x6b7aa8, side: THREE.BackSide }), { color: 'diffuseColor.rgb=mix(uSkyTop,uSkyHor,0.35)*0.4;' })); sky.add(mm);
  // もくもく雲
  const R = rng(77), n = 30, L = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, d = lerp(120, 1500, Math.sqrt(R())), y = lerp(215, 330, R()), s = lerp(14, 34, R()), x = Math.cos(a) * d, z = Math.sin(a) * d, m = 6 + Math.floor(R() * 4); for (let q = 0; q < m; q++) { const u = q / (m - 1) * 2 - 1; L.push([x + u * s * 2.1, y + (1 - u * u) * s * 0.55 * R(), z + (R() - 0.5) * s * 1.1, s * lerp(0.55, 1.05, 1 - Math.abs(u)) * lerp(0.8, 1.15, R())]); } }
  puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), cloudMat(), L.length); const M = new THREE.Matrix4(); L.forEach((o, i) => { M.makeScale(o[3], o[3] * 0.72, o[3]).setPosition(o[0], o[1], o[2]); puffs.setMatrixAt(i, M); }); puffs.frustumCulled = false; sky.add(puffs);
  sky.add(sunL, sunL.target, hemi);
}
export const cloudMat = (o = {}) => patch(new THREE.MeshBasicMaterial({ color: 0xffffff, ...o }), {
  uniforms: { uCloud }, fpars: 'uniform vec3 uCloud;', vert: 'float bn=texture2D(uNoise,position.xy*0.21+position.z*0.17).r; transformed*=0.88+0.26*bn;',
  color: 'vec3 cn=normalize(vWN); float cl=dot(cn,uSunDir)*0.5+0.5; float cr=pow(max(1.0-abs(dot(cn,normalize(cameraPosition-vWP))),0.0),2.0); diffuseColor.rgb*=uCloud*mix(0.62,1.15,cl)+uSkyTop*0.16*(1.0-cl)+uSunCol*0.1*pow(cl,3.0)+uSkyHor*cr*0.22;',
});
export function mood(name, scene) {
  const m = cur = MOODS[name]; U.uNight.value = m.night; U.uSunDir.value.copy(m.sun); U.uSunCol.value.copy(m.sunC); U.uFogSunCol.value.copy(m.glow); U.uSkyTop.value.copy(m.top); U.uSkyHor.value.copy(m.hor); uCloud.value.copy(m.cloud); dome.material.uniforms.uFog.value.copy(m.fog);
  sunL.color.copy(m.sunC); sunL.intensity = 1.15; hemi.color.copy(m.sky); hemi.groundColor.copy(m.gnd); hemi.intensity = 1.25;
  scene.fog = scene.fog || new THREE.Fog(0xffffff, 1, 100); scene.fog.color.copy(m.fog); scene.fog.near = m.near; scene.fog.far = m.far;
}
const f = new V3(), r = new V3(), u = new V3(), t = new V3();
export function follow(p, fwd, size, map) {   // かげは しゅじんこうの まわりだけ
  if (sc.right !== size) { sc.left = sc.bottom = -size; sc.right = sc.top = size; sc.updateProjectionMatrix(); }
  t.copy(p).addScaledVector(fwd, size * 0.45); f.copy(cur.sun); r.crossVectors(new V3(0, 1, 0), f).normalize(); u.crossVectors(f, r);
  const px = 2 * size / map, a = Math.round(t.dot(r) / px) * px, b = Math.round(t.dot(u) / px) * px, d = t.dot(f);
  t.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(f, d); sunL.target.position.copy(t); sunL.position.copy(t).addScaledVector(f, 330);
}
