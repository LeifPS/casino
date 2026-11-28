// Texturen aus Canvas: Filzdrucke (Poker, Blackjack, Roulette), Karten, Chips, Zahlenring des Kessels
import { THREE } from './szene.js';
import { KESSEL, ROT } from '../src/spiele/roulette.js';
import { kurz } from './ui.js';
import { farbeZeichnen } from './zeichen.js';

function textur(c, srgb = true) {
  const t = new THREE.CanvasTexture(c); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

// LGH-Logo als Druck auf dem Filz (wird nachgeladen, dann die Textur aktualisiert)
let logoBild = null;
function logoAufFilz(g, t, x, y, hoehe, alpha = 0.16) {
  if (!logoBild) logoBild = new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = '/bilder/lgh-weiss.svg'; });
  logoBild.then((im) => {
    if (!im) return;
    const b = hoehe * (1122 / 1283);
    g.save(); g.globalAlpha = alpha; g.drawImage(im, x - b / 2, y - hoehe / 2, b, hoehe); g.restore();
    t.needsUpdate = true;
  });
}
function filzGrund(g, w, h, f1 = '#2f7fc1', f2 = '#1b5a98') {
  const gr = g.createRadialGradient(w / 2, h * .45, h * .1, w / 2, h / 2, w * .62);
  gr.addColorStop(0, f1); gr.addColorStop(1, f2);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // feine Filzstruktur
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
}

/* ---------- Poker ---------- */
export const POKER_FILZ = { minx: -1.075, maxx: 1.075, miny: -0.505, maxy: 0.5045 };
export function pokerFilz(blinds) {
  const W = 2048, H = Math.round(W * (POKER_FILZ.maxy - POKER_FILZ.miny) / (POKER_FILZ.maxx - POKER_FILZ.minx));
  const [c, g] = canvas(W, H);
  filzGrund(g, W, H, '#3687c9', '#1d5f9e');
  g.save(); g.translate(W / 2, H / 2 + 40);
  g.font = '700 46px BC'; g.fillStyle = 'rgba(255,255,255,.14)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('TEXAS HOLD\'EM · BLINDS ' + kurz(blinds[0]) + ' / ' + kurz(blinds[1]), 0, 150);
  g.restore();
  // Linie um den Kartenbereich
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 5;
  rundRechteck(g, W / 2 - 420, H / 2 - 150, 840, 240, 40); g.stroke();
  const t = textur(c);
  logoAufFilz(g, t, W / 2, H / 2 + 20, 250, 0.13);
  return t;
}

