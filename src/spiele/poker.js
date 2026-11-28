// Texas Hold'em No Limit: Handbewertung, Ablauf einer Hand mit Seitentöpfen und Computergegner
import { rang, farbe, deck, mischen, zufall } from './karten.js';

export const KATEGORIEN = ['Höchste Karte', 'Paar', 'Zwei Paare', 'Drilling', 'Straße', 'Flush', 'Full House', 'Vierling', 'Straight Flush'];

function hoechsteStrasse(maske) {
  // maske: Bit r gesetzt, wenn Rang r vorkommt (0 = Zwei … 12 = Ass)
  for (let hoch = 12; hoch >= 4; hoch--) {
    let ok = true;
    for (let i = 0; i < 5; i++) if (!(maske & (1 << (hoch - i)))) { ok = false; break; }
    if (ok) return hoch;
  }
  // Rad A-2-3-4-5
  if ((maske & 0b1000000001111) === 0b1000000001111) return 3;
  return -1;
}
function pack(kat, k) { let s = kat; for (let i = 0; i < 5; i++) s = s * 16 + (k[i] !== undefined ? k[i] : 0); return s; }

// Bewertet 5 bis 7 Karten, größere Zahl = bessere Hand
export function bewerte(karten) {
  const anz = new Array(13).fill(0), farbAnz = [0, 0, 0, 0], farbMaske = [0, 0, 0, 0];
  let maske = 0;
  for (const c of karten) {
    const r = rang(c), f = farbe(c);
    anz[r]++; farbAnz[f]++; farbMaske[f] |= 1 << r; maske |= 1 << r;
  }
  for (let f = 0; f < 4; f++) {
    if (farbAnz[f] >= 5) {
      const sf = hoechsteStrasse(farbMaske[f]);
      if (sf >= 0) return pack(8, [sf]);
      const k = []; for (let r = 12; r >= 0 && k.length < 5; r--) if (farbMaske[f] & (1 << r)) k.push(r);
      var flush = pack(5, k);
      break;
    }
  }
  const vier = [], drei = [], zwei = [], eins = [];
  for (let r = 12; r >= 0; r--) {
    if (anz[r] === 4) vier.push(r); else if (anz[r] === 3) drei.push(r); else if (anz[r] === 2) zwei.push(r); else if (anz[r] === 1) eins.push(r);
  }
  if (vier.length) {
    const rest = [...drei, ...zwei, ...eins].sort((a, b) => b - a);
    return pack(7, [vier[0], rest[0]]);
  }
  if (drei.length && (drei.length > 1 || zwei.length)) {
    const paar = Math.max(drei[1] !== undefined ? drei[1] : -1, zwei[0] !== undefined ? zwei[0] : -1);
    return pack(6, [drei[0], paar]);
  }
  if (flush !== undefined) return flush;
  const st = hoechsteStrasse(maske);
  if (st >= 0) return pack(4, [st]);
  if (drei.length) return pack(3, [drei[0], ...eins.slice(0, 2)]);
  if (zwei.length >= 2) {
    const kick = [...zwei.slice(2), ...eins].sort((a, b) => b - a)[0];
    return pack(2, [zwei[0], zwei[1], kick]);
  }
  if (zwei.length) return pack(1, [zwei[0], ...eins.slice(0, 3)]);
  return pack(0, eins.slice(0, 5));
}
export function kategorie(score) { return Math.floor(score / 1048576); }
export function handName(score) {
  const k = kategorie(score);
  if (k === 8 && Math.floor(score / 65536) % 16 === 12) return 'Royal Flush';
  return KATEGORIEN[k];
}

// Stärke der Starthand (0..1), angelehnt an die Chen-Formel
export function starthandStaerke(a, b) {
  const ra = rang(a), rb = rang(b), hoch = Math.max(ra, rb), tief = Math.min(ra, rb);
  const pkt = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 10];
  let s = pkt[hoch];
  if (ra === rb) s = Math.max(5, s * 2);
  if (farbe(a) === farbe(b)) s += 2;
  const lücke = hoch - tief - 1;
  if (ra !== rb) {
    s -= [0, 1, 2, 4, 5][Math.min(lücke, 4)];
    if (lücke <= 1 && hoch < 10) s += 1;
  }
  return Math.max(0, Math.min(1, (s + 1) / 21));
}

