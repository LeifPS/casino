// Texas Hold'em-Tisch: 6 Plätze, No Limit, Menschen und Computergegner gemischt
import { Hand, botEntscheidung, kategorie, handName } from '../spiele/poker.js';
import * as K from '../konto.js';
import { zufall, zufallInt } from '../spiele/karten.js';

const ZUG_ZEIT = 20000;
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

export class PokerSteuerung {
  constructor(t) {
    this.t = t; this.s = t.info.stufe;
    this.hand = null; this.button = zufallInt(t.info.plaetze); this.ende = 0; this.warte = null; this.laeuft = false;
    this.evIdx = 0; this.zeigen = {}; this.pause = 0; this.handNr = 0;
  }
  botZiel() { return [4, 5]; }
  freiLassen() { return 1; }
  mindestChips() { return this.s.maxBuy; }
  // Bots kaufen sich ein wie Menschen: nie mehr als das Maximum, oft genau das Maximum, sonst unterschiedlich viel
  // schonDa: Bot saß schon vor dem Öffnen des Tisches da und hat evtl. schon gewonnen; neue Bots nie über dem Maximum
  botChips(b, schonDa = false) {
    const { minBuy: mi, maxBuy: ma, bb } = this.s, r = zufall();
    if (schonDa && r > 0.75) return Math.round(ma * (1.1 + zufall() * 1.6) / bb) * bb;
    const v = r < 0.42 ? ma : r < 0.72 ? mi + zufall() * (ma - mi) : r < 0.86 ? mi * (1 + zufall() * 0.35) : ma * (0.5 + zufall() * 0.45);
    return Math.min(ma, Math.max(mi, Math.round(v / bb) * bb));
  }
  // Spieler verlässt mitten in der Hand: Hand wird aufgegeben, der Rest-Stack sofort gutgeschrieben
  async verlassenImSpiel(p) {
    const s = this.t.plaetze[p]; if (!s || s.typ !== 'mensch' || s.ausgezahlt) return;
    // wer schon all-in ist, kann noch gewinnen: dann wird erst nach der Hand ausgezahlt
    if (s.allin || !this.hand || this.hand.fertig) return;
    s.autoFold = true;
    if (this.warte && this.warte.p === p) this.warte.fertig({ typ: 'fold' });
    const stack = s.stack ?? s.chips;
    s.ausgezahlt = true;
    if (stack > 0) await K.gutschrift(this.t.db, s.id, stack);
    s.stack = 0; s.chips = 0;
    this.t.offenSetzen(s.id, 0);
    this.t.anSpieler(s.id, { t: 'ausgezahlt', betrag: stack });
  }
  imHand(p) { const h = this.hand; return h && !h.fertig && h.istDabei(p) && !this.t.plaetze[p]?.gefoldet; }
  darfGehen(p) { return !this.imHand(p); }

  async vorHinsetzen(sitz, v) {
    const p = await K.kurzprofil(this.t.db, v.sid);
    const buy = Math.min(this.s.maxBuy, p.chips);
    if (buy < this.s.minBuy) {
      this.t.einzeln(sitz.ws, { t: 'hinweis', text: 'Du brauchst mindestens ' + this.s.minBuy.toLocaleString('de-DE') + ' Chips für diesen Tisch.', pleite: true });
      return false;
    }
    const rest = await K.abbuchen(this.t.db, v.sid, buy);
    if (rest === null) return false;
    sitz.chips = buy; sitz.stack = buy; sitz.konto = rest; sitz.neu = true; sitz.timeouts = 0;
    this.t.offenSetzen(v.sid, buy);
    return true;
  }
  async vorGehen(p, s) {
    if (s.typ !== 'mensch' || s.ausgezahlt) return;
    const stack = s.stack ?? s.chips;
    if (stack > 0) await K.gutschrift(this.t.db, s.id, stack);
    this.t.offenSetzen(s.id, 0);
    this.t.anSpieler(s.id, { t: 'ausgezahlt', betrag: stack });
  }

