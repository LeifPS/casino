// Blackjack-Tisch: mehrere Plätze gegen den Croupier, mit Nebenwetten (Perfekte Paare, 21+3) und Versicherung
import * as R from '../spiele/blackjack.js';
import * as K from '../konto.js';
import { zufall, zufallInt } from '../spiele/karten.js';
import { schoenerBetrag, logZufall } from '../bots.js';

const WETT_ZEIT = 15000, ZUG_ZEIT = 15000, VERS_ZEIT = 6000;
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

export class BlackjackSteuerung {
  constructor(t) {
    this.t = t; this.s = t.info.stufe;
    this.phase = 'warten'; this.ende = 0; this.schuh = R.neuerSchuh();
    this.croupier = []; this.verdeckt = true; this.r = {}; this.dran = null; this.warte = null; this.letzte = {};
    this.laeuft = false; this.mischen = false;
  }
  botZiel() { return [2, 3]; }
  freiLassen() { return 1; }
  mindestChips() { return this.s.max; }
  // Chips eines Bots passend zum Tisch: mal knapp, mal viel – wie bei echten Spielern an diesem Tisch
  botChips(b) { return Math.round(logZufall(this.s.min * 25, this.s.max * 40) / this.s.min) * this.s.min; }
  darfGehen(p) { if (this.phase === 'wetten' || this.phase === 'warten') return true; const r = this.r[p]; return !r || !r.haende; }
  async vorGehen(p, s) {
    const r = this.r[p];
    if (r && !r.haende && s.typ === 'mensch') {
      const zur = (r.haupt || 0) + (r.paare || 0) + (r.drei || 0);
      if (zur) { await K.gutschrift(this.t.db, s.id, zur); this.t.offenPlus(s.id, -zur); }
    }
    delete this.r[p];
  }

  start() { if (!this.laeuft) { this.laeuft = true; this.ersteRunde = true; this.ablauf().catch(() => { this.laeuft = false; }); } }
  pause() { }

  snapshot(sid, ich) {
    const plaetze = {};
    for (const p in this.r) {
      const r = this.r[p];
      plaetze[p] = { haupt: r.haupt || 0, paare: r.paare || 0, drei: r.drei || 0, vers: r.vers || 0, bereit: !!r.bereit,
        haende: (r.haende || []).map((h) => ({ karten: h.karten, einsatz: h.einsatz, wert: R.wert(h.karten), fertig: !!h.fertig, erg: h.erg || null, verdoppelt: !!h.verdoppelt })),
        neben: r.neben || null };
    }
    const sichtbar = this.verdeckt ? this.croupier.slice(0, 1) : this.croupier;
    let aktionen = [];
    if (this.dran && +this.dran.p === ich && this.phase === 'spielen') {
      const r = this.r[ich], h = r.haende[this.dran.h];
      aktionen = R.aktionen(h, r.haende.length, this.t.plaetze[ich]?.chips || 0);
    }
    return {
      phase: this.phase, ende: this.ende, bj: plaetze, dran: this.dran,
      croupier: { karten: sichtbar, verdeckt: this.verdeckt && this.croupier.length > 1, wert: R.wert(sichtbar) },
      aktionen, letzte: this.letzte[sid] || null, schuh: this.schuh.karten.length, mischen: this.mischen
    };
  }

  async ablauf() {
    while (true) {
      if (!this.t.menschen().length) { this.laeuft = false; this.phase = 'warten'; this.t.senden([]); return; }
      await this.wettrunde();
      const spieler = Object.keys(this.r).filter((p) => this.r[p].haupt > 0);
      if (!spieler.length) { this.r = {}; continue; }
      await this.runde(spieler.map(Number).sort((a, b) => a - b));
      await this.abraeumen();
    }
  }