// Gewinnchance per Simulation gegen n zufällige Hände
export function gewinnchance(hand, board, gegner, laeufe = 220) {
  const bekannt = new Set([...hand, ...board]);
  const rest = []; for (let k = 0; k < 52; k++) if (!bekannt.has(k)) rest.push(k);
  let punkte = 0;
  for (let l = 0; l < laeufe; l++) {
    // Teil-Mischen: nur so viele Karten ziehen wie nötig
    const brauche = 5 - board.length + gegner * 2;
    for (let i = 0; i < brauche; i++) {
      const j = i + Math.floor(zufall() * (rest.length - i));
      const t = rest[i]; rest[i] = rest[j]; rest[j] = t;
    }
    let p = 0;
    const b = board.slice(); while (b.length < 5) b.push(rest[p++]);
    const meine = bewerte([...hand, ...b]);
    let besser = 0, gleich = 0;
    for (let g = 0; g < gegner; g++) {
      const s = bewerte([rest[p++], rest[p++], ...b]);
      if (s > meine) { besser++; break; } else if (s === meine) gleich++;
    }
    if (!besser) punkte += gleich ? 1 / (gleich + 1) : 1;
  }
  return punkte / laeufe;
}

/* ---------- Ablauf einer Hand ----------
   plaetze: Array fester Länge, leere Plätze = null. Ein Platz: { id, stack, sitzAus } (weitere Felder setzt die Hand). */
export class Hand {
  constructor(plaetze, button, sb, bb) {
    this.p = plaetze; this.sb = sb; this.bb = bb; this.board = []; this.strasse = 0; // 0 Preflop 1 Flop 2 Turn 3 River
    this.ereignisse = []; this.fertig = false; this.ergebnis = null;
    this.deck = mischen(deck(1));
    this.dabei = [];
    for (let i = 0; i < plaetze.length; i++) {
      const s = plaetze[i];
      if (s && s.stack > 0 && !s.sitzAus) {
        s.karten = []; s.einsatz = 0; s.gesamt = 0; s.gefoldet = false; s.allin = false; s.gehandelt = false; s.letzte = null;
        this.dabei.push(i);
      } else if (s) { s.karten = []; s.einsatz = 0; s.gesamt = 0; s.gefoldet = true; s.allin = false; s.letzte = null; }
    }
    this.button = this.naechster(button, true, true);
    const zwei = this.dabei.length === 2;
    this.sbPlatz = zwei ? this.button : this.naechster(this.button);
    this.bbPlatz = this.naechster(this.sbPlatz);
    this.setzen(this.sbPlatz, Math.min(sb, this.p[this.sbPlatz].stack), 'sb');
    this.setzen(this.bbPlatz, Math.min(bb, this.p[this.bbPlatz].stack), 'bb');
    this.hoechster = bb; this.minErhoehung = bb;
    for (let r = 0; r < 2; r++) for (const i of this.ordnung(this.sbPlatz)) this.p[i].karten.push(this.deck.pop());
    this.dran = this.naechsterHandelnder(this.bbPlatz);
    this.ereignisse.push({ t: 'start', button: this.button, sb: this.sbPlatz, bb: this.bbPlatz });
    if (this.dran < 0) this.weiter();
  }
  istDabei(i) { return this.dabei.includes(i); }
  ordnung(start) { // Plätze ab start (inkl.) im Uhrzeigersinn, nur Teilnehmer
    const n = this.p.length, r = [];
    for (let k = 0; k < n; k++) { const i = (start + k) % n; if (this.istDabei(i)) r.push(i); }
    return r;
  }
  naechster(von, inklusive = false, auchLeer = false) {
    const n = this.p.length;
    for (let k = inklusive ? 0 : 1; k <= n; k++) {
      const i = ((von + k) % n + n) % n;
      if (this.istDabei(i)) return i;
    }
    return von;
  }
  naechsterHandelnder(von) {
    const n = this.p.length;
    for (let k = 1; k <= n; k++) {
      const i = (von + k) % n; const s = this.p[i];
      if (this.istDabei(i) && !s.gefoldet && !s.allin) return i;
    }
    return -1;
  }
  setzen(i, betrag, art) {
    const s = this.p[i];
    betrag = Math.min(betrag, s.stack);
    s.stack -= betrag; s.einsatz += betrag; s.gesamt += betrag;
    if (s.stack === 0) s.allin = true;
    this.ereignisse.push({ t: 'setzen', platz: i, betrag, art, einsatz: s.einsatz, stack: s.stack });
  }
  topf() { let t = 0; for (const i of this.dabei) t += this.p[i].gesamt; return t; }
  imSpiel() { return this.dabei.filter((i) => !this.p[i].gefoldet); }