/* ---------- Blackjack ---------- */
export const BJ_FILZ = { minx: -1.0144, maxx: 1.0144, miny: -0.4, maxy: 0.5134 };
export const BJ_C = { x: 0, y: 0.62 };
export const BJ_WINKEL = [330, 300, 270, 240, 210]; // Platz 0 rechts (aus Sicht der Spieler)
export function bjPunkt(platz, r, dw = 0) {
  const a = (BJ_WINKEL[platz] + dw) * Math.PI / 180;
  return { x: BJ_C.x + Math.cos(a) * r, y: BJ_C.y + Math.sin(a) * r };
}
export function bjFilz(stufe) {
  const F = BJ_FILZ, W = 2048, H = Math.round(W * (F.maxy - F.miny) / (F.maxx - F.minx));
  const [c, g] = canvas(W, H);
  const px = (x, y) => [(x - F.minx) / (F.maxx - F.minx) * W, (F.maxy - y) / (F.maxy - F.miny) * H];
  const s = W / (F.maxx - F.minx);
  filzGrund(g, W, H, '#2f86cf', '#1a5c9f');
  const [cx, cy] = px(BJ_C.x, BJ_C.y);
  // Bogenschriften
  const bogen = (text, r, groesse, farbe, gewicht = '800 italic') => {
    g.save(); g.translate(cx, cy); g.font = `${gewicht} ${groesse}px BC`; g.fillStyle = farbe; g.textAlign = 'center'; g.textBaseline = 'middle';
    const R = r * s; const breite = g.measureText(text).width; const winkel = breite / R;
    let a = Math.PI / 2 + winkel / 2;
    for (const ch of text) {
      const cw = g.measureText(ch).width; a -= cw / R / 2;
      g.save(); g.rotate(a); g.translate(R, 0); g.rotate(-Math.PI / 2); g.fillText(ch, 0, 0); g.restore();
      a -= cw / R / 2;
    }
    g.restore();
  };
  // Versicherungsband
  g.save(); g.translate(cx, cy); g.strokeStyle = 'rgba(255,214,90,.75)'; g.lineWidth = 4;
  for (const r of [0.6, 0.69]) { g.beginPath(); g.arc(0, 0, r * s, Math.PI * .22, Math.PI * .78); g.stroke(); }
  g.restore();
  bogen('VERSICHERUNG ZAHLT 2 ZU 1', 0.645, 44, '#ffd65a');
  bogen('BLACKJACK ZAHLT 3 ZU 2', 0.52, 62, '#ffd65a');
  bogen('Croupier zieht bis 16 und steht ab 17', 0.45, 36, 'rgba(255,255,255,.85)', '600');
  // Setzfelder
  for (let p = 0; p < 5; p++) {
    const kreis = (r, dw, rad, text, farbe) => {
      const q = bjPunkt(p, r, dw); const [x, y] = px(q.x, q.y);
      g.strokeStyle = farbe; g.lineWidth = 5; g.beginPath(); g.arc(x, y, rad * s, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.08)'; g.fill();
      g.save(); g.translate(x, y); g.rotate((BJ_WINKEL[p] + 90) * Math.PI / 180 * -1 + Math.PI); g.rotate(Math.PI);
      g.fillStyle = farbe; g.font = `700 ${Math.round(rad * s * .42)}px BC`; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (text) g.fillText(text, 0, 0); g.restore();
    };
    kreis(0.8, 0, 0.062, '', 'rgba(255,255,255,.85)');
    kreis(0.93, -7.5, 0.04, 'PAARE', 'rgba(255,214,90,.9)');
    kreis(0.93, 7.5, 0.04, '21+3', 'rgba(255,214,90,.9)');
  }
  // Einsatzschild als Druck
  const [lx, ly] = px(0, 0.03);
  g.fillStyle = 'rgba(255,255,255,.14)'; g.font = '700 40px BC'; g.textAlign = 'center';
  g.fillText('EINSATZ ' + kurz(stufe.min) + ' – ' + kurz(stufe.max), lx, ly + 360);
  const t = textur(c);
  logoAufFilz(g, t, lx, ly + 190, 190, 0.14);
  return t;
}

