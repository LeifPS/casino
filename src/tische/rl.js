// Roulette-Tisch: gemeinsamer Kessel, jeder setzt auf dem Tableau, dann dreht der Croupier
import { WETTEN, zahlung, drehen, botWettenPers, farbeVon } from '../spiele/roulette.js';
import { logZufall } from '../bots.js';
import * as K from '../konto.js';
import { zufall, zufallInt } from '../spiele/karten.js';

const WETT_ZEIT = 20000, DREH_ZEIT = 9000, ZAHL_ZEIT = 5500;
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

export class RouletteSteuerung {
  constructor(t) {
    this.t = t; this.s = t.info.stufe;
    this.phase = 'warten'; this.ende = 0; this.wetten = {}; this.ergebnis = null; this.dreh = null;
    this.verlauf = []; for (let i = 0; i < 14; i++) this.verlauf.push(drehen());
    this.letzte = {}; this.laeuft = false; this.gewinne = null; this.bereit = {};
  }
  botZiel() { return [3, 4]; }
  freiLassen() { return 1; }
  mindestChips() { return this.s.max; }
  botChips(b) { return Math.round(logZufall(this.s.min * 30, this.s.max * 40) / this.s.min) * this.s.min; }
  darfGehen(p) { return this.phase !== 'drehen' || !(this.wetten[p] && this.wetten[p].length); }
  async vorGehen(p, s) {
    if (s.typ === 'mensch' && this.phase !== 'drehen' && this.phase !== 'auszahlung') {
      const zur = this.summe(p);
      if (zur) { await K.gutschrift(this.t.db, s.id, zur); this.t.offenPlus(s.id, -zur); }
    }
    delete this.wetten[p];
  }
  summe(p) { return (this.wetten[p] || []).reduce((a, w) => a + w.b, 0); }

  start() { if (!this.laeuft) { this.laeuft = true; this.ersteRunde = true; this.ablauf().catch(() => { this.laeuft = false; }); } }

  snapshot(sid, ich) {
    return {
      phase: this.phase, ende: this.ende, wetten: this.wetten, ergebnis: this.phase === 'warten' || this.phase === 'wetten' ? null : this.ergebnis,
      dreh: this.dreh, verlauf: this.verlauf.slice(-50), letzte: this.letzte[sid] || null, gewinne: this.gewinne,
      bereit: this.bereit[ich] || false
    };
  }

  async ablauf() {
    while (true) {
      if (!this.t.menschen().length) { this.laeuft = false; this.phase = 'warten'; this.t.senden([]); return; }
      // Wetten
      this.phase = 'wetten'; this.wetten = {}; this.gewinne = null; this.ergebnis = null; this.dreh = null; this.bereit = {};
      const mitten = this.ersteRunde; this.ersteRunde = false;
      const dauer = mitten ? WETT_ZEIT * (0.4 + zufall() * 0.45) : WETT_ZEIT;
      this.ende = Date.now() + dauer;
      this.t.senden([{ t: 'wetten' }]);
      for (let i = 0; i < this.t.plaetze.length; i++) {
        const s = this.t.plaetze[i];
        if (s && s.typ === 'bot' && zufall() < 0.55 + s.pers.locker * 0.45) {
          const n = 1 + zufallInt(s.pers.risiko > 0.6 ? 3 : 2);
          for (let k = 0; k < n; k++) { if (mitten && k === 0 && zufall() < 0.6) this.botSetzt(i); else setTimeout(() => this.botSetzt(i), 600 + zufall() * Math.max(1500, dauer - 5000)); }
        }
      }
      while (Date.now() < this.ende) {
        await schlaf(250);
        if (!this.t.menschen().length) break;
        const m = this.t.plaetze.map((s, i) => (s && s.typ === 'mensch' && !s.weg ? i : -1)).filter((i) => i >= 0);
        if (m.length && m.every((i) => this.bereit[i]) && Date.now() > this.ende - WETT_ZEIT + 3000) this.ende = Math.min(this.ende, Date.now() + 800);
      }
      if (!this.t.menschen().length) continue;
      // Nichts geht mehr
      this.phase = 'drehen';
      this.ergebnis = drehen();
      this.dreh = { start: Date.now() + 300, dauer: DREH_ZEIT, rotor: zufall() * Math.PI * 2, kugel: zufall() * Math.PI * 2, richtung: zufall() < 0.5 ? 1 : -1 };
      this.ende = this.dreh.start + DREH_ZEIT;
      this.t.senden([{ t: 'nichtsgehtmehr' }]);
      await schlaf(DREH_ZEIT + 300);
      this.verlauf.push(this.ergebnis); if (this.verlauf.length > 100) this.verlauf.shift();
      await this.auszahlen();
      await schlaf(ZAHL_ZEIT);
      for (let i = 0; i < this.t.plaetze.length; i++) { const s = this.t.plaetze[i]; if (s && s.typ === 'mensch' && s.weg) { delete this.wetten[i]; await this.t.platzFrei(i); } }
      this.t.botsWechsel();
    }
  }

  botSetzt(i) {
    const s = this.t.plaetze[i];
    if (!s || s.typ !== 'bot' || this.phase !== 'wetten') return;
    if (!s.glueck) s.glueck = [zufallInt(37), zufallInt(37), zufallInt(37)];
    const neu = botWettenPers(this.s.min, this.s.max, s.chips, s.pers, s.glueck);
    const l = this.wetten[i] = this.wetten[i] || [];
    for (const w of neu) { const x = l.find((y) => y.k === w.k); if (x) x.b = Math.min(this.s.max, x.b + w.b); else l.push(w); s.chips -= w.b; }
    this.t.senden([{ t: 'gesetzt', platz: i }]);
  }

