// Töne werden mit Web Audio erzeugt (keine Dateien). Der Hub kann die Lautstärke regeln (lgh-vorlade.js).
let ctx = null, master = null, an = true;
try { an = localStorage.getItem('casino.ton') !== 'aus'; } catch (e) { }
export function tonAn() { return an; }
export function tonSetzen(v) { an = v; try { localStorage.setItem('casino.ton', v ? 'an' : 'aus'); } catch (e) { } }

function c() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Beim ersten Tippen freischalten (iOS)
['pointerdown', 'keydown'].forEach((e) => addEventListener(e, () => c(), { once: true, capture: true }));

function rauschen(dauer) {
  const a = c(); const n = Math.floor(a.sampleRate * dauer);
  const b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
let rauschPuffer = null;
function rq(dauer, filter, frq, q, laut, t0 = 0, form = 'exp') {
  const a = c(); if (!rauschPuffer) rauschPuffer = rauschen(2);
  const s = a.createBufferSource(); s.buffer = rauschPuffer;
  const f = a.createBiquadFilter(); f.type = filter; f.frequency.value = frq; f.Q.value = q;
  const g = a.createGain(); const t = a.currentTime + t0;
  g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dauer);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t, Math.random() * 1.5, dauer + 0.05);
  return { s, f, g };
}
function osz(typ, frq, dauer, laut, t0 = 0, frq2 = null) {
  const a = c(); const o = a.createOscillator(), g = a.createGain(); const t = a.currentTime + t0;
  o.type = typ; o.frequency.setValueAtTime(frq, t); if (frq2) o.frequency.exponentialRampToValueAtTime(frq2, t + dauer);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dauer + 0.05);
}

const TOENE = {
  klick() { osz('triangle', 900, 0.06, 0.12); },
  chip() { // Keramik-Chips klackern
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) { const t = i * (0.025 + Math.random() * 0.02); rq(0.05, 'bandpass', 3200 + Math.random() * 1500, 6, 0.5, t); osz('sine', 2400 + Math.random() * 600, 0.04, 0.06, t); }
  },
  chips() { for (let i = 0; i < 7; i++) { const t = i * 0.035 + Math.random() * 0.02; rq(0.05, 'bandpass', 3000 + Math.random() * 2000, 6, 0.4, t); } },
  karte() { const x = rq(0.13, 'highpass', 2500, 0.7, 0.35); x.f.frequency.exponentialRampToValueAtTime(6000, c().currentTime + 0.12); },
  aufdecken() { rq(0.06, 'bandpass', 4200, 2, 0.4); rq(0.05, 'bandpass', 1800, 3, 0.25, 0.04); },
  mischen() { for (let i = 0; i < 14; i++) rq(0.05, 'bandpass', 3500 + Math.random() * 2000, 2, 0.25, i * 0.045); },
  dran() { osz('sine', 880, 0.18, 0.12); osz('sine', 1320, 0.25, 0.08, 0.09); },
  gewinn() { [784, 988, 1175].forEach((f, i) => osz('triangle', f, 0.25, 0.12, i * 0.08)); },
  gewinnGross() { [523, 659, 784, 1047, 1319].forEach((f, i) => { osz('triangle', f, 0.4, 0.14, i * 0.09); osz('sine', f * 2, 0.3, 0.04, i * 0.09); }); this.chips(); },
  verloren() { osz('sine', 330, 0.25, 0.08); osz('sine', 247, 0.4, 0.08, 0.14); },
  level() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => osz('square', f, 0.18, 0.05, i * 0.1)); },
  rad() { osz('triangle', 1500, 0.03, 0.1); },
  muenzen() { for (let i = 0; i < 16; i++) osz('sine', 1800 + Math.random() * 1600, 0.12, 0.05, i * 0.05); },
  kugelFall() { for (let i = 0; i < 5; i++) { const t = i * (0.12 - i * 0.015); rq(0.05, 'bandpass', 2500, 4, 0.5 - i * 0.08, t); } },
  nachricht() { osz('sine', 1200, 0.08, 0.06); },
};
export function ton(name) { if (!an) return; try { if (!c()) return; TOENE[name] && TOENE[name](); } catch (e) { } }

// Rollende Roulettekugel (endloses Rauschen, Tonhöhe sinkt mit der Geschwindigkeit)
export function kugelRollen() {
  if (!an || !c()) return { tempo() { }, stopp() { } };
  const a = ctx; if (!rauschPuffer) rauschPuffer = rauschen(2);
  const s = a.createBufferSource(); s.buffer = rauschPuffer; s.loop = true;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.value = 1800;
  const g = a.createGain(); g.gain.value = 0.0001;
  s.connect(f); f.connect(g); g.connect(master); s.start();
  g.gain.exponentialRampToValueAtTime(0.18, a.currentTime + 0.3);
  return {
    tempo(v) { f.frequency.setTargetAtTime(500 + v * 1800, a.currentTime, 0.1); g.gain.setTargetAtTime(0.03 + v * 0.16, a.currentTime, 0.1); },
    stopp() { g.gain.setTargetAtTime(0.0001, a.currentTime, 0.08); setTimeout(() => s.stop(), 500); }
  };
}
