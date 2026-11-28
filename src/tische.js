// Alle Tische: Spiel, Einsatzstufe, nötiges Level. Jede Stufe hat mehrere Tische (eigener Durable Object je Tisch).
export const STUFEN = {
  bj: [
    { id: 'a', name: 'Anfänger', min: 100, max: 2000, level: 1 },
    { id: 'b', name: 'Fortgeschritten', min: 1000, max: 20000, level: 4 },
    { id: 'c', name: 'Profi', min: 10000, max: 200000, level: 10 },
    { id: 'd', name: 'VIP', min: 100000, max: 2000000, level: 20 },
    { id: 'e', name: 'Diamant', min: 1000000, max: 20000000, level: 30 },
    { id: 'f', name: 'Legende', min: 10000000, max: 200000000, level: 40 },
  ],
  rl: [
    { id: 'a', name: 'Anfänger', min: 50, max: 2000, level: 1 },
    { id: 'b', name: 'Fortgeschritten', min: 500, max: 20000, level: 4 },
    { id: 'c', name: 'Profi', min: 5000, max: 200000, level: 10 },
    { id: 'd', name: 'VIP', min: 50000, max: 2000000, level: 20 },
    { id: 'e', name: 'Diamant', min: 500000, max: 20000000, level: 30 },
    { id: 'f', name: 'Legende', min: 5000000, max: 200000000, level: 40 },
  ],
  pk: [
    { id: 'a', name: 'Anfänger', sb: 25, bb: 50, minBuy: 1000, maxBuy: 5000, level: 1 },
    { id: 'b', name: 'Fortgeschritten', sb: 250, bb: 500, minBuy: 10000, maxBuy: 50000, level: 4 },
    { id: 'c', name: 'Profi', sb: 2500, bb: 5000, minBuy: 100000, maxBuy: 500000, level: 10 },
    { id: 'd', name: 'VIP', sb: 25000, bb: 50000, minBuy: 1000000, maxBuy: 5000000, level: 20 },
    { id: 'e', name: 'Diamant', sb: 250000, bb: 500000, minBuy: 10000000, maxBuy: 50000000, level: 30 },
    { id: 'f', name: 'Legende', sb: 2500000, bb: 5000000, minBuy: 100000000, maxBuy: 500000000, level: 40 },
  ],
};
export const TISCHE_JE_STUFE = 4;
// Wer an einen Tisch will, braucht nur genug Chips: Poker den Mindest-Buy-in, Blackjack/Roulette den Mindesteinsatz
export function mindestChips(spiel, stufe) { return spiel === 'pk' ? stufe.minBuy : stufe.min; }
export const PLAETZE = { bj: 5, rl: 6, pk: 6 };
export const NAMEN = { bj: 'Blackjack', rl: 'Roulette', pk: 'Texas Hold\'em' };

// Private Freundestische: "<spiel>-<stufe>-p<CODE>", ohne Mitspieler vom Casino
export const CODE_ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function tischInfo(id) {
  const p = /^(bj|rl|pk)-([a-f])-p([A-HJ-NP-Z2-9]{5})$/.exec(id || '');
  if (p) {
    const stufe = STUFEN[p[1]].find((s) => s.id === p[2]);
    return stufe ? { id, spiel: p[1], stufe, nr: 'Privat', code: p[3], privat: true, plaetze: PLAETZE[p[1]] } : null;
  }
  const m = /^(bj|rl|pk)-([a-f])-([1-9])$/.exec(id || '');
  if (!m) return null;
  const stufe = STUFEN[m[1]].find((s) => s.id === m[2]);
  if (!stufe || +m[3] > TISCHE_JE_STUFE) return null;
  return { id, spiel: m[1], stufe, nr: +m[3], plaetze: PLAETZE[m[1]] };
}
