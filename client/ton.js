// Töne und Musik. Aufnahmen (mit ElevenLabs erzeugt) liegen in public/ton/ und public/musik/.
// Fehlt eine Aufnahme oder lädt sie nicht, wird der Ton wie bisher synthetisch erzeugt.
// Alles läuft über Web Audio, damit der Hub die Lautstärke regeln kann (lgh-vorlade.js) und Überblendungen auch auf dem iPhone gehen.
let ctx = null, master = null, sfxBus = null, musikBus = null;
const L = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
const S = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
let an = L('casino.ton', 'an') !== 'aus';
let musikAn = L('casino.musik', 'an') !== 'aus';
let musikLaut = +L('casino.musikLaut', '0.45');

export function tonAn() { return an; }
export function tonSetzen(v) { an = v; S('casino.ton', v ? 'an' : 'aus'); }
export function musikIstAn() { return musikAn; }
export function musikLautstaerke() { return musikLaut; }
export function musikSetzen(v) { musikAn = v; S('casino.musik', v ? 'an' : 'aus'); if (musikBus) musikBus.gain.setTargetAtTime(v ? musikLaut : 0, ctx.currentTime, 0.3); if (v && aktuell) musik(aktuell, true); }
export function musikLautSetzen(v) { musikLaut = v; S('casino.musikLaut', String(v)); if (musikBus && musikAn) musikBus.gain.setTargetAtTime(v, ctx.currentTime, 0.1); }

function c() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    musikBus = ctx.createGain(); musikBus.gain.value = musikAn ? musikLaut : 0; musikBus.connect(master);
    ladeAufnahmen();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Beim ersten Tippen freischalten (iOS), dann ggf. wartende Musik starten
['pointerdown', 'keydown', 'touchend'].forEach((e) => addEventListener(e, () => { c(); if (aktuell && !spielend) musik(aktuell, true); }, { capture: true }));

/* ---------- Aufnahmen ---------- */
const DATEIEN = ['klick', 'chip', 'chips', 'mischen', 'dran', 'gewinn', 'level', 'rad', 'muenzen', 'kugelrollen']; // vorhandene Aufnahmen (der Rest kommt synthetisch)
const NAME_ZU_DATEI = { gewinnGross: 'gewinngross', kugelFall: 'kugelfall' };
const LAUT = { klick: 0.6, chip: 0.9, chips: 0.8, karte: 0.8, aufdecken: 0.8, mischen: 0.7, dran: 0.6, gewinn: 0.7, gewinngross: 0.75, verloren: 0.6, level: 0.75, rad: 0.5, muenzen: 0.7, kugelfall: 0.9, chipregen: 0.8, nachricht: 0.5 };
const puffer = {};
let geladen = false;
function ladeAufnahmen() {
  if (geladen) return; geladen = true;
  for (const n of DATEIEN) {
    fetch('ton/' + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej)))
      .then((p) => { puffer[n] = p; }).catch(() => { });
  }
}
function spiele(n, { laut = 1, rate = 1, ziel = sfxBus, schleife = false } = {}) {
  const p = puffer[n]; if (!p) return null;
  const s = ctx.createBufferSource(); s.buffer = p; s.loop = schleife; s.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = laut * (LAUT[n] || 0.8);
  s.connect(g); g.connect(ziel); s.start();
  return { s, g };
}

