// Texas Hold'em im Browser: 3D-Tisch, Karten, Einsätze, Pot, Aktionen mit Erhöhen-Regler
import { SYM } from './zeichen.js';
import { THREE, modell, fliegen, tween, ease } from './szene.js';
import { pokerFilz } from './texturen.js';
import { karte3d, qKarte, umdrehen, ChipStapel, dealerButton, KARTEN_SKALA } from './objekte.js';
import { bewerte, handName } from '../src/spiele/poker.js';
import { el, fmt, kurz, chips } from './ui.js';
import { sessel } from './tischansicht.js';
import { ton } from './ton.js';

const H = 0.76;
const V = (x, y, h = 0) => new THREE.Vector3(x, H + h, -y);
const SITZE = [[0, -0.98], [-1.22, -0.42], [-0.98, 0.6], [0, 0.72], [0.98, 0.6], [1.22, -0.42]];
const KARTEN = [[0.13, -0.38], [-0.86, -0.26], [-0.7, 0.3], [0, 0.27], [0.7, 0.3], [0.86, -0.26]];
const EINSATZ = [[-0.12, -0.3], [-0.64, -0.18], [-0.52, 0.18], [-0.17, 0.17], [0.52, 0.18], [0.64, -0.18]];
// Kartenstapel rechts vom Board, abgeworfene Karten daneben (Muck), Chipstapel der Spieler vor ihren Plätzen
const STAPEL_POS = V(0.47, 0.07, 0);
const GEBER = V(0.47, 0.07, 0.03);
const MUCK = V(0.5, -0.16, 0.003);
const STACKS = [[-0.3, -0.33], [-0.84, -0.06], [-0.48, 0.3], [0.2, 0.27], [0.48, 0.3], [0.84, -0.06]];
const TOPF = V(0, -0.15, 0.001);

export class PokerSpiel {
  constructor(a) {
    this.a = a; this.b = a.buehne; this.drehen = true;
    this.karten = {}; this.board = []; this.einsatz = {}; this.handNr = -1; this.ablauf = Promise.resolve(); this.vorwahl = null;
  }
  kamera() { return { mitte: new THREE.Vector3(0, H, 0.08), breite: 2.95, tiefe: 1.55, neigung: 62, oben: 70, unten: 170 }; }
  sitzAnker(d) { const s = SITZE[d]; return V(s[0], s[1], 0.06); }
  ort(d, f) { const s = SITZE[d]; return { x: s[0] * f, y: s[1] * f }; }
  sitzChips(p, s) { const k = this.a.z && this.a.z.pk && this.a.z.pk[p]; return k ? k.stack : s.chips; }

  aufbauen(z) {
    const tisch = modell('pokertisch');
    tisch.traverse((o) => { if (o.isMesh && o.material?.name === 'Filz') { o.material = o.material.clone(); o.material.map = pokerFilz(z.blinds); o.material.color.set('#fff'); o.material.roughness = 0.92; } });
    this.b.wurzel.add(tisch);
    for (const [x, y] of SITZE) sessel(this.b.wurzel, x * 1.2, -y * 1.3, 0, 0).scale.setScalar(0.7);
    this.button = dealerButton(); this.button.position.copy(V(0, 0, 0.004)); this.b.wurzel.add(this.button);
    this.topf = new ChipStapel(this.b.wurzel, TOPF, { spalten: 12, maxChips: 40 });
    // Kartenstapel: echte Karten übereinander, leicht unordentlich
    this.deck = new THREE.Group(); this.deck.position.copy(STAPEL_POS); this.b.wurzel.add(this.deck);
    for (let i = 0; i < 30; i++) {
      const c = karte3d(-1); c.quaternion.copy(qKarte(false, (Math.random() - 0.5) * 0.04));
      c.position.set((Math.random() - 0.5) * 0.002, 0.0006 + i * 0.00065, (Math.random() - 0.5) * 0.002); c.scale.multiplyScalar(0.9);
      this.deck.add(c);
    }
    this.stacks = {};
    this.muck = [];
    this.topfLabel = el('div', { class: 'board-info versteckt' });
    this.b.anheften(this.topfLabel, V(0, -0.2, 0.0), [0, 26]);
    this.handLabel = el('div', { class: 'hand-name versteckt' });
    this.b.anheften(this.handLabel, () => V(0.19, -0.5, 0.02));
    this.labels = {};
    this.uiBauen(z);
  }