  /* ---------- Wetten ---------- */
  async wettrunde() {
    this.phase = 'wetten'; this.r = {}; this.croupier = []; this.verdeckt = true; this.dran = null;
    if (this.schuh.karten.length < this.schuh.schnitt) { this.schuh = R.neuerSchuh(); this.mischen = true; }
    // Kommt man an einen ruhenden Tisch, läuft die Setzzeit schon und manche haben bereits gesetzt
    const mitten = this.ersteRunde; this.ersteRunde = false;
    const dauer = mitten ? WETT_ZEIT * (0.45 + zufall() * 0.4) : WETT_ZEIT;
    this.ende = Date.now() + dauer;
    for (let i = 0; i < this.t.plaetze.length; i++) { const s = this.t.plaetze[i]; if (mitten && s && s.typ === 'bot' && zufall() < 0.5) this.botSetzt(i); }
    this.t.senden([{ t: 'wetten' }]);
    this.mischen = false;
    // Bots setzen nach und nach
    for (let i = 0; i < this.t.plaetze.length; i++) {
      const s = this.t.plaetze[i];
      if (s && s.typ === 'bot' && !(this.r[i] && this.r[i].haupt)) setTimeout(() => this.botSetzt(i), 600 + zufall() * Math.max(1500, dauer - 6000));
    }
    while (Date.now() < this.ende) {
      await schlaf(250);
      const m = this.t.plaetze.map((s, i) => (s && s.typ === 'mensch' && !s.weg ? i : -1)).filter((i) => i >= 0);
      if (!m.length && !this.t.menschen().length) break;
      // alle Menschen mit Einsatz bereit → früher starten (Bots haben dann meist schon gesetzt)
      if (m.length && m.every((i) => this.r[i] && this.r[i].bereit) && Date.now() > this.ende - WETT_ZEIT + 2500) {
        this.ende = Math.min(this.ende, Date.now() + 600);
      }
    }
    this.phase = 'austeilen'; this.ende = 0;
  }
  botSetzt(i) {
    const s = this.t.plaetze[i];
    if (!s || s.typ !== 'bot' || this.phase !== 'wetten') return;
    const pe = s.pers;
    if (zufall() < 0.04 + (1 - pe.locker) * 0.12) return; // setzt diese Runde aus
    if (s.chips < this.s.min) return;
    // Einsatz = variabler Anteil der eigenen Chips: Vorsichtige 1–3 %, Zocker bis über 10 %, nach Verlust/Gewinn schwankend
    let anteil = (0.008 + pe.risiko * 0.09) * (0.6 + zufall() * 0.9) * (1 + (pe.tilt || 0) * 0.8);
    if (s.serie > 1 && pe.risiko > 0.5) anteil *= 1.3;            // läuft gut: höher
    if (s.serie < -2 && pe.ruhe > 0.6) anteil *= 0.7;            // läuft schlecht: vorsichtiger
    let haupt = s.letzterEinsatz && zufall() < 0.45 ? s.letzterEinsatz : schoenerBetrag(s.chips * anteil, this.s.min, this.s.max);
    if (zufall() < pe.risiko * 0.05) haupt = this.s.max;           // ab und zu volles Risiko
    haupt = Math.min(haupt, this.s.max, Math.floor(s.chips / this.s.min) * this.s.min);
    if (haupt < this.s.min) return;
    const r = this.r[i] = this.r[i] || {};
    r.haupt = haupt; s.letzterEinsatz = haupt;
    const neben = () => schoenerBetrag(haupt * (0.1 + zufall() * 0.25), this.s.min, this.s.max);
    if (zufall() < 0.08 + pe.risiko * 0.3 && s.chips > haupt * 3) r.paare = neben();
    if (zufall() < 0.06 + pe.risiko * 0.25 && s.chips > haupt * 3) r.drei = neben();
    s.chips -= r.haupt + (r.paare || 0) + (r.drei || 0);
    r.bereit = true;
    this.t.senden([{ t: 'gesetzt', platz: i }]);
  }

