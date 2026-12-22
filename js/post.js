// しあげ：ひかりの にじみ・ひかりの すじ・いろあい・スピードの ぼかし
import { THREE } from 'core';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const gl = renderer.getContext(); this.type = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const M = (fs, u, o) => new THREE.ShaderMaterial(Object.assign({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false }, o));
    this.mDown = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float th;
      void main(){ vec3 c=clamp(texture2D(t,vUv).rgb,0.0,12.0)*0.5; c+=0.125*(clamp(texture2D(t,vUv+px).rgb,0.0,12.0)+clamp(texture2D(t,vUv-px).rgb,0.0,12.0)+min(texture2D(t,vUv+vec2(px.x,-px.y)).rgb,vec3(12.0))+min(texture2D(t,vUv+vec2(-px.x,px.y)).rgb,vec3(12.0)));
      if(th>0.0){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th,th+0.7,l); } gl_FragColor=vec4(c,1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.mUp = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c=texture2D(t,vUv).rgb*0.28; c+=0.12*(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb);
      c+=0.06*(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb); gl_FragColor=vec4(c*k,1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mRay = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 sun; uniform float k;
      void main(){ vec2 d=(sun-vUv)*0.055; vec2 p=vUv; vec3 c=vec3(0.); float w=1.0; for(int i=0;i<14;i++){ p+=d; c+=min(texture2D(t,p).rgb,vec3(3.0))*w; w*=0.9; } gl_FragColor=vec4(c*0.07*k,1.0); }`, { t: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.5) }, k: { value: 0 } });
    this.mOut = M(`varying vec2 vUv; uniform sampler2D t,tb,tr; uniform float bloom,ray,blur,vig,sat,flash; uniform vec3 tint,flashCol; uniform vec2 ctr;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
      void main(){ vec2 q=vUv-ctr; vec3 c=clamp(texture2D(t,vUv).rgb,0.0,60.0);
        if(blur>0.001){ float r=smoothstep(0.12,0.7,length(q)); for(int i=1;i<6;i++){ c+=texture2D(t,vUv-q*blur*r*float(i)*0.2).rgb; } c/=6.0; }
        c+=texture2D(tb,vUv).rgb*bloom; if(ray>0.0) c+=texture2D(tr,vUv).rgb*ray;
        c*=tint; float l=dot(c,vec3(0.3,0.59,0.11)); c=max(mix(vec3(l),c,sat),0.0);
        vec2 e=vUv-0.5; c*=1.0-vig*smoothstep(0.25,0.95,dot(e,e)*2.2); c=mix(c,flashCol,flash*smoothstep(0.05,0.5,length(e)));
        c=aces(c*0.82); gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,vec3(0.0001)),vec3(1.0/2.4))-0.055,step(0.0031308,c)),1.0); }`,
      { t: { value: null }, tb: { value: null }, tr: { value: null }, bloom: { value: 0.55 }, ray: { value: 0 }, blur: { value: 0 }, vig: { value: 0.5 }, sat: { value: 1.12 }, flash: { value: 0 }, flashCol: { value: new THREE.Color(1, 0.1, 0.1) }, tint: { value: new THREE.Color(1, 1, 1) }, ctr: { value: new THREE.Vector2(0.5, 0.5) } }, { toneMapped: false });
    this.bloomOn = true; this.levels = 5; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
  }
  size(w, h, samples, bloom) {
    this.dispose(); this.w = w; this.h = h; this.bloomOn = bloom;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: this.type, samples, depthBuffer: true });
    this.d = []; if (bloom) { let a = w, b = h; for (let i = 0; i < this.levels; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.d.push(new THREE.WebGLRenderTarget(a, b, { type: this.type, depthBuffer: false })); } this.ray = new THREE.WebGLRenderTarget(this.d[1].width, this.d[1].height, { type: this.type, depthBuffer: false }); }
  }
  dispose() { if (this.rt) this.rt.dispose(); (this.d || []).forEach(t => t.dispose()); if (this.ray) this.ray.dispose(); }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, fx) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    const o = this.mOut.uniforms, ac = r.autoClear; r.autoClear = false;
    if (this.bloomOn) {
      let src = this.rt;
      this.d.forEach((d, i) => { const u = this.mDown.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.th.value = i ? 0 : fx.th; this.pass(this.mDown, d); src = d; });
      if (fx.ray > 0.01) { const u = this.mRay.uniforms; u.t.value = this.d[1].texture; u.sun.value.copy(fx.sun); u.k.value = 1; this.pass(this.mRay, this.ray); }
      for (let i = this.levels - 1; i > 0; i--) { const u = this.mUp.uniforms, s = this.d[i]; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); u.k.value = 0.85; this.pass(this.mUp, this.d[i - 1]); }
      o.tb.value = this.d[0].texture; o.tr.value = this.ray.texture; o.bloom.value = fx.bloom; o.ray.value = fx.ray > 0.01 ? fx.ray : 0;
    } else { o.tb.value = o.tr.value = this.black; o.bloom.value = 0; o.ray.value = 0; }
    o.t.value = this.rt.texture; o.blur.value = this.bloomOn ? fx.blur : 0; o.flash.value = fx.flash; o.flashCol.value.copy(fx.flashCol); o.tint.value.copy(fx.tint); o.sat.value = fx.sat;
    this.pass(this.mOut, null); r.autoClear = ac;
  }
}