  uiBauen(z) {
    const k = (t, cls, f) => el('button', { class: 'aktion ' + cls, onclick: () => { ton('klick'); f(); } }, t);
    this.kFold = k('Passen', 'rot', () => this.zug('fold'));
    this.kCall = k('Checken', '', () => this.zug(this.o.checken ? 'check' : 'call'));
    this.kRaise = k('Erhöhen', 'gruen', () => this.raiseOeffnen());
    this.knZug = el('div', { class: 'reihe' }, this.kFold, this.kCall, this.kRaise);
    // Erhöhen-Regler
    this.regler = el('input', { type: 'range', min: 0, max: 1000, step: 1 });
    this.reglerWert = el('div', { class: 'wert' });
    this.regler.oninput = () => this.reglerZeigen();
    const schnell = (t, f) => el('button', { onclick: () => { ton('klick'); this.reglerSetzen(f()); } }, t);
    this.raiseBox = el('div', { class: 'erhoehen-box versteckt' },
      el('div', { class: 'schnell' }, schnell('Min', () => this.o.minAuf), schnell('1/2 Pot', () => this.o.hoechster + Math.round((this.o.topf + this.o.mitgehen) / 2)), schnell('Pot', () => this.o.hoechster + this.o.topf + this.o.mitgehen), schnell('All-in', () => this.o.maxAuf)),
      this.regler, this.reglerWert,
      el('button', { class: 'aktion gruen', style: 'flex:0 0 auto;min-width:120px', onclick: () => { ton('chip'); this.zug(this.reglerBetrag() >= this.o.maxAuf ? 'allin' : 'raise', this.reglerBetrag()); } }, 'OK'),
      el('button', { class: 'aktion', style: 'flex:0 0 auto;min-width:50px;max-width:60px', onclick: () => this.raiseBox.classList.add('versteckt'), html: SYM.kreuz }));
    // Vorauswahl (wenn man nicht dran ist)
    this.vorCheck = this.vorKnopf('Check / Passen', 'cf');
    this.vorCall = this.vorKnopf('Mitgehen', 'call');
    this.knVor = el('div', { class: 'reihe' }, this.vorCheck, this.vorCall);
    this.knWeiter = el('div', { class: 'reihe' }, k('Weiterspielen', 'gruen', () => this.a.senden({ t: 'weiter' })));
    this.knNach = el('div', { class: 'reihe' }, k('Chips nachkaufen', 'gold', () => this.a.senden({ t: 'nachkaufen' })));
    this.knSitzen = el('div', { class: 'reihe' }, k('Hinsetzen', 'gruen', () => this.a.senden({ t: 'hinsetzen', platz: -1 })));
    this.hinweis = el('div', { class: 'titel', style: 'text-align:right;font-size:18px;color:var(--text2);padding:4px 6px' });
    this.a.aktionen.append(this.hinweis, this.raiseBox, this.knZug, this.knVor, this.knWeiter, this.knNach, this.knSitzen);
  }
  vorKnopf(t, art) {
    const b = el('button', { class: 'aktion', style: 'opacity:.85', onclick: () => { ton('klick'); this.vorwahl = this.vorwahl === art ? null : art; this.vorZeigen(); }, html: SYM.box + t });
    b._t = t; b._art = art; return b;
  }
  vorZeigen() { for (const b of [this.vorCheck, this.vorCall]) { const an = this.vorwahl === b._art; b.innerHTML = (an ? SYM.boxAn : SYM.box) + b._t; b.classList.toggle('gold', an); } }
  zug(a, auf) { this.a.senden({ t: 'zug', a, auf }); this.raiseBox.classList.add('versteckt'); this.knZug.querySelectorAll('button').forEach((b) => (b.disabled = true)); }
  raiseOeffnen() {
    const o = this.o; if (!o) return;
    if (o.minAuf >= o.maxAuf) return this.zug('allin', o.maxAuf);
    this.raiseBox.classList.remove('versteckt');
    this.reglerSetzen(o.minAuf);
  }
  // Regler logarithmisch, damit kleine Erhöhungen fein einstellbar sind
  reglerBetrag() {
    const o = this.o, t = this.regler.value / 1000;
    if (t >= 1) return o.maxAuf;
    const v = o.minAuf * Math.pow(o.maxAuf / o.minAuf, t);
    const bb = this.a.z.blinds[1] / 2;
    return Math.max(o.minAuf, Math.min(o.maxAuf, Math.round(v / bb) * bb));
  }
  reglerSetzen(b) { const o = this.o; b = Math.max(o.minAuf, Math.min(o.maxAuf, b)); this.regler.value = String(Math.round(Math.log(b / o.minAuf) / Math.log(o.maxAuf / o.minAuf) * 1000) || 0); this.reglerZeigen(); }
  reglerZeigen() { const b = this.reglerBetrag(); this.reglerWert.innerHTML = (b >= this.o.maxAuf ? 'ALL-IN ' : '') + chips(b, true); }