  // Was darf der Spieler am Zug tun?
  optionen(i) {
    const s = this.p[i];
    if (this.fertig || i !== this.dran) return null;
    const zuZahlen = Math.min(this.hoechster - s.einsatz, s.stack);
    const minRaiseAuf = Math.min(this.hoechster + this.minErhoehung, s.einsatz + s.stack);
    const kannErhoehen = s.stack > zuZahlen && !s.gehandelt;
    return {
      checken: zuZahlen === 0, mitgehen: zuZahlen, erhoehen: kannErhoehen,
      minAuf: minRaiseAuf, maxAuf: s.einsatz + s.stack, topf: this.topf(), hoechster: this.hoechster
    };
  }

  aktion(i, typ, auf = 0) {
    const o = this.optionen(i);
    if (!o) return false;
    const s = this.p[i];
    if (typ === 'check' && !o.checken) typ = 'fold';
    if (typ === 'fold') { s.gefoldet = true; s.letzte = 'fold'; this.ereignisse.push({ t: 'fold', platz: i }); }
    else if (typ === 'check') { s.letzte = 'check'; this.ereignisse.push({ t: 'check', platz: i }); }
    else if (typ === 'call') { this.setzen(i, o.mitgehen, 'call'); s.letzte = s.allin ? 'allin' : 'call'; }
    else if (typ === 'raise' || typ === 'allin') {
      if (!o.erhoehen) { if (o.mitgehen > 0) { this.setzen(i, o.mitgehen, 'call'); s.letzte = s.allin ? 'allin' : 'call'; } else { s.letzte = 'check'; this.ereignisse.push({ t: 'check', platz: i }); } }
      else {
        if (typ === 'allin') auf = o.maxAuf;
        auf = Math.max(o.minAuf, Math.min(Math.floor(auf), o.maxAuf));
        const erh = auf - this.hoechster;
        this.setzen(i, auf - s.einsatz, 'raise');
        if (erh >= this.minErhoehung) { this.minErhoehung = erh; this.letzteVolleErhoehungVon = i; for (const j of this.dabei) if (j !== i) this.p[j].gehandelt = false; }
        this.hoechster = Math.max(this.hoechster, s.einsatz);
        s.letzte = s.allin ? 'allin' : (this.strasse === 0 && this.hoechster <= this.bb * 1 ? 'bet' : 'raise');
      }
    } else return false;
    s.gehandelt = true;
    this.weiter();
    return true;
  }

  rundeFertig() {
    for (const i of this.dabei) {
      const s = this.p[i];
      if (s.gefoldet || s.allin) continue;
      if (!s.gehandelt || s.einsatz < this.hoechster) return false;
    }
    return true;
  }

  weiter() {
    const imSpiel = this.imSpiel();
    if (imSpiel.length === 1) return this.abschluss();
    if (!this.rundeFertig()) {
      const n = this.naechsterHandelnder(this.dran < 0 ? this.bbPlatz : this.dran);
      // Nur noch einer kann handeln und muss nichts zahlen → Runde fertig
      if (n >= 0) { this.dran = n; this.ereignisse.push({ t: 'dran', platz: n }); return; }
    }
    // Wetrunde vorbei: Einsätze in die Mitte
    for (const i of this.dabei) { this.p[i].einsatz = 0; this.p[i].gehandelt = false; }
    this.hoechster = 0; this.minErhoehung = this.bb; this.letzteVolleErhoehungVon = -1;
    this.ereignisse.push({ t: 'einsammeln', topf: this.topf() });
    const handelnde = imSpiel.filter((i) => !this.p[i].allin);
    if (this.strasse === 3) return this.abschluss();
    this.strasse++;
    this.deck.pop(); // Brennkarte
    const neu = this.strasse === 1 ? [this.deck.pop(), this.deck.pop(), this.deck.pop()] : [this.deck.pop()];
    this.board.push(...neu);
    this.ereignisse.push({ t: 'board', karten: neu, board: this.board.slice(), strasse: this.strasse });
    if (handelnde.length <= 1) {
      // Alle (bis auf einen) all-in: Karten aufdecken und durchlaufen lassen
      if (!this.aufgedeckt) { this.aufgedeckt = true; this.ereignisse.push({ t: 'aufdecken', haende: imSpiel.map((i) => ({ platz: i, karten: this.p[i].karten })) }); }
      return this.weiter();
    }
    this.dran = this.naechsterHandelnder(this.button);
    this.ereignisse.push({ t: 'dran', platz: this.dran });
  }