/* ---------- Roulette-Tableau ---------- */
export const RL_FILZ = { minx: -1.16, maxx: 1.16, miny: -0.5, maxy: 0.5 };
export const RL = { x0: -0.02, cw: 0.0835, ch: 0.122 };  // x0 = linke Kante der Zahlenfelder
RL.oben = 3 * RL.ch / 2 + 0.75 * RL.ch / 2 + 0.04; // y der oberen Kante (etwas nach oben versetzt)
export function rlZuWelt(u, v) { return { x: RL.x0 + u * RL.cw, y: RL.oben - v * RL.ch }; }
export function rlAusWelt(x, y) { return { u: (x - RL.x0) / RL.cw, v: (RL.oben - y) / RL.ch }; }
const zahlAt = (c, r) => 3 * c + (3 - r);
// Wettfeld an einem Punkt des Tableaus (u = Spalten, v = Zeilen ab oben)
export function rlFeld(u, v) {
  const e = 0.24;
  if (v < -0.1 || v > 4.6 || u < -1.05 || u > 13.05) return null;
  if (u < 0 && v <= 3) { // Null
    if (u > -e && v >= 0) { const r = Math.floor(v), fv = v - r; if (fv < e && r > 0) return r === 1 ? 't:0-2-3' : 't:0-1-2'; if (fv > 1 - e && r < 2) return r === 0 ? 't:0-2-3' : 't:0-1-2'; return 'h:0-' + (3 - Math.min(2, r)); }
    return 'z:0';
  }
  if (u >= 12 && v < 3) return 'k:' + (3 - Math.min(2, Math.floor(v)));
  if (v >= 3.14 && v < 3.89 && u >= 0 && u < 12) return 'd:' + (1 + Math.floor(u / 4));
  if (v >= 3.89 && u >= 0 && u < 12) return ['manque', 'gerade', 'rot', 'schwarz', 'ungerade', 'passe'][Math.floor(u / 2)];
  if (u < 0 || u >= 12) return null;
  const c = Math.floor(u), fu = u - c;
  if (v >= 2.8 && v < 3.14) { // Außenkante: Transversale / Sixain
    if (fu > 1 - e && c < 11) return 'l:' + (3 * c + 1);
    if (fu < e && c > 0) return 'l:' + (3 * (c - 1) + 1);
    return 's:' + (3 * c + 1);
  }
  const r = Math.min(2, Math.floor(v)), fv = v - r;
  const links = fu < e && c > 0, rechts = fu > 1 - e && c < 11, obenK = fv < e && r > 0, untenK = fv > 1 - e && r < 2;
  const n = zahlAt(c, r);
  if ((links || rechts) && (obenK || untenK)) {
    const cc = links ? c - 1 : c, rr = obenK ? r - 1 : r; // linke obere Zelle des Carrés
    const a = zahlAt(cc, rr + 1); return 'e:' + a;     // kleinste Zahl = unten links
  }
  if (links) return 'h:' + (n - 3) + '-' + n;
  if (rechts) return 'h:' + n + '-' + (n + 3);
  if (obenK) return 'h:' + n + '-' + (n + 1);
  if (untenK) return 'h:' + (n - 1) + '-' + n;
  return 'z:' + n;
}
// Mittelpunkt eines Wettfelds (für die Chips)
export function rlPunkt(k) {
  const zelle = (n) => { const c = Math.floor((n - 1) / 3), r = 3 - ((n - 1) % 3 + 1); return { u: c + .5, v: r + .5 }; };
  let p;
  const [art, rest] = k.includes(':') ? k.split(':') : [k, ''];
  const nums = rest.split('-').map(Number);
  if (art === 'z') p = nums[0] === 0 ? { u: -.5, v: 1.5 } : zelle(nums[0]);
  else if (art === 'h') {
    if (nums[0] === 0) { const z = zelle(nums[1]); p = { u: 0, v: z.v }; }
    else { const a = zelle(nums[0]), b = zelle(nums[1]); p = { u: (a.u + b.u) / 2, v: (a.v + b.v) / 2 }; }
  }
  else if (art === 't') p = { u: 0, v: nums[2] === 2 ? 2 : 1 };
  else if (art === 's') p = { u: zelle(nums[0]).u, v: 3 };
  else if (art === 'l') p = { u: zelle(nums[0]).u + .5, v: 3 };
  else if (art === 'e') { if (nums[0] === 0) p = { u: 0, v: 3 }; else { const a = zelle(nums[0]); p = { u: a.u + .5, v: a.v - .5 }; } }
  else if (art === 'k') p = { u: 12.5, v: 3 - nums[0] + .5 };
  else if (art === 'd') p = { u: nums[0] * 4 - 2, v: 3.14 + .375 };
  else { const i = ['manque', 'gerade', 'rot', 'schwarz', 'ungerade', 'passe'].indexOf(k); p = { u: i * 2 + 1, v: 3.89 + .37 }; }
  return rlZuWelt(p.u, p.v);
}
export function rlFilz(stufe) {
  const F = RL_FILZ, W = 2560, H = Math.round(W * (F.maxy - F.miny) / (F.maxx - F.minx));
  const [c, g] = canvas(W, H);
  const s = W / (F.maxx - F.minx);
  const px = (x, y) => [(x - F.minx) * s, (F.maxy - y) * s];
  filzGrund(g, W, H, '#2f86cf', '#1a5c9f');
  const P = (u, v) => { const w = rlZuWelt(u, v); return px(w.x, w.y); };
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.9)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const rechteck = (u0, v0, u1, v1, fuell) => {
    const [x0, y0] = P(u0, v0), [x1, y1] = P(u1, v1);
    if (fuell) { g.fillStyle = fuell; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    return [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0];
  };
  // Null (spitz zulaufend)
  {
    const [a1, b1] = P(0, 0), [a2, b2] = P(0, 3), [a0, b0] = P(-1, 1.5), [a3, b3] = P(-.55, 0), [a4, b4] = P(-.55, 3);
    g.beginPath(); g.moveTo(a1, b1); g.lineTo(a3, b3); g.lineTo(a0, b0); g.lineTo(a4, b4); g.lineTo(a2, b2); g.closePath();
    g.fillStyle = 'rgba(40,170,70,.55)'; g.fill(); g.stroke();
    const [mx, my] = P(-.42, 1.5);
    g.fillStyle = '#fff'; g.font = '800 76px BC'; g.fillText('0', mx, my + 3);
  }
  for (let col = 0; col < 12; col++) for (let r = 0; r < 3; r++) {
    const n = zahlAt(col, r);
    const [x, y, w, h] = rechteck(col, r, col + 1, r + 1, null);
    g.fillStyle = ROT.has(n) ? '#c62a24' : '#151515';
    rundRechteck(g, x - w * .4, y - h * .3, w * .8, h * .6, 14); g.fill();
    g.fillStyle = '#fff'; g.font = '800 64px BC'; g.fillText(String(n), x, y + 3);
  }
  for (let r = 0; r < 3; r++) { const [x, y] = rechteck(12, r, 13, r + 1); g.fillStyle = '#fff'; g.font = '700 46px BC'; g.fillText('2:1', x, y); }
  ['1. DUTZEND', '2. DUTZEND', '3. DUTZEND'].forEach((t, i) => { const [x, y] = rechteck(i * 4, 3.14, i * 4 + 4, 3.89); g.fillStyle = '#fff'; g.font = '700 50px BC'; g.fillText(t, x, y); });
  ['1 – 18', 'GERADE', '', '', 'UNGERADE', '19 – 36'].forEach((t, i) => {
    const [x, y, w, h] = rechteck(i * 2, 3.89, i * 2 + 2, 4.64);
    g.fillStyle = '#fff'; g.font = '700 50px BC';
    if (t) g.fillText(t, x, y);
    else { g.fillStyle = i === 2 ? '#c62a24' : '#151515'; g.beginPath(); g.moveTo(x - w * .32, y); g.lineTo(x, y - h * .33); g.lineTo(x + w * .32, y); g.lineTo(x, y + h * .33); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.stroke(); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.9)'; }
  });
  // Limits
  const [lx, ly] = P(6, 4.64);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '600 40px BC'; g.fillText('MIN ' + kurz(stufe.min) + '  ·  MAX ' + kurz(stufe.max) + ' JE FELD', lx, ly + 52);
  return textur(c);
}