  async aktion(p, m, v, ws) {
    if (p < 0) return;
    const sitz = this.t.plaetze[p];
    if (m.t === 'setzen' || m.t === 'wiederholen' || m.t === 'verdoppeln_einsatz' || m.t === 'loeschen' || m.t === 'geben') {
      if (this.phase !== 'wetten') return;
      const r = this.r[p] = this.r[p] || { haupt: 0, paare: 0, drei: 0 };
      if (m.t === 'loeschen') {
        const zur = (r.haupt || 0) + (r.paare || 0) + (r.drei || 0);
        if (zur) { sitz.chips = await K.gutschrift(this.t.db, v.sid, zur); this.t.offenPlus(v.sid, -zur); }
        delete this.r[p]; this.t.senden([{ t: 'geloescht', platz: p }]); return;
      }
      if (m.t === 'geben') { if (r.haupt > 0) { r.bereit = true; this.t.senden([]); } return; }
      let plan = {};
      if (m.t === 'setzen') {
        const feld = ['haupt', 'paare', 'drei'].includes(m.feld) ? m.feld : 'haupt';
        const b = Math.floor(+m.betrag || 0); if (b <= 0) return;
        plan[feld] = b;
      } else if (m.t === 'wiederholen') { const l = this.letzte[v.sid]; if (!l || r.haupt) return; plan = { ...l }; }
      else { if (!r.haupt) return; plan = { haupt: r.haupt, paare: r.paare, drei: r.drei }; }
      const nebenMax = Math.max(this.s.min, Math.floor(this.s.max / 4));
      let summe = 0;
      for (const f of ['haupt', 'paare', 'drei']) {
        let b = plan[f] || 0; if (!b) continue;
        const max = f === 'haupt' ? this.s.max : nebenMax;
        b = Math.min(b, max - (r[f] || 0));
        if (b <= 0) { plan[f] = 0; continue; }
        if (f === 'haupt' && (r.haupt || 0) + b < this.s.min) b = this.s.min - (r.haupt || 0);
        plan[f] = b; summe += b;
      }
      if (!summe) return this.t.einzeln(ws, { t: 'hinweis', text: 'Höchsteinsatz erreicht.' });
      if (!r.haupt && !plan.haupt) return this.t.einzeln(ws, { t: 'hinweis', text: 'Setze zuerst auf das Hauptfeld.' });
      const rest = await K.abbuchen(this.t.db, v.sid, summe);
      if (rest === null) return this.t.einzeln(ws, { t: 'hinweis', text: 'Nicht genug Chips.', pleite: true });
      this.t.offenPlus(v.sid, summe);
      for (const f of ['haupt', 'paare', 'drei']) r[f] = (r[f] || 0) + (plan[f] || 0);
      sitz.chips = rest;
      if (this.ende - Date.now() < 4000) this.ende = Date.now() + 4000;
      this.t.senden([{ t: 'gesetzt', platz: p, plan }]);
      return;
    }
    if (m.t === 'zug' && this.warte && this.warte.p === p) {
      const erlaubt = this.warte.erlaubt;
      if (erlaubt.includes(m.a)) this.warte.fertig(m.a);
      return;
    }
    if (m.t === 'versicherung' && this.phase === 'versicherung') {
      const r = this.r[p]; if (!r || r.vers) return;
      if (m.ja) {
        const kost = Math.floor(r.haupt / 2);
        const rest = await K.abbuchen(this.t.db, v.sid, kost);
        if (rest === null) { r.vers = -1; return this.t.einzeln(ws, { t: 'hinweis', text: 'Nicht genug Chips für die Versicherung.' }); }
        this.t.offenPlus(v.sid, kost); sitz.chips = rest; r.vers = kost;
      } else r.vers = -1;
      this.t.senden([]);
    }
  }

  /* ---------- Runde ---------- */
  ziehen() { return this.schuh.karten.pop(); }
  async geben(ziel, p, h) {
    const k = this.ziehen();
    if (ziel === 'croupier') this.croupier.push(k); else this.r[p].haende[h].karten.push(k);
    this.t.senden([{ t: 'karte', ziel, platz: p, hand: h, verdeckt: ziel === 'croupier' && this.croupier.length === 2 && this.verdeckt }]);
    await schlaf(430);
  }