  zustand(z, ev, erst) { this.ablauf = this.ablauf.then(() => this.verarbeiten(z, ev, erst)).catch((e) => console.error(e)); }

  kartenOrt(p, i) {
    const d = this.a.anzeigePlatz(p);
    const k = KARTEN[d];
    if (p === this.a.z.ich) return { pos: V(k[0] + i * 0.11, k[1], 0.003 + i * 0.002), dreh: -0.1 + i * 0.16, gross: true };
    return { pos: V(k[0] + (i - 0.5) * 0.06, k[1], 0.003 + i * 0.002), dreh: (i - 0.5) * 0.3, gross: false };
  }

  async verarbeiten(z, ev, erst) {
    // Neue Hand
    if (z.handNr !== this.handNr && z.phase === 'hand') { this.handNr = z.handNr; await this.neueHand(z, erst); }
    for (const e of ev) {
      if (e.t === 'setzen') { ton('chip'); }
      if (e.t === 'fold') { this.folden(e.platz); this.status(e.platz, 'Passt', ''); }
      if (e.t === 'check') { this.status(e.platz, 'Check', ''); ton('klick'); }
      if (e.t === 'setzen' && (e.art === 'call' || e.art === 'raise')) { const s = z.pk[e.platz]; this.status(e.platz, s.allin ? 'All-in' : e.art === 'call' ? 'Mitgehen' : 'Erhöhen', s.allin ? 'rot' : e.art === 'raise' ? 'gold' : 'gruen'); }
      if (e.t === 'dran' && e.platz === z.ich) ton('dran');
    }
    // Einsätze vor den Spielern
    for (let p = 0; p < z.pk.length; p++) {
      const s = z.pk[p];
      if (!this.einsatz[p]) { const o = EINSATZ[this.a.anzeigePlatz(p)]; this.einsatz[p] = new ChipStapel(this.b.wurzel, V(o[0], o[1], 0.001), { spalten: 10, maxChips: 20 }); }
      const ziel = s ? s.einsatz : 0;
      const gesetzt = ev.some((e) => e.t === 'setzen' && e.platz === p);
      if (this.einsatz[p].betrag !== ziel && !ev.some((e) => e.t === 'einsammeln')) this.einsatz[p].setzen(ziel, gesetzt, this.sitzAnker(this.a.anzeigePlatz(p)));
    }
    if (ev.some((e) => e.t === 'einsammeln')) {
      await Promise.all(Object.values(this.einsatz).map((st) => st.betrag ? st.wegschieben(TOPF, 420) : null));
      ton('chips');
      for (let p = 0; p < 6; p++) this.status(p, '');
    }
    if (z.phase !== 'ende') this.topf.setzen(z.topf);
    // Chipstapel der Spieler (ihr Stack vor dem Platz)
    for (let p = 0; p < z.pk.length; p++) {
      const d = this.a.anzeigePlatz(p), s = z.pk[p];
      if (!this.stacks[d]) { const o = STACKS[d]; this.stacks[d] = new ChipStapel(this.b.wurzel, V(o[0], o[1], 0.001), { maxChips: 22 }); this.stacks[d].kompakt = true; }
      const ziel = s && this.a.z.plaetze[p] ? s.stack : 0;
      if (this.stacks[d].betrag !== ziel) this.stacks[d].setzen(ziel);
    }
    // Board
    for (let i = this.board.length; i < z.board.length; i++) {
      const c = karte3d(-1); c.position.copy(GEBER); c.quaternion.copy(qKarte(false)); this.b.wurzel.add(c);
      this.board.push(c);
      const pos = V(-0.28 + i * 0.14, 0.06, 0.003);
      ton('karte');
      if (erst) { c.position.copy(pos); await umdrehen(c, z.board[i], 0, 1); }
      else { await fliegen(c, pos, { dauer: 300, hoehe: 0.05, dreh: qKarte(false) }); ton('aufdecken'); await umdrehen(c, z.board[i], 0, 300); }
    }
    // Karten der Spieler (aufgedeckt?)
    for (let p = 0; p < z.pk.length; p++) {
      const s = z.pk[p]; const l = this.karten[p];
      if (!s || !l || !s.karten) continue;
      for (let i = 0; i < 2; i++) if (l[i] && s.karten[i] >= 0 && l[i].userData.k !== s.karten[i]) {
        const o = this.kartenOrt(p, i); ton('aufdecken'); umdrehen(l[i], s.karten[i], o.dreh, 320);
        // aufgedeckte Karten der Gegner etwas größer und Richtung Tischmitte, damit man sie gut sieht
        if (!o.gross) { const c = l[i], s0 = c.scale.x, z0 = c.position.clone(), zl = o.pos.clone().lerp(V(0, 0, 0.003), 0.12); tween(320, (q) => { c.scale.setScalar(s0 + (KARTEN_SKALA * 0.98 - s0) * q); c.position.lerpVectors(z0, zl, q); }); }
      }
    }
    // Ende der Hand
    if (z.phase === 'ende' && z.ergebnis && !this.endeGezeigt) { this.endeGezeigt = true; await this.ende(z); }
    if (z.phase !== 'ende') this.endeGezeigt = false;
    if (ev.some((e) => e.t === 'pause')) this.aufraeumenHand();
    this.anzeigen(z);
  }