/* ---------- Kessel: Zahlen und Fächer ---------- */
export function kesselTexturen() {
  const N = 37;
  const [c1, g1] = canvas(4096, 128);
  const seg = 4096 / N;
  for (let k = 0; k < N; k++) {
    const n = KESSEL[k];
    g1.fillStyle = n === 0 ? '#1d8a2e' : ROT.has(n) ? '#c0221c' : '#141414';
    g1.fillRect(k * seg, 0, seg + 1, 128);
    g1.save(); g1.translate(k * seg + seg / 2, 64); g1.rotate(Math.PI / 2);
    g1.fillStyle = '#fff'; g1.font = '800 64px BC'; g1.textAlign = 'center'; g1.textBaseline = 'middle';
    g1.fillText(String(n), 0, 2); g1.restore();
    g1.fillStyle = '#d9a441'; g1.fillRect(k * seg - 2, 0, 4, 128);
  }
  const [c2, g2] = canvas(2048, 64);
  const seg2 = 2048 / N;
  for (let k = 0; k < N; k++) {
    const n = KESSEL[k];
    g2.fillStyle = n === 0 ? '#178a2a' : ROT.has(n) ? '#a31a15' : '#101010';
    g2.fillRect(k * seg2, 0, seg2 + 1, 64);
  }
  const t1 = textur(c1), t2 = textur(c2);
  t1.wrapS = t2.wrapS = THREE.RepeatWrapping;
  return { zahlen: t1, faecher: t2 };
}

/* ---------- Karten ---------- */
// Vorderseiten aus public/karten/<k>.webp (k = farbe*13 + rang; Vektorkarten "SVG-cards 1.3"), Rückseite im LGH-Look
const kartenCache = {};
const kartenBilder = {};
const KW = 400, KH = 580;
function kartenBild(k) {
  const n = k < 0 ? 'rueckseite' : k;
  if (!kartenBilder[n]) kartenBilder[n] = new Promise((ok) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => ok(im); im.onerror = () => ok(null);
    im.src = `/karten/${n}.webp`;
  });
  return kartenBilder[n];
}
export function kartenVorladen() {
  return Promise.all([kartenBild(-1), document.fonts ? document.fonts.load('800 150px BC').catch(() => { }) : null]);
}
// Vorderseite schlicht wie bei Pokerist: großer Wert oben links, darunter die Farbe, großes Farbsymbol unten rechts
const RANG_TEXT = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
function vorderseite(g, k) {
  const f = (k / 13) | 0, r = k % 13, rot = f === 1 || f === 2;
  const farbe = rot ? '#d81f2a' : '#16181d';
  const gr = g.createLinearGradient(0, 0, 0, KH); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#eef0f3');
  g.fillStyle = gr; g.fillRect(0, 0, KW, KH);
  const t = RANG_TEXT[r];
  g.fillStyle = farbe; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `800 ${t.length > 1 ? 150 : 172}px BC`;
  g.fillText(t, 104, 178);
  farbeZeichnen(g, f, 104, 252, 104, farbe);
  farbeZeichnen(g, f, 262, 420, 250, farbe);
}
export function kartenTextur(k) {
  if (k < 0) k = -1;
  if (kartenCache[k]) return kartenCache[k];
  const [c, g] = canvas(KW, KH);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, KW, KH);
  const t = textur(c);
  t.anisotropy = 8; t.generateMipmaps = true;
  const rand = () => { g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; rundRechteck(g, 1.5, 1.5, KW - 3, KH - 3, 22); g.stroke(); t.needsUpdate = true; };
  if (k < 0) kartenBild(-1).then((im) => { if (im) g.drawImage(im, 0, 0, KW, KH); rand(); });
  else (document.fonts ? document.fonts.load('800 150px BC').catch(() => { }) : Promise.resolve()).then(() => { vorderseite(g, k); rand(); });
  kartenCache[k] = t;
  return t;
}
export const kartenUrl = (k) => `/karten/${k < 0 ? 'rueckseite' : k}.webp`;