  // Kommt der erste Mensch an einen ruhenden Tisch, läuft dort schon eine Hand der anderen (er steigt in der nächsten ein)
  start() { if (!this.laeuft) { this.laeuft = true; this.ersteHand = true; this.ablauf().catch((e) => { this.laeuft = false; }); } }

  snapshot(sid, ich) {
    const h = this.hand;
    const sitze = this.t.plaetze.map((s, i) => {
      if (!s) return null;
      const dabei = h && h.istDabei(i);
      let karten = null;
      if (dabei && s.karten && s.karten.length) {
        if (i === ich || this.zeigen[i]) karten = s.karten;
        else if (!s.gefoldet) karten = [-1, -1];
      }
      return { stack: s.stack ?? s.chips, einsatz: dabei ? s.einsatz : 0, gefoldet: dabei ? !!s.gefoldet : true, allin: dabei && !!s.allin, letzte: dabei ? s.letzte : null, karten, dabei: !!dabei, sitzAus: !!s.sitzAus };
    });
    let optionen = null;
    if (h && !h.fertig && h.dran === ich && ich >= 0) optionen = h.optionen(ich);
    let mitte = 0;
    if (h) { mitte = h.topf(); for (const i of h.dabei) mitte -= this.t.plaetze[i]?.einsatz || 0; }
    return {
      phase: !h ? 'warten' : h.fertig ? 'ende' : 'hand', ende: this.ende, pk: sitze, board: h ? h.board : [], topf: mitte,
      dran: h && !h.fertig ? h.dran : -1, button: h ? h.button : this.button, sbPlatz: h ? h.sbPlatz : -1, bbPlatz: h ? h.bbPlatz : -1,
      optionen, ergebnis: h && h.fertig ? h.ergebnis : null, blinds: [this.s.sb, this.s.bb], handNr: this.handNr
    };
  }

  neueEreignisse() { const h = this.hand; const e = h.ereignisse.slice(this.evIdx); this.evIdx = h.ereignisse.length; return e; }
  sync() { for (const s of this.t.plaetze) if (s && s.stack !== undefined) s.chips = s.stack; }

  async ablauf() {
    while (true) {
      if (!this.t.menschen().length) { this.laeuft = false; this.hand = null; this.t.senden([]); return; }
      // Bots auffüllen, damit immer gespielt wird
      if (this.t.plaetze.filter(Boolean).length < 3) this.t.botsAuffuellen();
      for (const s of this.t.plaetze) if (s && s.stack === undefined) s.stack = s.chips;
      // erste Hand an einem ruhenden Tisch: genug Mitspieler sitzen schon da
      if (this.ersteHand && !this.t.info.privat) { for (let k = 0; k < 4 && this.t.plaetze.filter((s) => s && s.typ === 'bot').length < 3; k++) this.t.botsAuffuellen(true); for (const s of this.t.plaetze) if (s && s.stack === undefined) s.stack = s.chips; }
      const bereit = this.t.plaetze.filter((s) => s && s.stack > 0 && !s.sitzAus && !(s.typ === 'mensch' && s.weg));
      if (bereit.length < 2) { await schlaf(1500); continue; }
      await this.spieleHand();
      await this.nachHand();
    }
  }