  abschluss() {
    this.fertig = true; this.dran = -1;
    for (const i of this.dabei) this.p[i].einsatz = 0;
    const imSpiel = this.imSpiel();
    const gewinne = {}; const toepfe = [];
    let showdown = imSpiel.length > 1;
    const wertung = {};
    if (showdown) for (const i of imSpiel) wertung[i] = bewerte([...this.p[i].karten, ...this.board]);
    // Seitentöpfe nach Einsatzhöhe
    const stufen = [...new Set(this.dabei.map((i) => this.p[i].gesamt).filter((g) => g > 0))].sort((a, b) => a - b);
    let vorher = 0;
    for (const st of stufen) {
      let betrag = 0; const berechtigt = [];
      for (const i of this.dabei) {
        const g = this.p[i].gesamt;
        betrag += Math.max(0, Math.min(g, st) - vorher);
        if (g >= st && !this.p[i].gefoldet) berechtigt.push(i);
      }
      vorher = st;
      if (!betrag) continue;
      if (!berechtigt.length) { // nur gefoldete haben so viel gesetzt: an den Rest
        const last = toepfe[toepfe.length - 1]; if (last) last.betrag += betrag; continue;
      }
      toepfe.push({ betrag, berechtigt });
    }
    for (const t of toepfe) {
      let sieger = t.berechtigt;
      if (showdown && sieger.length > 1) {
        const best = Math.max(...sieger.map((i) => wertung[i]));
        sieger = sieger.filter((i) => wertung[i] === best);
      }
      const anteil = Math.floor(t.betrag / sieger.length);
      let rest = t.betrag - anteil * sieger.length;
      const ord = this.ordnung(this.naechster(this.button)).filter((i) => sieger.includes(i));
      for (const i of ord) { gewinne[i] = (gewinne[i] || 0) + anteil + (rest > 0 ? 1 : 0); if (rest > 0) rest--; }
      t.sieger = sieger;
    }
    for (const i in gewinne) this.p[i].stack += gewinne[i];
    this.ergebnis = {
      showdown, toepfe, gewinne, board: this.board.slice(),
      haende: showdown ? imSpiel.map((i) => ({ platz: i, karten: this.p[i].karten, name: handName(wertung[i]), wert: wertung[i] })) : []
    };
    this.ereignisse.push({ t: 'ende', ...this.ergebnis });
  }
}

/* ---------- Computergegner ----------
   Persönlichkeit: locker (0..1, wie viele Hände er spielt), aggro (0..1, wie oft er erhöht statt mitzugehen), bluff (0..1) */
export function botEntscheidung(hand, i, pers) {
  const o = hand.optionen(i);
  if (!o) return null;
  const s = hand.p[i];
  const gegner = Math.max(1, hand.imSpiel().length - 1);
  const zahlen = o.mitgehen;
  const topf = o.topf;
  let staerke;
  if (hand.strasse === 0) {
    const roh = starthandStaerke(s.karten[0], s.karten[1]);
    staerke = Math.pow(roh, 0.85 + gegner * 0.08);
  } else {
    staerke = gewinnchance(s.karten, hand.board, Math.min(gegner, 4), 200);
  }
  const potOdds = zahlen > 0 ? zahlen / (topf + zahlen) : 0;
  const lockerBonus = (pers.locker - 0.5) * 0.15;
  const r = zufall();
  const bb = hand.bb;
  const erhoeheAuf = (faktor) => {
    const basis = hand.strasse === 0 ? Math.max(bb * 3, o.hoechster * 3) : Math.max(bb * 2, topf * faktor);
    return Math.round(Math.max(o.minAuf, Math.min(o.maxAuf, o.hoechster + basis)) / (bb / 2)) * (bb / 2);
  };
  // Sehr starke Hand: erhöhen (manchmal langsam spielen)
  if (staerke > 0.78 - lockerBonus) {
    if (o.erhoehen && r < 0.55 + pers.aggro * 0.4) return { typ: r < 0.08 && staerke > 0.92 ? 'allin' : 'raise', auf: erhoeheAuf(0.6 + zufall() * 0.6) };
    return { typ: o.checken ? 'check' : 'call' };
  }
  if (staerke > 0.55 - lockerBonus) {
    if (o.erhoehen && r < pers.aggro * 0.45 && zahlen < s.stack * 0.3) return { typ: 'raise', auf: erhoeheAuf(0.45 + zufall() * 0.3) };
    if (o.checken) return { typ: 'check' };
    if (staerke > potOdds + 0.05 || zahlen <= bb) return { typ: 'call' };
    return { typ: 'fold' };
  }
  // Bluff
  if (o.erhoehen && o.checken && r < pers.bluff * 0.35 && hand.strasse > 0) return { typ: 'raise', auf: erhoeheAuf(0.5) };
  if (o.checken) return { typ: 'check' };
  if (staerke > potOdds + 0.1 - lockerBonus && zahlen < s.stack * 0.25) return { typ: 'call' };
  if (hand.strasse === 0 && zahlen <= bb && zufall() < pers.locker * 0.7) return { typ: 'call' };
  return { typ: 'fold' };
}
