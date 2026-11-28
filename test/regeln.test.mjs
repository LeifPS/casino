import assert from 'node:assert/strict';
import { bewerte, handName, Hand, botEntscheidung, gewinnchance } from '../src/spiele/poker.js';
import { wert, auswerten, perfektePaare, einundzwanzigPlusDrei, grundstrategie, aktionen } from '../src/spiele/blackjack.js';
import { WETTEN, zahlung, KESSEL } from '../src/spiele/roulette.js';

const K = (s) => { const r = '23456789TJQKA'.indexOf(s[0]), f = 'shdc'.indexOf(s[1]); return f * 13 + r; };
const H = (...a) => a.map(K);
// Poker-Bewertung
const t = (karten, name) => assert.equal(handName(bewerte(H(...karten))), name, karten.join(' '));
t(['As','Ks','Qs','Js','Ts','2d','3c'], 'Royal Flush');
t(['5s','4s','3s','2s','As','Kd','Kc'], 'Straight Flush');
t(['9s','9h','9d','9c','2s','3d','4c'], 'Vierling');
t(['9s','9h','9d','2c','2s','3d','4c'], 'Full House');
t(['9s','9h','9d','2c','2s','2d','4c'], 'Full House');
t(['As','9s','7s','4s','2s','3d','Kc'], 'Flush');
t(['As','2d','3c','4h','5s','9d','Kc'], 'Straße');
t(['9s','9h','9d','2c','7s','3d','4c'], 'Drilling');
t(['9s','9h','2d','2c','7s','7d','4c'], 'Zwei Paare');
t(['9s','9h','2d','Jc','7s','3d','4c'], 'Paar');
t(['As','9h','2d','Jc','7s','3d','4c'], 'Höchste Karte');
assert.ok(bewerte(H('As','Ad','Kc','2s','3h')) > bewerte(H('As','Ad','Qc','2s','3h')));
assert.ok(bewerte(H('9s','9h','2d','2c','As')) > bewerte(H('9s','9h','2d','2c','Ks')));
assert.ok(bewerte(H('6s','5h','4d','3c','2s')) > bewerte(H('5s','4h','3d','2c','As')));
// Zwei Paare: drittes Paar darf nicht Kicker überlagern
assert.equal(bewerte(H('Ks','Kh','Qd','Qc','2s','2d','Ac')), bewerte(H('Ks','Kh','Qd','Qc','Ac')));
const eq = gewinnchance(H('As','Ah'), [], 1, 2000); assert.ok(eq > 0.8 && eq < 0.89, 'AA ~85%: ' + eq);

// Poker-Ablauf mit Seitentopf: Chips bleiben erhalten
for (let n = 0; n < 400; n++) {
  const pl = [{ id: 1, stack: 1000 }, null, { id: 2, stack: 300 }, { id: 3, stack: 5000 }, { id: 4, stack: 50 }, null];
  const vorher = pl.reduce((a, s) => a + (s ? s.stack : 0), 0);
  const h = new Hand(pl, n % 6, 25, 50);
  let guard = 0;
  while (!h.fertig && guard++ < 200) {
    const e = botEntscheidung(h, h.dran, { locker: 0.6, aggro: 0.7, bluff: 0.3 });
    h.aktion(h.dran, e.typ, e.auf);
  }
  assert.ok(h.fertig, 'Hand beendet');
  const nachher = pl.reduce((a, s) => a + (s ? s.stack : 0), 0);
  assert.equal(nachher, vorher, 'Chips erhalten');
}
// All-in: wenn höchstens einer noch Chips hat und nichts zahlen muss, wird niemand mehr gefragt
for (let n = 0; n < 500; n++) {
  const pl = [{ id: 1, stack: 1000 }, { id: 2, stack: 5000 }, { id: 3, stack: 3000 }];
  const h = new Hand(pl, n % 3, 25, 50);
  let g = 0;
  while (!h.fertig && g++ < 50) {
    const i = h.dran, o = h.optionen(i);
    const offen = h.imSpiel().filter((j) => !h.p[j].allin);
    assert.ok(!(offen.length <= 1 && o && o.mitgehen === 0), 'Einzelner Spieler darf nach All-in nicht mehr gefragt werden');
    h.aktion(i, g === 1 ? 'allin' : (o.mitgehen > 0 ? 'call' : 'check'));
  }
  assert.ok(h.fertig && h.board.length === 5, 'Board läuft komplett durch');
}
// Heads-up: Button ist Small Blind
{ const pl = [{ id: 1, stack: 1000 }, { id: 2, stack: 1000 }]; const h = new Hand(pl, 0, 10, 20); assert.equal(h.sbPlatz, h.button); assert.equal(h.dran, h.button); }
// Fold gewinnt Blinds
{ const pl = [{ id: 1, stack: 1000 }, { id: 2, stack: 1000 }, { id: 3, stack: 1000 }]; const h = new Hand(pl, 0, 10, 20);
  h.aktion(h.dran, 'fold'); h.aktion(h.dran, 'fold'); assert.ok(h.fertig); assert.equal(pl[h.bbPlatz].stack, 1010); }