  spieleHandNormal() { return this.spieleHand(); }
  async spieleHand() {
    this.zeigen = {}; this.evIdx = 0; this.handNr++;
    const vorspulen = this.ersteHand; this.ersteHand = false;
    const plaetze = this.t.plaetze.map((s) => (s && !(s.typ === 'mensch' && (s.weg || vorspulen)) ? s : null));
    if (vorspulen && plaetze.filter(Boolean).length < 2) return this.spieleHandNormal();
    for (const s of plaetze) if (s) s.sitzAus = !!s.sitzAus || s.stack <= 0;
    this.hand = new Hand(plaetze, (this.button + 1) % plaetze.length, this.s.sb, this.s.bb);
    this.button = this.hand.button;
    if (vorspulen) {
      // schon ein paar Züge gespielt, bevor man dazukommt: man sieht die Hand mittendrin
      const h0 = this.hand; let n = zufallInt(9);
      while (n-- > 0 && !h0.fertig && h0.dran >= 0) { const s = this.t.plaetze[h0.dran]; const e = (s && botEntscheidung(h0, h0.dran, s.pers)) || { typ: 'fold' }; h0.aktion(h0.dran, e.typ, e.auf || 0); }
      this.evIdx = h0.ereignisse.length;
      this.sync();
      this.t.senden([]);
      await schlaf(600);
    } else {
      this.sync();
      this.t.senden([{ t: 'neueHand' }, ...this.neueEreignisse()]);
      await schlaf(1400);
    }
    const h = this.hand;
    while (!h.fertig) {
      const p = h.dran; const s = this.t.plaetze[p];
      let a;
      if (!s || s.typ === 'bot') {
        // Auch bei Mitspielern läuft die Zug-Uhr um den Kopf
        this.ende = Date.now() + ZUG_ZEIT; this.t.senden([{ t: 'dran', platz: p }]);
        const o = h.optionen(p);
        // Bedenkzeit wie bei Menschen: je nach Tempo, große Entscheidungen dauern länger, manchmal sehr lange
        const gross = o && (o.mitgehen > h.bb * 6 || o.mitgehen > (s?.stack || 0) * 0.3);
        let warte = (700 + zufall() * (gross ? 3800 : 1700)) * (s?.pers.tempo || 1);
        if (zufall() < (gross ? 0.12 : 0.03)) warte += 4000 + zufall() * 6000;
        await schlaf(Math.min(14000, warte));
        a = s ? botEntscheidung(h, p, s.pers) : { typ: 'fold' };
      } else {
        const zeit = s.autoFold ? 0 : s.weg ? 1000 : ZUG_ZEIT;
        this.ende = Date.now() + zeit;
        this.t.senden([{ t: 'dran', platz: p }]);
        a = await new Promise((res) => {
          const to = setTimeout(() => res(null), zeit);
          this.warte = { p, fertig: (x) => { clearTimeout(to); res(x); } };
        });
        this.warte = null;
        if (s.autoFold) a = { typ: 'fold' };
        if (!a) { s.timeouts = (s.timeouts || 0) + 1; a = { typ: 'check' }; if (s.timeouts >= 2) s.sitzAusNachHand = true; }
        else s.timeouts = 0;
      }
      h.aktion(p, a.typ, a.auf);
      this.sync();
      const ev = this.neueEreignisse();
      if (s && s.typ === 'bot' && s.letzte === 'allin' && zufall() < 0.3) this.t.botReaktion('allin', 0.8, 300, p);
      for (const e of ev) if (e.t === 'aufdecken') for (const x of e.haende) this.zeigen[x.platz] = true;
      this.ende = 0;
      this.t.senden(ev);
      const hatBoard = ev.some((e) => e.t === 'board');
      if (hatBoard) await schlaf(ev.filter((e) => e.t === 'board').length * 1100);
      else await schlaf(250);
    }
    // Showdown: Karten zeigen
    if (h.ergebnis.showdown) for (const x of h.ergebnis.haende) this.zeigen[x.platz] = true;
    this.sync();
    this.t.senden([]);
    await this.auswerten();
    await schlaf(h.ergebnis.showdown ? 6000 : 3500);
  }

  async auswerten() {
    const h = this.hand, e = h.ergebnis;
    for (const i of h.dabei) {
      const s = this.t.plaetze[i]; if (!s) continue;
      const gew = e.gewinne[i] || 0, netto = gew - s.gesamt;
      if (s.typ === 'mensch') {
        if (!s.ausgezahlt) this.t.offenSetzen(s.id, s.stack);
        const sd = e.haende.find((x) => x.platz === i);
        const kat = sd ? kategorie(sd.wert) : -1;
        const felder = { pk_h: 1, pk_p: netto > 0 ? 1 : 0, pk_d: e.showdown && netto > 0 && kat >= 3 ? 1 : 0, pk_rf: e.showdown && netto > 0 && sd && sd.name === 'Royal Flush' ? 1 : 0 };
        this.t.ereignis(s.id, { einsatz: s.gesamt, netto, felder, best: e.showdown && netto > 0 && kat >= 0 ? kat : undefined });
      } else {
        // Stimmung: nach großen Verlusten spielen manche lockerer ("Tilt"), das legt sich wieder
        s.pers.tilt = (s.pers.tilt || 0) * 0.8;
        if (netto < -h.bb * 35) s.pers.tilt = Math.min(1, s.pers.tilt + (1 - s.pers.ruhe) * 0.8);
        if (netto > h.bb * 30) this.t.botReaktion('gewonnen', 0.5, 900, i);
        else if (netto < -h.bb * 30) this.t.botReaktion('verloren', 0.55, 900, i);
      }
    }
    const grosser = Object.entries(e.gewinne).find(([i, g]) => g > h.bb * 40);
    if (grosser) this.t.botReaktion('grossGewinn', 0.5, 1800);
  }