/* ---------- Chips ---------- */
export const CHIP_WERTE = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000, 25000000, 50000000, 100000000];
const CHIP_FARBEN = ['#5f6b78', '#12963f', '#ec7600', '#1b1b1b', '#e0267f', '#7024c8', '#eaa800', '#0896b6', '#d6141d', '#178a33', '#1a56c9', '#f45f00', '#c4101a', '#0f8a3b', '#1446b5', '#e85500', '#6514a0', '#111', '#b8860b', '#0a7d7d', '#8b1a4a', '#2b2b2b'];
export function chipFarbe(w) { const i = CHIP_WERTE.indexOf(w); return CHIP_FARBEN[i < 0 ? 0 : i]; }
const chipCache = {};
// Passt zum Blender-Modell: Mittel-Inlay bis 0.60 R, Goldlippe, Rille, Außenring mit 6 Kanten-Einlagen (je 20°, mittig bei 0°, 60°, ...)
function hell(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = (x) => Math.max(0, Math.min(255, Math.round(f > 0 ? x + (255 - x) * f : x * (1 + f))));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
function koernung(g, w, h, staerke = 0.06) {
  const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const n = (Math.random() - 0.5) * 255 * staerke; a[i] += n; a[i + 1] += n; a[i + 2] += n; }
  g.putImageData(d, 0, 0);
}
export function chipTexturen(wert) {
  if (chipCache[wert]) return chipCache[wert];
  const f = chipFarbe(wert), dunkel = f === '#1b1b1b' || f === '#111';
  const ein = dunkel ? '#e9e4d6' : '#f7f4ea';
  const S = 512, M = S / 2, R = S / 2;
  const [c, g] = canvas(S, S);
  // Schlichtes Design nach echtem Poker-Chip: Grundfarbe, 6 weiße Kanten-Einlagen mit zwei Strichen,
  // weißer Ring, Mitte in Chipfarbe mit feinem Linienkranz, Wert zweimal (gegenüber) und die vier Farben
  g.fillStyle = f; g.fillRect(0, 0, S, S);
  // 8 schmale, schlichte Einlagen am Rand
  for (let k = 0; k < 8; k++) {
    const m = k * Math.PI / 4, w = Math.PI / 30;
    g.beginPath(); g.arc(M, M, R * 1.02, m - w, m + w); g.arc(M, M, R * 0.74, m + w, m - w, true); g.closePath();
    g.fillStyle = ein; g.fill();
  }
  // weißer Ring (Rille und Lippe des Modells)
  g.beginPath(); g.arc(M, M, R * 0.695, 0, Math.PI * 2); g.arc(M, M, R * 0.6, 0, Math.PI * 2, true); g.fillStyle = ein; g.fill('evenodd');
  // Mitte in Chipfarbe, feine helle Linie mit kleinen Zacken
  g.beginPath(); g.arc(M, M, R * 0.6, 0, Math.PI * 2); g.fillStyle = f; g.fill();
  const linie = dunkel ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.85)';
  g.strokeStyle = linie; g.lineWidth = 3;
  g.beginPath(); g.arc(M, M, R * 0.52, 0, Math.PI * 2); g.stroke();
  g.save(); g.translate(M, M);
  for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.beginPath(); g.moveTo(-7, -R * 0.52); g.lineTo(0, -R * 0.56); g.lineTo(7, -R * 0.52); g.stroke(); }
  g.restore();
  // vier Farben im Kreuz
  const fs = 46, d = R * 0.15;
  farbeZeichnen(g, 0, M - d, M - d, fs, '#ffffff');
  farbeZeichnen(g, 1, M + d, M - d, fs, dunkel ? '#e53935' : '#ffffff');
  farbeZeichnen(g, 2, M - d, M + d, fs, dunkel ? '#e53935' : '#ffffff');
  farbeZeichnen(g, 3, M + d, M + d, fs, '#ffffff');
  // Wert zweimal, links und rechts (rechts um 180° gedreht)
  const t = kurz(wert);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${t.length > 4 ? 40 : t.length > 3 ? 46 : 54}px BC`;
  for (const [x, rot] of [[M - R * 0.385, Math.PI / 2], [M + R * 0.385, -Math.PI / 2]]) {
    g.save(); g.translate(x, M); g.rotate(rot); g.fillText(t, 0, 2); g.restore();
  }
  koernung(g, S, S, 0.05);
  // Rand: u = Winkel/360°, Einlagen bei u = k/6
  const RW = 1024, RH = 64;
  const [c2, g2] = canvas(RW, RH);
  g2.fillStyle = f; g2.fillRect(0, 0, RW, RH);
  for (let k = 0; k <= 8; k++) {
    const x = k / 8 * RW, w = RW / 30;
    g2.fillStyle = ein; g2.fillRect(x - w / 2, 0, w, RH);
  }
  // feine Rillen quer und weiche Schattierung oben/unten
  for (let x = 0; x < RW; x += 6) { g2.fillStyle = 'rgba(0,0,0,.07)'; g2.fillRect(x, 0, 2, RH); }
  const sg = g2.createLinearGradient(0, 0, 0, RH); sg.addColorStop(0, 'rgba(255,255,255,.18)'); sg.addColorStop(.25, 'rgba(255,255,255,0)'); sg.addColorStop(.75, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.2)');
  g2.fillStyle = sg; g2.fillRect(0, 0, RW, RH);
  koernung(g2, RW, RH, 0.05);
  const r = { flaeche: textur(c), rand: textur(c2) };
  r.flaeche.anisotropy = 8; r.rand.anisotropy = 8;
  r.rand.wrapS = THREE.RepeatWrapping;
  chipCache[wert] = r;
  return r;
}
// Chips für einen Betrag (gierig, größte zuerst)
export function chipsFuer(betrag, max = 24) {
  const l = []; let rest = Math.round(betrag);
  for (let i = CHIP_WERTE.length - 1; i >= 0 && l.length < max; i--) {
    while (rest >= CHIP_WERTE[i] && l.length < max) { l.push(CHIP_WERTE[i]); rest -= CHIP_WERTE[i]; }
  }
  if (rest > 0 && !l.length) l.push(CHIP_WERTE[0]);
  return l;
}
// Spieler-Stack: viele Chips in kleineren Werten (größter Wert etwa ein Zwölftel des Stacks), damit echte Türme entstehen
export function chipsStack(betrag, max = 22) {
  const grenze = Math.max(CHIP_WERTE[0], betrag / 12);
  const l = []; let rest = Math.round(betrag);
  for (let i = CHIP_WERTE.length - 1; i >= 0 && l.length < max; i--) {
    if (CHIP_WERTE[i] > grenze) continue;
    while (rest >= CHIP_WERTE[i] && l.length < max) { l.push(CHIP_WERTE[i]); rest -= CHIP_WERTE[i]; }
  }
  if (!l.length && betrag > 0) l.push(CHIP_WERTE[0]);
  return l;
}
// Chip als kleines Bild für die Chipleiste
export function chipBild(wert, px = 116) {
  const [c, g] = canvas(px, px);
  const t = chipTexturen(wert).flaeche.image;
  g.save(); g.beginPath(); g.arc(px / 2, px / 2, px / 2 - 2, 0, Math.PI * 2); g.clip(); g.drawImage(t, 0, 0, px, px); g.restore();
  const gr = g.createRadialGradient(px * .35, px * .3, 2, px / 2, px / 2, px / 2);
  gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(.6, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.3)');
  g.fillStyle = gr; g.beginPath(); g.arc(px / 2, px / 2, px / 2 - 2, 0, Math.PI * 2); g.fill();
  return c;
}

function rundRechteck(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
