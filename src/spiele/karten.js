// Karten: Zahl 0..51, Rang = k % 13 (0 = Zwei … 12 = Ass), Farbe = k / 13 | 0 (0 Pik, 1 Herz, 2 Karo, 3 Kreuz)
export const RANG = '23456789TJQKA';
export const FARBE = 'shdc';

export function rang(k) { return k % 13; }
export function farbe(k) { return (k / 13) | 0; }
export function name(k) { return RANG[rang(k)] + FARBE[farbe(k)]; }

// Zufall: crypto, falls vorhanden (Worker und Browser), sonst Math.random (nur Tests)
export function zufall() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296;
  }
  return Math.random();
}
export function zufallInt(n) { return Math.floor(zufall() * n); }

export function mischen(a, rnd = zufall) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

export function deck(anzahl = 1) {
  const d = [];
  for (let n = 0; n < anzahl; n++) for (let k = 0; k < 52; k++) d.push(k);
  return d;
}
