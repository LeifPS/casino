// Europäisches Roulette (eine Null). Wetten haben feste Schlüssel, Server und Client erzeugen dieselbe Liste.
import { zufallInt } from './karten.js';

export const KESSEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const ROT = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export function farbeVon(n) { return n === 0 ? 'gruen' : ROT.has(n) ? 'rot' : 'schwarz'; }

function bauen() {
  const w = {};
  const add = (k, zahlen, quote, name) => { w[k] = { zahlen, quote, name }; };
  for (let n = 0; n <= 36; n++) add('z:' + n, [n], 35, 'Plein ' + n);
  for (let n = 1; n <= 36; n++) {
    if (n % 3 !== 0) add('h:' + n + '-' + (n + 1), [n, n + 1], 17, 'Cheval ' + n + '/' + (n + 1));
    if (n <= 33) add('h:' + n + '-' + (n + 3), [n, n + 3], 17, 'Cheval ' + n + '/' + (n + 3));
  }
  for (const n of [1, 2, 3]) add('h:0-' + n, [0, n], 17, 'Cheval 0/' + n);
  for (let n = 1; n <= 34; n += 3) add('s:' + n, [n, n + 1, n + 2], 11, 'Transversale ' + n + '–' + (n + 2));
  add('t:0-1-2', [0, 1, 2], 11, 'Dreier 0/1/2');
  add('t:0-2-3', [0, 2, 3], 11, 'Dreier 0/2/3');
  for (let n = 1; n <= 32; n++) if (n % 3 !== 0) add('e:' + n, [n, n + 1, n + 3, n + 4], 8, 'Carré ' + n + '/' + (n + 4));
  add('e:0', [0, 1, 2, 3], 8, 'Die ersten Vier');
  for (let n = 1; n <= 31; n += 3) add('l:' + n, [n, n + 1, n + 2, n + 3, n + 4, n + 5], 5, 'Sixain ' + n + '–' + (n + 5));
  const bereich = (a, b, f = () => true) => { const r = []; for (let n = a; n <= b; n++) if (f(n)) r.push(n); return r; };
  for (const k of [1, 2, 3]) add('k:' + k, bereich(1, 36, (n) => (n - 1) % 3 === k - 1), 2, k + '. Kolonne');
  for (const d of [1, 2, 3]) add('d:' + d, bereich(d * 12 - 11, d * 12), 2, d + '. Dutzend');
  add('rot', bereich(1, 36, (n) => ROT.has(n)), 1, 'Rot');
  add('schwarz', bereich(1, 36, (n) => !ROT.has(n)), 1, 'Schwarz');
  add('gerade', bereich(1, 36, (n) => n % 2 === 0), 1, 'Gerade');
  add('ungerade', bereich(1, 36, (n) => n % 2 === 1), 1, 'Ungerade');
  add('manque', bereich(1, 18), 1, '1–18');
  add('passe', bereich(19, 36), 1, '19–36');
  return w;
}
export const WETTEN = bauen();

export function drehen() { return zufallInt(37); }

// Zahlung für eine Wette (inkl. Einsatz), 0 bei Verlust
export function zahlung(schluessel, einsatz, ergebnis) {
  const w = WETTEN[schluessel];
  if (!w || !w.zahlen.includes(ergebnis)) return 0;
  return einsatz * (w.quote + 1);
}

// Zufällige Wetten für Computerspieler, passend zu Mindest-/Höchsteinsatz
export function botWetten(min, max, stil) {
  const liste = [];
  const anzahl = 1 + zufallInt(stil === 'wild' ? 6 : 3);
  const chips = [min, min * 2, min * 5, min * 10].filter((c) => c <= max);
  const einfach = ['rot', 'schwarz', 'gerade', 'ungerade', 'manque', 'passe', 'd:1', 'd:2', 'd:3', 'k:1', 'k:2', 'k:3'];
  const keys = Object.keys(WETTEN);
  for (let i = 0; i < anzahl; i++) {
    const k = stil === 'vorsichtig' || zufallInt(3) === 0 ? einfach[zufallInt(einfach.length)] : keys[zufallInt(keys.length)];
    liste.push({ k, b: chips[zufallInt(chips.length)] });
  }
  return liste;
}
