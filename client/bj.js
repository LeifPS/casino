// Blackjack im Browser: 3D-Tisch, Karten austeilen, Chips setzen, Aktionen
import { THREE, modell, modellTeile, fliegen, tween, ease } from './szene.js';
import { bjFilz, bjPunkt, BJ_WINKEL, chipBild, CHIP_WERTE, chipTexturen } from './texturen.js';
import { karte3d, karteSetzen, qKarte, umdrehen, ChipStapel, chip3d, CHIP_SKALA } from './objekte.js';
import { el, fmt, kurz, chips, toast } from './ui.js';
import { avatarSvg } from './avatar.js';
import { sessel } from './tischansicht.js';
import { ton } from './ton.js';

const H = 0.78;
const V = (x, y, h = 0) => new THREE.Vector3(x, H + h, -y);
const SCHUH = V(0.8, 0.34, 0.1);
const ABLAGE = V(-0.82, 0.3, 0.06);
const RACK = V(0, 0.43, 0.04);
const CROUPIER_AV = { g: 'w', h: 1, f: 1, hf: 1, a: 2, b: 0, k: 2, kf: 7, br: 0, hg: 5 };

export class BlackjackSpiel {
  constructor(a) {
    this.a = a; this.b = a.buehne; this.drehen = false;
    this.karten = {}; this.croupierKarten = []; this.stapel = {}; this.blasen = {}; this.chipWahl = 0; this.letzterZustand = null;
    this.croupierBlase = null; this.ablauf = Promise.resolve();
  }
  kamera() { return { mitte: new THREE.Vector3(0, H, 0.08), breite: 2.7, tiefe: 1.25, neigung: 63, oben: 120, unten: 150 }; }
  sitzAnker(p) { const q = bjPunkt(p, 1.36); return V(q.x, q.y, 0.06); }
  sitzChips(p, s) { return s.chips; }

  aufbauen(z) {
    const tisch = modell('blackjacktisch');
    tisch.traverse((o) => { if (o.isMesh && o.material && o.material.name === 'Filz') { o.material = o.material.clone(); o.material.map = bjFilz(z.tisch.stufe); o.material.color.set('#fff'); o.material.roughness = 0.92; this.filz = o; }
      // Chip-Tablett: dunkles, gebürstetes Metall statt grauem Chrom, damit die Chips leuchten
      if (o.isMesh && o.material && o.material.name === 'Chrom') { o.material = o.material.clone(); o.material.color.set('#3a3f47'); o.material.metalness = 0.85; o.material.roughness = 0.32; o.receiveShadow = true; }
    });
    this.b.wurzel.add(tisch);
    for (let p = 0; p < 5; p++) { const q = bjPunkt(p, 1.9); sessel(this.b.wurzel, q.x, -q.y, 0, -0.62).scale.setScalar(0.78); }
    this.rackFuellen();
    // Croupier (Porträt hinter dem Tisch)
    const cr = el('div', { class: 'sitz' }, el('div', { class: 'karte-sitz' }, el('div', { class: 'av', html: avatarSvg(CROUPIER_AV) }), el('div', { class: 'schild' }, el('div', { class: 'n' }, 'Croupière'), el('div', { class: 'c', style: 'color:var(--text2)' }, 'Mia'))));
    this.b.anheften(cr, V(0, 0.66, 0.12));
    this.croupierWert = el('div', { class: 'wert-blase versteckt' });
    this.b.anheften(this.croupierWert, V(0, 0.13, 0.02));
    for (let p = 0; p < 5; p++) {
      this.stapel[p] = { haupt: new ChipStapel(this.b.wurzel, this.spot(p, 'haupt')), paare: new ChipStapel(this.b.wurzel, this.spot(p, 'paare')), drei: new ChipStapel(this.b.wurzel, this.spot(p, 'drei')) };
    }
    // Tippen auf den Filz zum Setzen
    this.b.renderer.domElement.addEventListener('pointerup', (e) => this.tippen(e));
    this.uiBauen(z);
  }
  spot(p, feld) {
    const q = feld === 'haupt' ? bjPunkt(p, 0.8) : feld === 'paare' ? bjPunkt(p, 0.93, -7.5) : bjPunkt(p, 0.93, 7.5);
    return V(q.x, q.y, 0.001);
  }
  // Rack des Croupiers: liegende Chips in den Mulden (instanziert für gute Leistung)
  rackFuellen() {
    const werte = CHIP_WERTE.slice(4, 14);
    const teile = modellTeile('chip');
    const sk = CHIP_SKALA * 0.8, dicke = 0.0033 * sk;
    werte.forEach((w, k) => {
      const t = chipTexturen(w);
      // jede Mulde unterschiedlich voll, wie bei einem echten Croupier
      const n = 14 + ((k * 7) % 9);
      for (const m of teile) {
        const mat = new THREE.MeshPhysicalMaterial({ map: m.name === 'ChipFlaeche' ? t.flaeche : t.rand, color: 0xd8d8d8, roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.5 });
        const inst = new THREE.InstancedMesh(m.geo, mat, n);
        const d = new THREE.Object3D();
        for (let i = 0; i < n; i++) {
          // Chips liegen als ordentliche Rolle hochkant in der Mulde, nur um die eigene Achse leicht verdreht
          d.position.set(-0.297 + k * 0.066, H + 0.031, -0.425 - 0.048 + i * dicke * 1.02);
          d.rotation.set(Math.PI / 2 - 0.05, i === n - 1 ? 0 : ((i * 2.399) % 6.283), 0, 'XYZ');
          d.scale.setScalar(sk); d.updateMatrix();
          inst.setMatrixAt(i, d.matrix);
        }
        inst.castShadow = true; inst.receiveShadow = true; this.b.wurzel.add(inst);
      }
    });
  }