  async runde(spieler) {
    this.phase = 'austeilen';
    for (const p of spieler) {
      const r = this.r[p];
      r.haende = [{ karten: [], einsatz: r.haupt }];
      const s = this.t.plaetze[p];
      if (s && s.typ === 'mensch') this.letzte[s.id] = { haupt: r.haupt, paare: r.paare || 0, drei: r.drei || 0 };
    }
    this.t.senden([{ t: 'austeilen' }]);
    await schlaf(400);
    for (let runde = 0; runde < 2; runde++) {
      for (const p of spieler) await this.geben('platz', p, 0);
      await this.geben('croupier');
    }
    // Nebenwetten
    const offen = this.croupier[0];
    const nebenEv = [];
    for (const p of spieler) {
      const r = this.r[p], k = r.haende[0].karten; r.neben = {};
      if (r.paare) { const e = R.perfektePaare(k[0], k[1]); r.neben.paare = { art: e.art, zahlung: e.faktor ? r.paare * (e.faktor + 1) : 0 }; }
      if (r.drei) { const e = R.einundzwanzigPlusDrei(k[0], k[1], offen); r.neben.drei = { art: e.art, zahlung: e.faktor ? r.drei * (e.faktor + 1) : 0 }; }
      if (r.neben.paare?.zahlung || r.neben.drei?.zahlung) nebenEv.push({ t: 'neben', platz: p, ...r.neben });
    }
    if (nebenEv.length) { this.t.senden(nebenEv); await schlaf(1500); }
    // Versicherung bei Ass
    if (R.kartenWert(offen) === 11) {
      this.phase = 'versicherung'; this.ende = Date.now() + VERS_ZEIT;
      for (const p of spieler) if (this.t.plaetze[p]?.typ === 'bot') this.r[p].vers = -1;
      this.t.senden([{ t: 'versicherung' }]);
      while (Date.now() < this.ende && spieler.some((p) => !this.r[p].vers && !R.istBlackjack(this.r[p].haende[0].karten))) await schlaf(200);
      this.ende = 0;
    }
    const croupierBJ = R.istBlackjack(this.croupier);
    if (croupierBJ || R.kartenWert(offen) >= 10) {
      // Croupier schaut nach (Peek)
      if (croupierBJ) { this.verdeckt = false; this.t.senden([{ t: 'aufdecken' }, { t: 'croupierBJ' }]); await schlaf(1400); return this.auszahlen(spieler); }
      if (R.kartenWert(offen) === 11) { this.t.senden([{ t: 'keinBJ' }]); await schlaf(900); }
    }
    // Spieler nacheinander
    this.phase = 'spielen';
    for (const p of spieler) {
      const r = this.r[p];
      for (let h = 0; h < r.haende.length; h++) {
        const hand = r.haende[h];
        if (R.istBlackjack(hand.karten, hand.ausSplit)) { hand.fertig = true; if (h === 0 && r.haende.length === 1) this.t.botReaktion('blackjack', 0.5, 900, this.t.plaetze[p]?.typ === 'bot' ? p : -1); continue; }
        while (!hand.fertig) {
          const sitz = this.t.plaetze[p];
          const chips = sitz ? sitz.chips : 0;
          const erlaubt = R.aktionen(hand, r.haende.length, chips);
          if (!erlaubt.length) { hand.fertig = true; break; }
          this.dran = { p, h };
          let a;
          if (!sitz || sitz.typ === 'bot') {
            this.ende = 0; this.t.senden([{ t: 'dran', platz: p, hand: h }]);
            const pe = sitz ? sitz.pers : { tempo: 1, fehler: 0.05, risiko: 0.5 };
            const summe = R.wert(hand.karten).summe;
            await schlaf((600 + zufall() * 1300 + (summe >= 12 && summe <= 16 ? 900 : 0)) * pe.tempo);
            a = R.grundstrategie(hand, this.croupier[0], erlaubt);
            // Menschen weichen von der Grundstrategie ab: Vorsichtige bleiben öfter stehen, Zocker ziehen/verdoppeln mehr
            if (zufall() < pe.fehler && a !== 'teilen') {
              if (summe >= 12 && summe <= 16) a = pe.risiko > 0.55 ? 'ziehen' : 'stehen';
              else if (erlaubt.includes('verdoppeln') && summe >= 8 && summe <= 11 && pe.risiko < 0.4) a = 'ziehen';
            }
            if (a === 'verdoppeln' && sitz && sitz.chips < hand.einsatz) a = 'ziehen';
          } else {
            this.ende = Date.now() + (sitz.weg ? 1500 : ZUG_ZEIT);
            this.t.senden([{ t: 'dran', platz: p, hand: h }]);
            a = await new Promise((res) => {
              const to = setTimeout(() => res('stehen'), this.ende - Date.now());
              this.warte = { p, erlaubt, fertig: (x) => { clearTimeout(to); res(x); } };
            });
            this.warte = null;
          }
          await this.zug(p, h, a);
        }
      }
    }
    this.dran = null; this.ende = 0;
    // Croupier
    this.phase = 'croupier'; this.verdeckt = false;
    this.t.senden([{ t: 'aufdecken' }]); await schlaf(800);
    const brauchtCroupier = spieler.some((p) => this.r[p].haende.some((h) => R.wert(h.karten).summe <= 21 && !R.istBlackjack(h.karten, h.ausSplit)));
    if (brauchtCroupier) while (R.croupierZieht(this.croupier)) await this.geben('croupier');
    if (R.wert(this.croupier).summe > 21) this.t.botReaktion('croupierBust', 0.45, 700);
    await schlaf(500);
    return this.auszahlen(spieler);
  }