  async neueHand(z, erst) {
    this.aufraeumenHand();
    // Button
    const bd = this.a.anzeigePlatz(z.button); const bo = EINSATZ[bd];
    fliegen(this.button, V(bo[0] + 0.13, bo[1] + 0.02, 0.004), { dauer: 400, hoehe: 0.05 });
    const reihen = [];
    for (let p = 0; p < z.pk.length; p++) if (z.pk[p] && z.pk[p].dabei) reihen.push(p);
    // im Uhrzeigersinn ab Small Blind austeilen
    const sb = Math.max(0, reihen.indexOf(z.sbPlatz));
    const ord = reihen.slice(sb).concat(reihen.slice(0, sb));
    for (let r = 0; r < 2; r++) for (const p of ord) {
      const o = this.kartenOrt(p, r);
      const c = karte3d(-1); c.position.copy(GEBER); c.quaternion.copy(qKarte(false)); this.b.wurzel.add(c);
      if (o.gross) c.scale.multiplyScalar(1.12); else c.scale.multiplyScalar(0.72);
      (this.karten[p] = this.karten[p] || [])[r] = c;
      ton('karte');
      if (erst) { c.position.copy(o.pos); c.quaternion.copy(qKarte(false, o.dreh)); }
      else await fliegen(c, o.pos, { dauer: 230, hoehe: 0.05, dreh: qKarte(false, o.dreh) });
    }
    // eigene Karten aufdecken
    const ich = z.ich;
    if (ich >= 0 && this.karten[ich] && z.pk[ich].karten) {
      await Promise.all(this.karten[ich].map((c, i) => umdrehen(c, z.pk[ich].karten[i], this.kartenOrt(ich, i).dreh, 300)));
    }
  }