  uiBauen(z) {
    const s = z.tisch.stufe;
    const werte = CHIP_WERTE.filter((w) => w >= s.min && w <= s.max).slice(0, 5);
    if (werte.length < 5) for (const w of CHIP_WERTE) if (w > s.min && !werte.includes(w) && werte.length < 5 && w <= s.max * 2) werte.push(w);
    this.werte = werte.sort((a, b) => a - b);
    this.chipLeiste = el('div', { class: 'chipleiste' });
    this.werte.forEach((w, i) => {
      const b = el('button', { class: 'wahl-chip' + (i === 0 ? ' an' : ''), onclick: () => { ton('chip'); this.chipWahl = i; [...this.chipLeiste.children].forEach((c, j) => c.classList.toggle('an', j === i)); } });
      b.append(chipBild(w)); this.chipLeiste.append(b);
    });
    const k = (t, cls, f) => el('button', { class: 'aktion ' + cls, onclick: () => { ton('klick'); f(); } }, t);
    this.knWetten = el('div', { class: 'reihe' },
      k('Löschen', '', () => this.a.senden({ t: 'loeschen' })), k('Wiederholen', '', () => this.a.senden({ t: 'wiederholen' })),
      k('Verdoppeln', '', () => this.a.senden({ t: 'verdoppeln_einsatz' })), this.knGeben = k('Geben', 'gruen', () => this.a.senden({ t: 'geben' })));
    this.knSpiel = el('div', { class: 'reihe' },
      this.kTeilen = k('Teilen', '', () => this.zug('teilen')), this.kVerdoppeln = k('Verdoppeln', 'gold', () => this.zug('verdoppeln')),
      this.kStehen = k('Stehen', 'rot', () => this.zug('stehen')), this.kZiehen = k('Ziehen', 'gruen', () => this.zug('ziehen')));
    this.knVers = el('div', { class: 'reihe' }, el('div', { class: 'titel', style: 'align-self:center;font-size:20px;margin-right:8px' }, 'Versicherung?'),
      k('Nein', 'rot', () => this.a.senden({ t: 'versicherung', ja: false })), k('Ja', 'gruen', () => this.a.senden({ t: 'versicherung', ja: true })));
    this.knSitzen = el('div', { class: 'reihe' }, k('Hinsetzen', 'gruen', () => this.a.senden({ t: 'hinsetzen', platz: -1 })));
    this.hinweis = el('div', { class: 'titel', style: 'text-align:right;font-size:18px;color:var(--text2);padding:6px' });
    this.a.aktionen.append(this.chipLeiste, this.knWetten, this.knSpiel, this.knVers, this.knSitzen, this.hinweis);
  }
  zug(a) { this.a.senden({ t: 'zug', a }); this.knSpiel.querySelectorAll('button').forEach((b) => b.disabled = true); }

  tippen(e) {
    const z = this.a.z; if (!z || z.phase !== 'wetten' || z.ich < 0) return;
    const t = this.b.treffer(e, [this.filz]); if (!t) return;
    const p = z.ich;
    let feld = 'haupt', best = 1e9;
    for (const f of ['haupt', 'paare', 'drei']) { const d = t.point.distanceTo(this.spot(p, f)); if (d < best) { best = d; feld = f; } }
    if (best > 0.2) feld = 'haupt';
    ton('chip');
    this.a.senden({ t: 'setzen', feld, betrag: this.werte[this.chipWahl] });
  }