// BB darf preflop nach Limp erhöhen
{ const pl = [{ id: 1, stack: 1000 }, { id: 2, stack: 1000 }, { id: 3, stack: 1000 }]; const h = new Hand(pl, 0, 10, 20);
  h.aktion(h.dran, 'call'); h.aktion(h.dran, 'call'); assert.equal(h.dran, h.bbPlatz); assert.ok(h.optionen(h.bbPlatz).erhoehen); assert.ok(h.optionen(h.bbPlatz).checken); h.aktion(h.dran, 'check'); assert.equal(h.strasse, 1); }

// Blackjack
assert.deepEqual(wert(H('As','Kd')), { summe: 21, weich: true });
assert.equal(wert(H('As','Ad','9c')).summe, 21);
assert.equal(wert(H('Ks','Qd','2c')).summe, 22);
assert.equal(auswerten({ karten: H('As','Kd'), einsatz: 100 }, H('9s','8d')).zahlung, 250);
assert.equal(auswerten({ karten: H('As','Kd'), einsatz: 100, ausSplit: true }, H('9s','8d')).zahlung, 200);
assert.equal(auswerten({ karten: H('Ts','8d'), einsatz: 100 }, H('9s','Td')).zahlung, 0);
assert.equal(auswerten({ karten: H('Ts','9d'), einsatz: 100 }, H('9s','Kd')).zahlung, 100);
assert.equal(auswerten({ karten: H('Ts','5d', '3c'), einsatz: 100 }, H('9s','6d', 'Kc')).zahlung, 200);
assert.equal(perfektePaare(K('8s'), K('8s')).faktor, 25);
assert.equal(perfektePaare(K('8h'), K('8d')).faktor, 12);
assert.equal(perfektePaare(K('8h'), K('8c')).faktor, 6);
assert.equal(einundzwanzigPlusDrei(K('8h'), K('9h'), K('Th')).faktor, 40);
assert.equal(einundzwanzigPlusDrei(K('Ah'), K('2c'), K('3h')).faktor, 10);
assert.equal(einundzwanzigPlusDrei(K('Qh'), K('Kc'), K('Ah')).faktor, 10);
assert.equal(grundstrategie({ karten: H('8s','8d') }, K('Th'), ['ziehen','stehen','teilen']), 'teilen');
assert.deepEqual(aktionen({ karten: H('Ts','Kd'), einsatz: 10 }, 1, 100).includes('teilen'), true);

// Roulette
assert.equal(KESSEL.length, 37); assert.equal(new Set(KESSEL).size, 37);
assert.equal(zahlung('z:17', 10, 17), 360);
assert.equal(zahlung('rot', 10, 0), 0);
assert.equal(zahlung('k:1', 10, 34), 30);
assert.equal(zahlung('e:0', 10, 3), 90);
assert.ok(WETTEN['h:2-5'] && WETTEN['e:32'] && !WETTEN['e:33']);
// Hausvorteil jeder Wette = 1/37
for (const k in WETTEN) { let s = 0; for (let n = 0; n <= 36; n++) s += zahlung(k, 1, n); assert.ok(Math.abs(s / 37 - 36 / 37) < 1e-9, k); }
console.log('Regeln OK');