/* ---------- Synthetischer Ersatz ---------- */
function rauschen(dauer) {
  const n = Math.floor(ctx.sampleRate * dauer);
  const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
let rauschPuffer = null;
function rq(dauer, filter, frq, q, laut, t0 = 0) {
  if (!rauschPuffer) rauschPuffer = rauschen(2);
  const s = ctx.createBufferSource(); s.buffer = rauschPuffer;
  const f = ctx.createBiquadFilter(); f.type = filter; f.frequency.value = frq; f.Q.value = q;
  const g = ctx.createGain(); const t = ctx.currentTime + t0;
  g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dauer);
  s.connect(f); f.connect(g); g.connect(sfxBus);
  s.start(t, Math.random() * 1.5, dauer + 0.05);
  return { s, f, g };
}
function osz(typ, frq, dauer, laut, t0 = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); const t = ctx.currentTime + t0;
  o.type = typ; o.frequency.setValueAtTime(frq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dauer + 0.05);
}
const SYNTH = {
  klick() { osz('triangle', 900, 0.06, 0.12); },
  chip() { for (let i = 0; i < 2; i++) { const t = i * 0.03; rq(0.05, 'bandpass', 3200 + Math.random() * 1500, 6, 0.5, t); } },
  chips() { for (let i = 0; i < 7; i++) rq(0.05, 'bandpass', 3000 + Math.random() * 2000, 6, 0.4, i * 0.035 + Math.random() * 0.02); },
  karte() { const x = rq(0.13, 'highpass', 2500, 0.7, 0.35); x.f.frequency.exponentialRampToValueAtTime(6000, ctx.currentTime + 0.12); },
  aufdecken() { rq(0.06, 'bandpass', 4200, 2, 0.4); },
  mischen() { for (let i = 0; i < 14; i++) rq(0.05, 'bandpass', 3500 + Math.random() * 2000, 2, 0.25, i * 0.045); },
  dran() { osz('sine', 880, 0.18, 0.12); osz('sine', 1320, 0.25, 0.08, 0.09); },
  gewinn() { [784, 988, 1175].forEach((f, i) => osz('triangle', f, 0.25, 0.12, i * 0.08)); },
  gewinnGross() { [523, 659, 784, 1047, 1319].forEach((f, i) => osz('triangle', f, 0.4, 0.14, i * 0.09)); SYNTH.chips(); },
  verloren() { osz('sine', 330, 0.25, 0.08); osz('sine', 247, 0.4, 0.08, 0.14); },
  level() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => osz('square', f, 0.18, 0.05, i * 0.1)); },
  rad() { osz('triangle', 1500, 0.03, 0.1); },
  muenzen() { for (let i = 0; i < 16; i++) osz('sine', 1800 + Math.random() * 1600, 0.12, 0.05, i * 0.05); },
  kugelFall() { for (let i = 0; i < 5; i++) rq(0.05, 'bandpass', 2500, 4, 0.5 - i * 0.08, i * (0.12 - i * 0.015)); },
  nachricht() { osz('sine', 1200, 0.08, 0.06); },
};

export function ton(name) {
  if (!an) return;
  try {
    if (!c()) return;
    const datei = NAME_ZU_DATEI[name] || name;
    // kleine Variation, damit oft gespielte Töne nicht mechanisch klingen
    const rate = ['chip', 'karte', 'klick', 'aufdecken', 'rad'].includes(datei) ? 0.94 + Math.random() * 0.12 : 1;
    if (spiele(datei, { rate })) { if (name === 'gewinnGross' && puffer.chipregen) setTimeout(() => spiele('chipregen', { laut: 0.7 }), 250); return; }
    SYNTH[name] && SYNTH[name]();
  } catch (e) { }
}

// Rollende Roulettekugel: Aufnahme in Schleife, Tonhöhe/Lautstärke folgen der Geschwindigkeit
export function kugelRollen() {
  if (!an || !c()) return { tempo() { }, stopp() { } };
  const a = ctx;
  let quelle, gain, filter;
  if (puffer.kugelrollen) {
    const x = spiele('kugelrollen', { laut: 1, schleife: true }); quelle = x.s; gain = x.g;
  } else {
    if (!rauschPuffer) rauschPuffer = rauschen(2);
    quelle = a.createBufferSource(); quelle.buffer = rauschPuffer; quelle.loop = true;
    filter = a.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 3; filter.frequency.value = 1800;
    gain = a.createGain(); quelle.connect(filter); filter.connect(gain); gain.connect(sfxBus); quelle.start();
  }
  gain.gain.value = 0.0001; gain.gain.setTargetAtTime(0.8, a.currentTime, 0.15);
  return {
    tempo(v) {
      if (filter) filter.frequency.setTargetAtTime(500 + v * 1800, a.currentTime, 0.1);
      else quelle.playbackRate.setTargetAtTime(0.55 + v * 0.6, a.currentTime, 0.1);
      gain.gain.setTargetAtTime(0.08 + v * 0.75, a.currentTime, 0.1);
    },
    stopp() { gain.gain.setTargetAtTime(0.0001, a.currentTime, 0.08); setTimeout(() => { try { quelle.stop(); } catch (e) { } }, 500); }
  };
}

