// Alle Tische: Spiel, Einsatzstufe, nötiges Level. Jede Stufe hat mehrere Tische (eigener Durable Object je Tisch).
export const STUFEN = {
  bj: [
    { id: 'a', name: 'Anfänger', min: 100, max: 2000, level: 1 },
    { id: 'b', name: 'Fortgeschritten', min: 1000, max: 20000, level: 4 },
    { id: 'c', name: 'Profi', min: 10000, max: 200000, level: 10 },
    { id: 'd', name: 'VIP', min: 100000, max: 2000000, level: 20 },
  ],
  rl: [
    { id: 'a', name: 'Anfänger', min: 50, max: 2000, level: 1 },
    { id: 'b', name: 'Fortgeschritten', min: 500, max: 20000, level: 4 },
    { id: 'c', name: 'Profi', min: 5000, max: 200000, level: 10 },
    { id: 'd', name: 'VIP', min: 50000, max: 2000000, level: 20 },
  ],
  pk: [
    { id: 'a', name: 'Anfänger', sb: 25, bb: 50, minBuy: 1000, maxBuy: 5000, level: 1 },
    { id: 'b', name: 'Fortgeschritten', sb: 250, bb: 500, minBuy: 10000, maxBuy: 50000, level: 4 },
    { id: 'c', name: 'Profi', sb: 2500, bb: 5000, minBuy: 100000, maxBuy: 500000, level: 10 },
    { id: 'd', name: 'VIP', sb: 25000, bb: 50000, minBuy: 1000000, maxBuy: 5000000, level: 20 },
  ],
};
export const TISCHE_JE_STUFE = 4;
export const PLAETZE = { bj: 5, rl: 6, pk: 6 };
export const NAMEN = { bj: 'Blackjack', rl: 'Roulette', pk: 'Texas Hold\'em' };

export function tischInfo(id) {
  const m = /^(bj|rl|pk)-([a-d])-([1-9])$/.exec(id || '');
  if (!m) return null;
  const stufe = STUFEN[m[1]].find((s) => s.id === m[2]);
  if (!stufe || +m[3] > TISCHE_JE_STUFE) return null;
  return { id, spiel: m[1], stufe, nr: +m[3], plaetze: PLAETZE[m[1]] };
}