  /* ---------- Karten ---------- */
  kartenPos(p, h, i, nHaende) {
    const tang = (BJ_WINKEL[p] + 90) * Math.PI / 180;
    const basis = bjPunkt(p, 0.66);
    const breit = nHaende > 1 ? (h - (nHaende - 1) / 2) * 0.19 : 0;
    const x = basis.x + Math.cos(tang) * breit + i * 0.034, y = basis.y + Math.sin(tang) * breit + i * 0.045;
    return V(x, y, 0.002 + i * 0.0012);
  }
  kartenDreh(p) { return -(BJ_WINKEL[p] - 270) * Math.PI / 180 * 0.6; }
  croupierPos(i, n) { return V((i - (Math.max(n, 2) - 1) / 2) * 0.1, 0.24, 0.002 + i * 0.001); }

  async karteGeben(ziel, k, verdeckt, dreh) {
    const c = karte3d(verdeckt || k === undefined ? -1 : k);
    c.position.copy(SCHUH); c.quaternion.copy(qKarte(false, Math.PI * 0.6));
    this.b.wurzel.add(c);
    ton('karte');
    await fliegen(c, ziel, { dauer: 380, hoehe: 0.07, dreh: qKarte(!verdeckt, dreh) });
    return c;
  }

  zustand(z, ev, erst) {
    // Ereignisse nacheinander abspielen (Animationen), dann Zustand abgleichen
    this.ablauf = this.ablauf.then(() => this.verarbeiten(z, ev, erst)).catch((e) => console.error(e));
  }

  async verarbeiten(z, ev, erst) {
    const alt = this.letzterZustand; this.letzterZustand = z;
    for (const e of ev) {
      if (e.t === 'wetten') { if (z.mischen) { ton('mischen'); this.a.mitteilung('Neu gemischt'); } }
      if (e.t === 'gesetzt' && e.platz !== undefined) ton('chip');
      if (e.t === 'versicherung' && z.ich >= 0 && z.bj[z.ich]) this.a.mitteilung('Versicherung?', 'Der Croupier zeigt ein Ass');
      if (e.t === 'croupierBJ') this.a.mitteilung('Blackjack', 'für den Croupier', '', 1600);
      if (e.t === 'neben' && z.ich === e.platz) { const t = [e.paare?.art, e.drei?.art].filter(Boolean).join(' + '); this.a.mitteilung(t, '+' + chips((e.paare?.zahlung || 0) + (e.drei?.zahlung || 0)), 'gold'); ton('gewinn'); }
      if (e.t === 'dran' && e.platz === z.ich) { ton('dran'); }
    }
    // Chips abgleichen
    for (let p = 0; p < 5; p++) {
      const d = z.bj[p] || { haupt: 0, paare: 0, drei: 0 };
      const hatGesetzt = ev.some((e) => e.t === 'gesetzt' && e.platz === p);
      const sitzPos = this.sitzAnker(p);
      for (const f of ['haupt', 'paare', 'drei']) {
        let betrag = d[f] || 0;
        if (f === 'haupt' && d.haende && d.haende.length) betrag = d.haende[0].einsatz; // verdoppelt
        if (z.phase === 'auszahlung') continue;
        if (this.stapel[p][f].betrag !== betrag) this.stapel[p][f].setzen(betrag, hatGesetzt, sitzPos);
      }
    }
    // Karten: neue Karten austeilen (nacheinander, wie vom Server gesendet)
    const karteEv = ev.filter((e) => e.t === 'karte');
    if (ev.some((e) => e.t === 'geteilt')) await this.teilenAnimieren(z);
    for (let p = 0; p < 5; p++) {
      const d = z.bj[p]; if (!d || !d.haende) continue;
      d.haende.forEach((h, hi) => {
        h.karten.forEach((k, i) => {
          const key = p + ':' + hi + ':' + i;
          if (this.karten[key]) return;
          const pos = this.kartenPos(p, hi, i, d.haende.length);
          if (!erst && karteEv.some((e) => e.ziel === 'platz' && e.platz === p && e.hand === hi)) {
            this.karten[key] = { k, wird: this.karteGeben(pos, k, false, this.kartenDreh(p)).then((c) => (this.karten[key].c = c)) };
          } else {
            const c = karte3d(k); c.position.copy(pos); c.quaternion.copy(qKarte(true, this.kartenDreh(p))); this.b.wurzel.add(c);
            this.karten[key] = { k, c };
          }
        });
      });
    }
    // Croupier
    const ck = z.croupier.karten, n = ck.length + (z.croupier.verdeckt ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const sichtbar = i < ck.length ? ck[i] : -1;
      const vorhanden = this.croupierKarten[i];
      if (!vorhanden) {
        const pos = this.croupierPos(i, n);
        if (!erst && karteEv.some((e) => e.ziel === 'croupier')) {
          const ent = { k: sichtbar };
          this.croupierKarten[i] = ent;
          ent.wird = this.karteGeben(pos, sichtbar, sichtbar < 0, 0).then((c) => (ent.c = c));
        } else {
          const c = karte3d(sichtbar); c.position.copy(pos); c.quaternion.copy(qKarte(sichtbar >= 0, 0)); this.b.wurzel.add(c);
          this.croupierKarten[i] = { k: sichtbar, c };
        }
      } else if (vorhanden.k < 0 && sichtbar >= 0) {
        vorhanden.k = sichtbar;
        await vorhanden.wird; ton('aufdecken');
        await umdrehen(vorhanden.c, sichtbar, 0);
      }
    }
    // Croupier-Karten zentrieren, wenn weitere dazukommen
    this.croupierKarten.forEach((ent, i) => { if (ent.c) { const ziel = this.croupierPos(i, this.croupierKarten.length); if (ent.c.position.distanceTo(ziel) > 0.002) fliegen(ent.c, ziel, { dauer: 200, hoehe: 0 }); } });
    await Promise.all(Object.values(this.karten).map((x) => x.wird).filter(Boolean).concat(this.croupierKarten.map((x) => x && x.wird).filter(Boolean)));
    // Ergebnisse
    const erg = ev.filter((e) => e.t === 'ergebnis');
    if (erg.length) await this.auszahlen(z, erg);
    if (ev.some((e) => e.t === 'abraeumen')) await this.abraeumen();
    this.anzeigen(z);
  }