  async aktion(p, m, v, ws) {
    if (p < 0) return;
    const sitz = this.t.plaetze[p];
    if (this.phase !== 'wetten') return;
    const l = this.wetten[p] = this.wetten[p] || [];
    if (m.t === 'bereit') { if (l.length) { this.bereit[p] = true; this.t.senden([]); } return; }
    if (m.t === 'loeschen' || m.t === 'rueckgaengig') {
      let zur = 0;
      if (m.t === 'loeschen') { zur = this.summe(p); this.wetten[p] = []; }
      else {
        const x = (v.verlauf || []).pop(); if (!x) return;
        const w = l.find((y) => y.k === x.k); if (!w) return;
        const b = Math.min(w.b, x.b); w.b -= b; zur = b; if (!w.b) l.splice(l.indexOf(w), 1);
      }
      if (zur) { sitz.chips = await K.gutschrift(this.t.db, v.sid, zur); this.t.offenPlus(v.sid, -zur); }
      if (m.t === 'loeschen') v.verlauf = [];
      this.t.senden([{ t: 'geloescht', platz: p }]); return;
    }
    let plan = [];
    if (m.t === 'setzen') {
      if (!WETTEN[m.k]) return;
      plan = [{ k: m.k, b: Math.floor(+m.betrag || 0) }];
    } else if (m.t === 'wiederholen') { if (l.length || !this.letzte[v.sid]) return; plan = this.letzte[v.sid].map((w) => ({ ...w })); }
    else if (m.t === 'verdoppeln') { plan = l.map((w) => ({ k: w.k, b: w.b })); }
    else return;
    let summe = 0;
    for (const w of plan) {
      const x = l.find((y) => y.k === w.k);
      const hat = x ? x.b : 0;
      w.b = Math.max(0, Math.min(w.b, this.s.max - hat));
      if (hat + w.b < this.s.min) w.b = this.s.min - hat;
      summe += w.b;
    }
    plan = plan.filter((w) => w.b > 0);
    if (!summe) return this.t.einzeln(ws, { t: 'hinweis', text: 'Höchsteinsatz für dieses Feld erreicht.' });
    const rest = await K.abbuchen(this.t.db, v.sid, summe);
    if (rest === null) return this.t.einzeln(ws, { t: 'hinweis', text: 'Nicht genug Chips.', pleite: true });
    this.t.offenPlus(v.sid, summe);
    sitz.chips = rest;
    v.verlauf = v.verlauf || [];
    for (const w of plan) { const x = l.find((y) => y.k === w.k); if (x) x.b += w.b; else l.push({ k: w.k, b: w.b }); v.verlauf.push(w); }
    this.bereit[p] = false;
    if (this.ende - Date.now() < 3000) this.ende = Date.now() + 3000;
    this.t.senden([{ t: 'gesetzt', platz: p, plan }]);
  }

  async auszahlen() {
    this.phase = 'auszahlung';
    const n = this.ergebnis; const ev = []; this.gewinne = {};
    for (const p in this.wetten) {
      const l = this.wetten[p]; if (!l.length) continue;
      const sitz = this.t.plaetze[p];
      let einsatz = 0, zahl = 0, plein = 0, null0 = 0;
      const gewinner = [];
      for (const w of l) {
        einsatz += w.b; const z = zahlung(w.k, w.b, n); zahl += z;
        if (z) { gewinner.push(w.k); if (w.k.startsWith('z:')) plein++; if (WETTEN[w.k].zahlen.includes(0) && n === 0) null0++; }
      }
      const netto = zahl - einsatz;
      this.gewinne[p] = { zahlung: zahl, netto, gewinner };
      ev.push({ t: 'ergebnis', platz: +p, zahlung: zahl, netto });
      if (sitz && sitz.typ === 'mensch') {
        if (zahl) sitz.chips = await K.gutschrift(this.t.db, sitz.id, zahl);
        this.t.offenSetzen(sitz.id, 0);
        this.letzte[sitz.id] = l.map((w) => ({ k: w.k, b: w.b }));
        this.t.ereignis(sitz.id, { einsatz, netto, felder: { rl_r: 1, rl_g: netto > 0 ? 1 : 0, rl_p: plein, rl_0: null0 } });
        if (netto >= this.s.min * 30) this.t.botReaktion('grossGewinn', 0.6, 1600);
      } else if (sitz) {
        sitz.chips += zahl;
        if (plein && zufall() < 0.7) this.t.botReaktion('plein', 0.9, 900, +p);
        else if (netto > 0 && zufall() < 0.2) this.t.botReaktion('gewonnen', 0.6, 1000, +p);
        else if (netto < -this.s.min * 8) this.t.botReaktion('verloren', 0.4, 1200, +p);
        sitz.pers.tilt = (sitz.pers.tilt || 0) * 0.85 + (netto < -sitz.chips * 0.15 ? (1 - sitz.pers.ruhe) * 0.4 : 0);
        if (sitz.chips < this.s.min * 5) { if (zufall() < 0.5) setTimeout(() => this.t.botGeht(+p), 2500); else sitz.chips += this.botChips(); }
      }
    }
    this.ende = Date.now() + ZAHL_ZEIT;
    this.t.senden([{ t: 'zahl', zahl: n, farbe: farbeVon(n) }, ...ev]);
  }
}