/* ---------- Musik je Bereich ---------- */
// Zwei <audio>-Elemente pro Stück wechseln sich ab und werden kurz vor dem Ende übergeblendet, damit die Schleife nicht hörbar springt.
const UEBERBLENDEN = 3.0;
// Noch fehlende Stücke vorübergehend durch vorhandene ersetzen
const MUSIK_DATEI = { lobby: 'lobby', roulette: 'roulette', poker: 'lobby', blackjack: 'roulette' };
let aktuell = null, spielend = null, ambiente = null;
function spur(bereich) {
  const datei = 'musik/' + (MUSIK_DATEI[bereich] || 'lobby') + '.mp3';
  const els = [new Audio(datei), new Audio(datei)];
  const gains = els.map((el) => {
    el.preload = 'auto'; el.crossOrigin = 'anonymous';
    const src = ctx.createMediaElementSource(el); const g = ctx.createGain(); g.gain.value = 0;
    src.connect(g); g.connect(musikBus);
    return g;
  });
  const sp = { bereich, els, gains, idx: 0, laeuft: false, timer: null };
  const pruefen = () => {
    const el = sp.els[sp.idx];
    if (!sp.laeuft || !el.duration) return;
    if (el.duration - el.currentTime < UEBERBLENDEN) {
      const alt = sp.idx; sp.idx = 1 - sp.idx;
      const neu = sp.els[sp.idx]; neu.currentTime = 0; neu.play().catch(() => { });
      sp.gains[sp.idx].gain.setTargetAtTime(1, ctx.currentTime, UEBERBLENDEN / 4);
      sp.gains[alt].gain.setTargetAtTime(0, ctx.currentTime, UEBERBLENDEN / 4);
      setTimeout(() => { if (sp.idx !== alt) sp.els[alt].pause(); }, UEBERBLENDEN * 1000 + 300);
    }
  };
  sp.timer = setInterval(pruefen, 250);
  return sp;
}
const spuren = {};
export function musik(bereich, erzwingen = false) {
  aktuell = bereich;
  if (!ctx || ctx.state !== 'running') return; // wartet auf den ersten Tipper
  if (!musikAn && !erzwingen) return;
  if (spielend && spielend.bereich === bereich && spielend.laeuft) return;
  // altes Stück ausblenden
  if (spielend) {
    const alt = spielend; alt.laeuft = false;
    alt.gains.forEach((g) => g.gain.setTargetAtTime(0, ctx.currentTime, 0.6));
    setTimeout(() => { if (!alt.laeuft) alt.els.forEach((e) => e.pause()); }, 2500);
  }
  const sp = spuren[bereich] || (spuren[bereich] = spur(bereich));
  sp.laeuft = true;
  const el = sp.els[sp.idx];
  el.play().catch(() => { });
  sp.gains[sp.idx].gain.setTargetAtTime(1, ctx.currentTime, 0.8);
  spielend = sp;
  // Casino-Hintergrund an den Tischen ganz leise
  ambienteSetzen(bereich !== 'lobby');
}
function ambienteSetzen(anTisch) {
  if (!puffer.ambiente) return;
  if (anTisch && !ambiente) {
    const x = spiele('ambiente', { laut: 0.0001, schleife: true, ziel: musikBus });
    ambiente = x; x.g.gain.setTargetAtTime(0.35, ctx.currentTime, 1);
  } else if (!anTisch && ambiente) {
    const a = ambiente; ambiente = null;
    a.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.5); setTimeout(() => { try { a.s.stop(); } catch (e) { } }, 2000);
  }
}
// Musik kurz leiser bei großen Momenten (Gewinn, Level)
export function musikDucken(sek = 2.5) {
  if (!musikBus || !musikAn) return;
  const t = ctx.currentTime;
  musikBus.gain.cancelScheduledValues(t);
  musikBus.gain.setTargetAtTime(musikLaut * 0.3, t, 0.08);
  musikBus.gain.setTargetAtTime(musikLaut, t + sek, 0.5);
}
// Im Hintergrund (Tab nicht sichtbar) pausieren
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else ctx.resume();
});