  async zug(p, h, a) {
    const r = this.r[p], hand = r.haende[h], sitz = this.t.plaetze[p];
    this.t.senden([{ t: 'zug', platz: p, hand: h, a }]);
    if (a === 'stehen') { hand.fertig = true; return; }
    if (a === 'ziehen') { await this.geben('platz', p, h); if (R.wert(hand.karten).summe >= 21) hand.fertig = true; return; }
    if (a === 'verdoppeln' || a === 'teilen') {
      if (sitz && sitz.typ === 'mensch') {
        const rest = await K.abbuchen(this.t.db, sitz.id, hand.einsatz);
        if (rest === null) { hand.fertig = hand.fertig || a === 'verdoppeln'; return; }
        sitz.chips = rest; this.t.offenPlus(sitz.id, hand.einsatz);
      } else if (sitz) sitz.chips -= hand.einsatz;
    }
    if (a === 'verdoppeln') {
      hand.einsatz *= 2; hand.verdoppelt = true;
      await this.geben('platz', p, h); hand.fertig = true; return;
    }
    if (a === 'teilen') {
      const ass = R.kartenWert(hand.karten[0]) === 11;
      const neu = { karten: [hand.karten.pop()], einsatz: hand.einsatz, ausSplit: true, splitAss: ass };
      hand.ausSplit = true; hand.splitAss = ass;
      r.haende.splice(h + 1, 0, neu);
      this.t.senden([{ t: 'geteilt', platz: p, hand: h }]);
      await schlaf(450);
      await this.geben('platz', p, h);
      await this.geben('platz', p, h + 1);
      if (ass) { hand.fertig = true; neu.fertig = true; }
    }
  }

  async auszahlen(spieler) {
    this.phase = 'auszahlung'; this.dran = null; this.verdeckt = false;
    const croupierBJ = R.istBlackjack(this.croupier);
    const ev = [];
    for (const p of spieler) {
      const r = this.r[p], sitz = this.t.plaetze[p];
      let zahlung = 0, einsatz = (r.paare || 0) + (r.drei || 0) + (r.vers > 0 ? r.vers : 0);
      const felder = { bj_h: 0, bj_g: 0, bj_bj: 0, bj_5k: 0, bj_s: 0, bj_pp: 0 };
      for (const h of r.haende) {
        einsatz += h.einsatz;
        const e = R.auswerten(h, this.croupier);
        h.erg = e.art; zahlung += e.zahlung;
        felder.bj_h++;
        if (e.zahlung > h.einsatz) felder.bj_g++;
        if (e.art === 'blackjack') felder.bj_bj++;
        if (e.zahlung > h.einsatz && h.karten.length >= 5) felder.bj_5k++;
      }
      if (r.vers > 0 && croupierBJ) zahlung += r.vers * 3;
      if (r.neben) {
        for (const k of ['paare', 'drei']) if (r.neben[k]?.zahlung) { zahlung += r.neben[k].zahlung; felder.bj_s++; }
        if (r.neben.paare?.art === 'Perfektes Paar') felder.bj_pp++;
      }
      const netto = zahlung - einsatz;
      ev.push({ t: 'ergebnis', platz: p, zahlung, netto, haende: r.haende.map((h) => h.erg) });
      if (sitz && sitz.typ === 'mensch') {
        if (zahlung) sitz.chips = await K.gutschrift(this.t.db, sitz.id, zahlung);
        this.t.offenSetzen(sitz.id, 0);
        this.t.ereignis(sitz.id, { einsatz, netto, felder });
        if (netto >= this.s.min * 10) this.t.botReaktion('grossGewinn', 0.55, 1500);
      } else if (sitz) {
        sitz.chips += zahlung;
        sitz.serie = netto > 0 ? Math.max(1, (sitz.serie || 0) + 1) : netto < 0 ? Math.min(-1, (sitz.serie || 0) - 1) : 0;
        sitz.pers.tilt = (sitz.pers.tilt || 0) * 0.85 + (netto < -sitz.chips * 0.15 ? (1 - sitz.pers.ruhe) * 0.5 : 0);
        if (netto > 0 && zufall() < 0.25) this.t.botReaktion('gewonnen', 0.6, 1000, p);
        else if (netto < -this.s.min * 4) this.t.botReaktion('verloren', 0.5, 1000, p);
        // wenig übrig: manche hören auf, andere holen Nachschub
        if (sitz.chips < this.s.min * 4) { if (zufall() < 0.5) sitz.gehtGleich = true; else sitz.chips += this.botChips(); }
      }
    }
    this.ende = Date.now() + 4200;
    this.t.senden(ev);
    await schlaf(4200);
  }

  async abraeumen() {
    this.t.senden([{ t: 'abraeumen' }]);
    await schlaf(700);
    // Menschen, die während der Runde gegangen sind, freigeben
    for (let i = 0; i < this.t.plaetze.length; i++) {
      const s = this.t.plaetze[i];
      if (s && s.typ === 'mensch' && s.weg) { this.r = {}; await this.t.platzFrei(i); }
    }
    for (let i = 0; i < this.t.plaetze.length; i++) { const s = this.t.plaetze[i]; if (s && s.typ === 'bot' && s.gehtGleich) this.t.botGeht(i); }
    this.r = {};
    this.t.botsWechsel();
  }
}