  async teilenAnimieren(z) {
    // alle Karten des Platzes neu legen
    for (let p = 0; p < 5; p++) {
      const d = z.bj[p]; if (!d || !d.haende || d.haende.length < 2) continue;
      const vorhanden = Object.keys(this.karten).filter((k) => k.startsWith(p + ':')).map((k) => this.karten[k]);
      for (const k of Object.keys(this.karten)) if (k.startsWith(p + ':')) delete this.karten[k];
      d.haende.forEach((h, hi) => h.karten.forEach((kk, i) => {
        const v = vorhanden.findIndex((x) => x.k === kk && x.c);
        if (v >= 0 && i === 0) { const ent = vorhanden.splice(v, 1)[0]; this.karten[p + ':' + hi + ':' + i] = ent; fliegen(ent.c, this.kartenPos(p, hi, i, d.haende.length), { dauer: 300, hoehe: 0.04 }); }
      }));
      for (const r of vorhanden) if (r.c) this.b.wurzel.remove(r.c);
    }
    ton('karte');
    await new Promise((r) => setTimeout(r, 320));
  }

  async auszahlen(z, erg) {
    for (const e of erg) {
      const p = e.platz, st = this.stapel[p];
      const sitz = this.sitzAnker(p);
      const ich = p === z.ich;
      if (e.zahlung > 0) {
        const einsatz = st.haupt.betrag + st.paare.betrag + st.drei.betrag;
        if (e.zahlung > einsatz) { st.haupt.setzen(st.haupt.betrag + (e.zahlung - einsatz), true, RACK); ton('chips'); }
        if (ich) { if (e.netto > 0) { this.a.mitteilung(e.haende.includes('blackjack') ? 'Blackjack!' : 'Gewonnen', '+' + chips(e.netto), 'gold'); ton('gewinnGross'); } else if (e.netto === 0) this.a.mitteilung('Unentschieden'); }
        this.a.sitzStatus(p, e.netto > 0 ? '+' + kurz(e.netto) : 'Push', e.netto > 0 ? 'gold' : '');
        this.a.sitzGewinner(p, e.netto > 0);
        setTimeout(() => { for (const f of ['haupt', 'paare', 'drei']) st[f].wegschieben(sitz); }, 1300);
      } else {
        if (ich) { this.a.mitteilung('Verloren', '', '', 1200); ton('verloren'); }
        this.a.sitzStatus(p, 'Verloren', 'rot');
        setTimeout(() => { for (const f of ['haupt', 'paare', 'drei']) st[f].wegschieben(RACK); ton('chips'); }, 700);
      }
    }
    await new Promise((r) => setTimeout(r, 400));
  }