  folden(p) {
    const l = this.karten[p]; if (!l) return;
    delete this.karten[p];
    // abgeworfene Karten bleiben verdeckt im Muck liegen, bis die Hand vorbei ist
    l.forEach((c, i) => {
      const n = this.muck.length; this.muck.push(c);
      const ziel = MUCK.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.05, n * 0.0007, (Math.random() - 0.5) * 0.04));
      fliegen(c, ziel, { dauer: 350, hoehe: 0.06, dreh: qKarte(false, 0.6 + Math.random() * 1.8), verz: i * 40 });
    });
    ton('karte');
  }

  async ende(z) {
    const e = z.ergebnis;
    await new Promise((r) => setTimeout(r, 500));
    // Hand-Namen anzeigen
    for (const h of e.haende || []) {
      const k = KARTEN[this.a.anzeigePlatz(h.platz)];
      const l = el('div', { class: 'hand-name' }, h.name);
      this.labels[h.platz] = this.b.anheften(l, V(k[0], k[1] - 0.11, 0.01));
    }
    if (e.showdown) await new Promise((r) => setTimeout(r, 1200));
    // Pot zu den Gewinnern
    const gew = Object.entries(e.gewinne).filter(([, g]) => g > 0);
    const gesamt = this.topf.betrag;
    this.topf.setzen(0);
    for (const [p, g] of gew) {
      const st = new ChipStapel(this.b.wurzel, TOPF.clone(), { spalten: 12, maxChips: 30 });
      st.setzen(g);
      st.wegschieben(this.sitzAnker(this.a.anzeigePlatz(+p)), 700).then(() => st.entfernen());
      this.a.sitzGewinner(+p, true);
      this.status(+p, '+' + kurz(g), 'gold');
      if (+p === z.ich) { const h = (e.haende || []).find((x) => x.platz === +p); this.a.mitteilung('Gewonnen!', '+' + chips(g) + (h ? ' · ' + h.name : ''), 'gold', 2400); ton('gewinnGross'); }
    }
    ton('chips');
    if (z.ich >= 0 && z.pk[z.ich]?.dabei && !gew.some(([p]) => +p === z.ich) && !z.pk[z.ich].gefoldet) ton('verloren');
  }

  aufraeumenHand() {
    for (const p in this.karten) for (const c of this.karten[p]) c && this.b.wurzel.remove(c);
    this.karten = {};
    for (const c of this.muck) this.b.wurzel.remove(c);
    this.muck = [];
    for (const c of this.board) this.b.wurzel.remove(c);
    this.board = [];
    for (const p in this.labels) this.b.loesen(this.labels[p]);
    this.labels = {};
    for (let p = 0; p < 6; p++) { this.a.sitzGewinner(p, false); this.status(p, ''); }
    this.topf.setzen(0);
    for (const k in this.einsatz) this.einsatz[k].setzen(0);
  }
  status(p, t, c = '') { this.a.sitzStatus(p, t, c); }

  anzeigen(z) {
    const ich = z.ich, s = ich >= 0 ? z.pk[ich] : null;
    this.o = z.optionen;
    const meinZug = !!this.o;
    // Vorauswahl automatisch ausführen
    if (meinZug && this.vorwahl) {
      const v = this.vorwahl; this.vorwahl = null; this.vorZeigen();
      if (v === 'cf') return this.zug(this.o.checken ? 'check' : 'fold');
      if (v === 'call') return this.zug(this.o.checken ? 'check' : 'call');
    }
    this.knZug.classList.toggle('versteckt', !meinZug);
    if (meinZug) {
      this.knZug.querySelectorAll('button').forEach((b) => (b.disabled = false));
      this.kCall.innerHTML = this.o.checken ? 'Checken' : 'Mitgehen<small>' + chips(this.o.mitgehen, true) + '</small>';
      this.kRaise.innerHTML = !this.o.erhoehen ? 'Erhöhen' : (this.o.hoechster > 0 && z.board.length + 1 ? 'Erhöhen' : 'Setzen');
      this.kRaise.disabled = !this.o.erhoehen;
      this.kFold.disabled = false;
    } else this.raiseBox.classList.add('versteckt');
    const inHand = s && s.dabei && !s.gefoldet && z.phase === 'hand';
    this.knVor.classList.toggle('versteckt', meinZug || !inHand || s.allin);
    this.knWeiter.classList.toggle('versteckt', !(s && s.sitzAus));
    const blinds = z.blinds;
    this.knNach.classList.toggle('versteckt', !(s && !inHand && s.stack < blinds[1] * 40 && !s.sitzAus));
    this.knSitzen.classList.toggle('versteckt', ich >= 0);
    this.hinweis.textContent = ich < 0 ? 'Du schaust zu' : z.phase === 'warten' ? 'Warte auf Mitspieler …' : (!meinZug && z.dran >= 0 && z.plaetze[z.dran] ? z.plaetze[z.dran].name + ' ist dran' : '');
    // Timer
    if (z.dran >= 0 && z.ende) this.a.timer(z.dran, z.ende, 20000); else this.a.timer(-1);
    for (let p = 0; p < z.pk.length; p++) { this.a.sitzKlasse(p, 'dran', z.dran === p); this.a.sitzKlasse(p, 'gefoldet', !!(z.pk[p] && z.pk[p].dabei && z.pk[p].gefoldet)); }
    // Pot
    this.topfLabel.classList.toggle('versteckt', !z.topf);
    this.topfLabel.innerHTML = 'Pot: ' + chips(z.topf, true);
    // eigene Hand
    if (s && s.karten && s.karten[0] >= 0 && z.board.length >= 3 && !s.gefoldet) {
      this.handLabel.classList.remove('versteckt'); this.handLabel.textContent = handName(bewerte([...s.karten, ...z.board]));
    } else if (s && s.karten && s.karten[0] >= 0 && !s.gefoldet && s.karten[0] % 13 === s.karten[1] % 13) { this.handLabel.classList.remove('versteckt'); this.handLabel.textContent = 'Paar'; }
    else this.handLabel.classList.add('versteckt');
  }
}
