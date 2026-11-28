// Blackjack-Regeln (6 Decks, Croupier steht auf allen 17, Blackjack zahlt 3:2, Verdoppeln auf zwei beliebigen Karten,
// Teilen bis zu vier Hände, geteilte Asse bekommen je eine Karte, Versicherung zahlt 2:1)
import { rang, farbe, deck, mischen } from './karten.js';

export const DECKS = 6;
export const MAX_HAENDE = 4;

export function neuerSchuh() {
  const s = mischen(deck(DECKS));
  // Schnittkarte: bei ca. 75 % wird neu gemischt
  return { karten: s, schnitt: Math.floor(s.length * 0.25) };
}

export function kartenWert(k) {
  const r = rang(k);
  if (r === 12) return 11;      // Ass
  if (r >= 8) return 10;        // T J Q K
  return r + 2;
}

export function wert(karten) {
  let s = 0, asse = 0;
  for (const k of karten) { const w = kartenWert(k); s += w; if (w === 11) asse++; }
  while (s > 21 && asse) { s -= 10; asse--; }
  return { summe: s, weich: asse > 0 };
}

export function istBlackjack(karten, ausSplit = false) {
  return !ausSplit && karten.length === 2 && wert(karten).summe === 21;
}

export function croupierZieht(karten) {
  return wert(karten).summe < 17;
}

export function kannTeilen(hand, anzahlHaende) {
  if (hand.karten.length !== 2 || anzahlHaende >= MAX_HAENDE) return false;
  if (hand.splitAss) return false;
  return kartenWert(hand.karten[0]) === kartenWert(hand.karten[1]);
}

export function aktionen(hand, anzahlHaende, chips) {
  const w = wert(hand.karten).summe;
  if (hand.fertig || w >= 21) return [];
  const a = ['ziehen', 'stehen'];
  if (hand.karten.length === 2 && !hand.splitAss && chips >= hand.einsatz) a.push('verdoppeln');
  if (kannTeilen(hand, anzahlHaende) && chips >= hand.einsatz) a.push('teilen');
  return a;
}

// Ergebnis einer Hand gegen den Croupier: Rückgabe = ausgezahlter Betrag (inkl. Einsatz)
export function auswerten(hand, croupier) {
  const s = wert(hand.karten).summe;
  const c = wert(croupier).summe;
  const bj = istBlackjack(hand.karten, hand.ausSplit);
  const cbj = istBlackjack(croupier);
  if (s > 21) return { art: 'bust', zahlung: 0 };
  if (bj && !cbj) return { art: 'blackjack', zahlung: Math.floor(hand.einsatz * 2.5) };
  if (cbj && !bj) return { art: 'verloren', zahlung: 0 };
  if (bj && cbj) return { art: 'push', zahlung: hand.einsatz };
  if (c > 21 || s > c) return { art: 'gewonnen', zahlung: hand.einsatz * 2 };
  if (s === c) return { art: 'push', zahlung: hand.einsatz };
  return { art: 'verloren', zahlung: 0 };
}

// Nebenwette "Perfekte Paare" (erste zwei Karten des Spielers)
export function perfektePaare(a, b) {
  if (rang(a) !== rang(b)) return { art: null, faktor: 0 };
  if (farbe(a) === farbe(b)) return { art: 'Perfektes Paar', faktor: 25 };
  const rot = (f) => f === 1 || f === 2;
  if (rot(farbe(a)) === rot(farbe(b))) return { art: 'Farbiges Paar', faktor: 12 };
  return { art: 'Gemischtes Paar', faktor: 6 };
}

// Nebenwette "21+3" (zwei Spielerkarten + offene Croupierkarte als Poker-Hand)
export function einundzwanzigPlusDrei(a, b, c) {
  const r = [rang(a), rang(b), rang(c)].sort((x, y) => x - y);
  const f = [farbe(a), farbe(b), farbe(c)];
  const flush = f[0] === f[1] && f[1] === f[2];
  const drilling = r[0] === r[1] && r[1] === r[2];
  const strasse = (r[0] + 1 === r[1] && r[1] + 1 === r[2]) || (r[0] === 0 && r[1] === 1 && r[2] === 12);
  if (drilling && flush) return { art: 'Gleichfarbiger Drilling', faktor: 100 };
  if (strasse && flush) return { art: 'Straight Flush', faktor: 40 };
  if (drilling) return { art: 'Drilling', faktor: 30 };
  if (strasse) return { art: 'Straße', faktor: 10 };
  if (flush) return { art: 'Flush', faktor: 5 };
  return { art: null, faktor: 0 };
}

// Grundstrategie für Computerspieler (vereinfacht, aber solide)
export function grundstrategie(hand, croupierOffen, erlaubt) {
  const { summe, weich } = wert(hand.karten);
  const c = kartenWert(croupierOffen) === 11 ? 11 : kartenWert(croupierOffen);
  const darf = (x) => erlaubt.includes(x);
  if (darf('teilen')) {
    const p = kartenWert(hand.karten[0]);
    if (p === 11 || p === 8) return 'teilen';
    if (p === 9 && ![7, 10, 11].includes(c)) return 'teilen';
    if ((p === 2 || p === 3 || p === 7) && c <= 7) return 'teilen';
    if (p === 6 && c <= 6) return 'teilen';
  }
  if (weich) {
    if (summe >= 19) return 'stehen';
    if (summe === 18) return c <= 6 && darf('verdoppeln') ? 'verdoppeln' : c <= 8 ? 'stehen' : 'ziehen';
    if (summe >= 15 && c >= 4 && c <= 6 && darf('verdoppeln')) return 'verdoppeln';
    return 'ziehen';
  }
  if (summe >= 17) return 'stehen';
  if (summe >= 13) return c <= 6 ? 'stehen' : 'ziehen';
  if (summe === 12) return c >= 4 && c <= 6 ? 'stehen' : 'ziehen';
  if (summe === 11) return darf('verdoppeln') ? 'verdoppeln' : 'ziehen';
  if (summe === 10) return c <= 9 && darf('verdoppeln') ? 'verdoppeln' : 'ziehen';
  if (summe === 9) return c >= 3 && c <= 6 && darf('verdoppeln') ? 'verdoppeln' : 'ziehen';
  return 'ziehen';
}