  async nachHand() {
    for (let i = 0; i < this.t.plaetze.length; i++) {
      const s = this.t.plaetze[i]; if (!s) continue;
      if (s.typ === 'mensch') {
        if (s.weg || s.aufstehen) { await this.t.platzFrei(i); continue; }
        if (s.sitzAusNachHand) { s.sitzAus = true; s.sitzAusNachHand = false; this.t.anSpieler(s.id, { t: 'hinweis', text: 'Du setzt aus. Tippe auf „Weiterspielen“, um wieder mitzuspielen.' }); }
        if (s.stack <= 0) { this.t.anSpieler(s.id, { t: 'pleite_tisch' }); await this.t.platzFrei(i); }
      } else {
        // Bots verhalten sich wie Spieler: nachkaufen, aufstocken, mit Gewinn gehen oder nach einer Pleite aufhören
        const ma = this.s.maxBuy;
        if (s.stack < this.s.bb * 8) {
          if (zufall() < 0.55 + s.pers.risiko * 0.3) { s.stack = this.botChips(); s.chips = s.stack; s.nachgekauft = (s.nachgekauft || 0) + 1; }
          else { this.t.botGeht(i); continue; }
          if (s.nachgekauft > 2 && zufall() < 0.5) { this.t.botGeht(i); continue; }
        } else if (s.stack < ma * 0.45 && zufall() < 0.18 * (1 - s.pers.ruhe * 0.5)) { s.stack = Math.min(ma, Math.max(s.stack, this.botChips())); s.chips = s.stack; }
        const gewinn = s.stack > ma * 2.2 && zufall() < 0.06;
        if (gewinn || zufall() < 0.025) this.t.botGeht(i);
      }
    }
    this.hand = null;
    this.t.botsWechsel();
    this.t.senden([{ t: 'pause' }]);
    await schlaf(1200);
  }

  async aktion(p, m, v, ws) {
    if (p < 0) return;
    const s = this.t.plaetze[p];
    if (m.t === 'zug' && this.warte && this.warte.p === p) {
      const a = ['fold', 'check', 'call', 'raise', 'allin'].includes(m.a) ? m.a : null;
      if (a) this.warte.fertig({ typ: a, auf: +m.auf || 0 });
      return;
    }
    if (m.t === 'weiter' && s.sitzAus) { s.sitzAus = false; s.timeouts = 0; this.t.senden([]); return; }
    if (m.t === 'aussetzen') { s.sitzAusNachHand = true; return; }
    if (m.t === 'zeigen' && this.hand && this.hand.fertig && this.hand.istDabei(p)) { this.zeigen[p] = true; this.t.senden([{ t: 'gezeigt', platz: p }]); return; }
    if (m.t === 'nachkaufen' && (!this.hand || !this.imHand(p))) {
      const fehlt = this.s.maxBuy - s.stack; if (fehlt <= 0) return;
      const pr = await K.kurzprofil(this.t.db, v.sid); const b = Math.min(fehlt, pr.chips);
      if (b <= 0) return this.t.einzeln(ws, { t: 'hinweis', text: 'Nicht genug Chips.', pleite: true });
      const rest = await K.abbuchen(this.t.db, v.sid, b); if (rest === null) return;
      s.stack += b; s.chips = s.stack; this.t.offenSetzen(v.sid, s.stack); this.t.senden([]);
    }
  }
}