  async abraeumen() {
    const alle = [...Object.values(this.karten).map((x) => x.c), ...this.croupierKarten.map((x) => x && x.c)].filter(Boolean);
    this.karten = {}; this.croupierKarten = [];
    for (let p = 0; p < 5; p++) { this.a.sitzStatus(p, ''); this.a.sitzGewinner(p, false); for (const f of ['haupt', 'paare', 'drei']) this.stapel[p][f].setzen(0); }
    await Promise.all(alle.map((c, i) => fliegen(c, ABLAGE.clone().add(new THREE.Vector3(0, i * 0.001, 0)), { dauer: 380, hoehe: 0.1, dreh: qKarte(false, -0.4), verz: i * 30 })));
    for (const c of alle) this.b.wurzel.remove(c);
  }

  /* ---------- Anzeige ---------- */
  anzeigen(z) {
    const ich = z.ich, meine = ich >= 0 ? z.bj[ich] : null;
    const wetten = z.phase === 'wetten';
    this.chipLeiste.classList.toggle('versteckt', !(wetten && ich >= 0));
    this.knWetten.classList.toggle('versteckt', !(wetten && ich >= 0));
    this.knSitzen.classList.toggle('versteckt', ich >= 0);
    const meinZug = z.phase === 'spielen' && z.dran && +z.dran.p === ich;
    this.knSpiel.classList.toggle('versteckt', !meinZug);
    if (meinZug) {
      for (const [k, a] of [[this.kZiehen, 'ziehen'], [this.kStehen, 'stehen'], [this.kVerdoppeln, 'verdoppeln'], [this.kTeilen, 'teilen']]) k.disabled = !z.aktionen.includes(a);
    }
    const vers = z.phase === 'versicherung' && meine && !meine.vers && meine.haende && meine.haende.length;
    this.knVers.classList.toggle('versteckt', !vers);
    if (wetten && meine) {
      this.knGeben.disabled = !meine.haupt || meine.bereit;
      this.knGeben.textContent = meine.bereit ? 'Bereit' : 'Geben';
    } else if (wetten) this.knGeben.disabled = true;
    const wieder = this.knWetten.children[1]; wieder.disabled = !z.letzte || (meine && meine.haupt > 0);
    this.knWetten.children[0].disabled = !(meine && meine.haupt); this.knWetten.children[2].disabled = !(meine && meine.haupt);
    this.hinweis.textContent = ich < 0 ? '' : wetten ? (meine && meine.haupt ? '' : 'Tippe auf dein Feld, um zu setzen') : (!meinZug && z.phase === 'spielen' && z.dran ? (z.plaetze[z.dran.p]?.name || '') + ' ist dran' : '');
    // Countdown
    if (wetten) this.a.countdownZeigen('Einsätze bitte', z.ende, 15000); else this.a.countdownZeigen('', 0);
    // Timer am Platz
    if (z.phase === 'spielen' && z.dran && z.ende) this.a.timer(+z.dran.p, z.ende, 15000);
    else if (z.phase === 'versicherung' && ich >= 0) this.a.timer(-1); else this.a.timer(-1);
    for (let p = 0; p < 5; p++) {
      this.a.sitzKlasse(p, 'dran', z.phase === 'spielen' && z.dran && +z.dran.p === p);
      const d = z.bj[p];
      if (wetten) this.a.sitzStatus(p, d && d.bereit ? 'Bereit' : '', d && d.bereit ? 'gruen' : '');
    }
    // Wert-Blasen
    for (const k in this.blasen) { this.b.loesen(this.blasen[k]); delete this.blasen[k]; }
    for (let p = 0; p < 5; p++) {
      const d = z.bj[p]; if (!d || !d.haende) continue;
      d.haende.forEach((h, hi) => {
        if (!h.karten.length) return;
        const w = h.wert.summe; const bj = h.karten.length === 2 && w === 21 && d.haende.length === 1;
        const txt = bj ? 'BJ' : w > 21 ? w : (h.wert.weich && w < 21 && !h.fertig ? (w - 10) + '/' + w : w);
        const b = el('div', { class: 'wert-blase' + (w > 21 ? ' bust' : bj ? ' bj' : '') }, String(txt));
        const pos = this.kartenPos(p, hi, h.karten.length - 1, d.haende.length).add(new THREE.Vector3(0.05, 0, 0.03));
        this.blasen[p + ':' + hi] = this.b.anheften(b, pos);
      });
    }
    const cw = z.croupier.wert.summe;
    this.croupierWert.classList.toggle('versteckt', !z.croupier.karten.length);
    this.croupierWert.className = 'wert-blase' + (cw > 21 ? ' bust' : '') + (z.croupier.karten.length ? '' : ' versteckt');
    this.croupierWert.textContent = cw;
  }
  ticken() {
    const z = this.a.z; if (!z) return;
    if (z.phase === 'wetten') this.a.countdownZeigen('Einsätze bitte', z.ende, 15000);
  }
}
