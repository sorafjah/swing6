// おと（こうかおんは その場で つくる。BGMは mp3）
import { CFG, clamp, rand } from 'core';
const V = 'a1';
const TRK = { title: 'bgm/title.mp3', free: 'bgm/free.mp3', race: 'bgm/race.mp3', chase: 'bgm/chase.mp3' };
let ac = null, master, sfx, rev, bgG, bgF, wind, windF, nb, on = true, cur = null, want = null, duck = 1, vs = []; const bufs = {}, ld = {}, lastAt = {};
try { on = localStorage.getItem('byoon_snd') !== '0'; } catch (e) {}
const mf = n => 440 * Math.pow(2, (n - 69) / 12);
function init() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); ac.resume();
  const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = on ? 0.9 : 0; master.connect(cp); sfx = ac.createGain(); sfx.gain.value = 0.85; sfx.connect(master);
  nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
  const cv = ac.createConvolver(); cv.buffer = ir; rev = ac.createGain(); rev.gain.value = 0.32; rev.connect(cv); cv.connect(master);
  bgG = ac.createGain(); bgG.gain.value = CFG.bgmVol; bgF = ac.createBiquadFilter(); bgF.type = 'lowpass'; bgF.frequency.value = 18000; bgG.connect(bgF); bgF.connect(master);
  const wn = ac.createBufferSource(); wn.buffer = nb; wn.loop = true; windF = ac.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 500; windF.Q.value = 0.7; wind = ac.createGain(); wind.gain.value = 0.03; wn.connect(windF); windF.connect(wind); wind.connect(master); wn.start();
  if (want) { const w = want; want = null; cur = null; bgm(w); }
}
function env(t, d, v, a = 0.008) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); return g; }
function tone(f, d, type, v, o = {}) { const t = ac.currentTime + (o.at || 0), s = ac.createOscillator(), g = env(t, d, v, o.a); s.type = type; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); s.connect(g); g.connect(sfx); if (o.wet !== 0) g.connect(rev); s.start(t); s.stop(t + d + 0.05); }
function noise(d, f, v, type = 'lowpass', o = {}) { const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); b.Q.value = o.q || 0.8; const g = env(t, d, v, o.a); s.connect(b); b.connect(g); g.connect(sfx); if (o.wet !== 0) g.connect(rev); s.start(t, Math.random() * 0.6); s.stop(t + d + 0.05); }
const arp = (ns, gap, d, type, v) => ns.forEach((n, i) => n && tone(mf(n), d, type, v, { at: i * gap }));
function boing(f0, f1, d, v, wob = 0.16) {   // ビョーン
  const t = ac.currentTime, s = ac.createOscillator(), s2 = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = env(t, d, v, 0.012), g2 = ac.createGain(); s.type = 'triangle'; s2.type = 'square'; g2.gain.value = 0.16;
  for (const [o, m] of [[s, 1], [s2, 2]]) { o.frequency.setValueAtTime(f0 * m, t); o.frequency.exponentialRampToValueAtTime(f1 * m, t + d * 0.45); o.frequency.exponentialRampToValueAtTime(f1 * m * 0.8, t + d); }
  l.frequency.setValueAtTime(22, t); l.frequency.linearRampToValueAtTime(11, t + d); lg.gain.setValueAtTime(f1 * wob, t); lg.gain.linearRampToValueAtTime(1, t + d); l.connect(lg); lg.connect(s.frequency); lg.connect(s2.frequency); s.connect(g); s2.connect(g2); g2.connect(g); g.connect(sfx); g.connect(rev); for (const o of [s, s2, l]) { o.start(t); o.stop(t + d + 0.05); }
}
const PEN = [0, 2, 4, 7, 9];
const FX = {
  web() { noise(0.15, 1500, 0.3, 'bandpass', { to: 7500, q: 1.4, wet: 0 }); noise(0.05, 6500, 0.1, 'highpass', { at: 0.09 }); tone(900, 0.07, 'triangle', 0.05, { to: 2400, wet: 0 }); },
  rel() { boing(150, 300, 0.34, 0.12, 0.1); noise(0.2, 700, 0.1, 'bandpass', { to: 2200 }); },
  best(n = 0) { boing(170, 480, 0.7, 0.26, 0.2); const b = 72 + PEN[n % 5] + 12 * Math.min(1, Math.floor(n / 5)); arp([b, b + 7, b + 12], 0.055, 0.4, 'triangle', 0.13); noise(0.5, 600, 0.16, 'bandpass', { to: 3800 }); },
  launch() { boing(90, 420, 1.1, 0.34, 0.24); noise(0.9, 400, 0.3, 'bandpass', { to: 3600, a: 0.03 }); }, pull(k = 0) { tone(110 + k * 200, 0.06, 'triangle', 0.07, { wet: 0 }); },
  zip() { boing(120, 760, 0.9, 0.3, 0.18); noise(1.0, 500, 0.32, 'bandpass', { to: 5200, a: 0.03 }); arp([76, 83, 88], 0.06, 0.4, 'square', 0.04); }, ready() { arp([81, 86, 93], 0.08, 0.4, 'triangle', 0.12); },
  jump() { boing(200, 420, 0.26, 0.13, 0.05); }, tramp() { boing(80, 520, 0.95, 0.36, 0.28); }, kick() { noise(0.09, 900, 0.25, 'lowpass', { wet: 0 }); boing(190, 380, 0.25, 0.1, 0.06); },
  wall() { noise(0.12, 700, 0.28, 'lowpass', { to: 200, wet: 0 }); }, foot() { noise(0.05, 520, 0.12, 'lowpass', { to: 180, wet: 0 }); }, land(v = 10) { const k = clamp(v / 35, 0.2, 1); tone(120, 0.18, 'sine', 0.3 * k, { to: 45, wet: 0 }); noise(0.16, 700, 0.3 * k, 'lowpass', { to: 150 }); },
  coin(n = 0) { const b = 79 + PEN[n % 5] + 12 * (Math.floor(n / 5) % 2); arp([b, b + 5], 0.04, 0.2, 'sine', 0.1); }, ring(n = 0) { const b = 67 + PEN[n % 5] + 12 * (Math.floor(n / 5) % 2); arp([b, b + 7, b + 12], 0.045, 0.5, 'triangle', 0.17); noise(0.35, 2600, 0.07, 'highpass'); }, miss() { arp([64, 60], 0.1, 0.22, 'triangle', 0.1); },
  gold() { arp([79, 83, 86, 91, 95, 98], 0.07, 0.6, 'triangle', 0.16); arp([91, 95, 98, 103], 0.09, 0.5, 'sine', 0.07); }, splash() { noise(0.9, 1700, 0.38, 'lowpass', { to: 300 }); boing(120, 330, 0.5, 0.14, 0.12); },
  hit() { tone(420, 0.2, 'square', 0.1, { to: 150 }); noise(0.2, 2600, 0.2); boing(240, 560, 0.4, 0.16, 0.2); }, caught() { arp([72, 76, 79, 84, 88], 0.06, 0.5, 'triangle', 0.16); noise(0.4, 1500, 0.2); }, drone() { tone(660, 0.16, 'square', 0.04, { to: 880 }); tone(880, 0.2, 'square', 0.04, { at: 0.14, to: 620 }); },
  fanfare() { arp([72, 76, 79, 84, 0, 79, 84], 0.13, 0.55, 'triangle', 0.18); arp([60, 64, 67, 72, 0, 67, 72], 0.13, 0.6, 'sawtooth', 0.05); }, tick() { tone(mf(84), 0.06, 'triangle', 0.09, { wet: 0 }); }, graze() { noise(0.2, 3200, 0.12, 'bandpass', { to: 1200, wet: 0 }); }, star(n = 0) { arp([84 + n * 4, 91 + n * 4], 0.06, 0.5, 'triangle', 0.17); },
};
const GAP = { foot: 0.09, coin: 0.04, graze: 0.25, pull: 0.06 };
export function play(n, a) { if (!ac || !on || ac.state !== 'running') return; const t = ac.currentTime; if (t - (lastAt[n] || -9) < (GAP[n] || 0.02)) return; lastAt[n] = t; try { FX[n](a); } catch (e) { console.warn('snd ' + n, e); } }
function load(n) { const u = TRK[n]; return ld[u] || (ld[u] = fetch(u + '?v=' + V).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((k, x) => ac.decodeAudioData(b, k, x))).then(b => bufs[u] = b).catch(() => null)); }
export function bgm(n, fade = 1.4) {
  if (n === want) return; want = n; if (!ac) return; const u = n ? TRK[n] : null; if (u === cur) return; cur = u; const t = ac.currentTime;
  vs.forEach(v => { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0.0001, t + fade); try { v.s.stop(t + fade + 0.1); } catch (e) {} }); vs = [];
  if (n) load(n).then(b => { if (!b || cur !== u) return; const s = ac.createBufferSource(), g = ac.createGain(), q = ac.currentTime; s.buffer = b; s.loop = true; g.gain.setValueAtTime(0.0001, q); g.gain.linearRampToValueAtTime(1, q + fade); s.connect(g); g.connect(bgG); s.start(); vs.push({ s, g }); });
}
export function mix(speed, d, low) { if (!ac) return; const t = ac.currentTime; wind.gain.setTargetAtTime(clamp(0.006 + speed * speed * 0.00008, 0, 0.2), t, 0.3); windF.frequency.setTargetAtTime(250 + speed * 14, t, 0.3); if (d !== duck) { duck = d; bgG.gain.setTargetAtTime(CFG.bgmVol * d, t, 0.2); } bgF.frequency.setTargetAtTime(low ? 700 : 18000, t, 0.35); }
export function toggle() { on = !on; try { localStorage.setItem('byoon_snd', on ? '1' : '0'); } catch (e) {} if (ac) master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.05); return on; }
export const isOn = () => on; export { init }; export const dbg = () => ({ cur, n: vs.length, bufs: Object.keys(bufs), st: ac && ac.state });
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });

export const names = Object.keys(FX);
