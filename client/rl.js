// Roulette im Browser: Kessel mit drehendem Rotor, Kugel, Tableau zum Antippen
import { THREE, modell, tween, ease, fliegen } from './szene.js';
import { rlFilz, RL_FILZ, rlAusWelt, rlFeld, rlPunkt, kesselTexturen, chipBild, CHIP_WERTE } from './texturen.js';
import { ChipStapel } from './objekte.js';
import { KESSEL, WETTEN, farbeVon } from '../src/spiele/roulette.js';
import { el, fmt, kurz, chips, toast } from './ui.js';
import { avatarSvg } from './avatar.js';
import { sessel } from './tischansicht.js';
import { ton, kugelRollen } from './ton.js';

const H = 0.78;
const V = (x, y, h = 0) => new THREE.Vector3(x, H + h, -y);
const KX = -0.66, KH = 0.807;
const SITZE = [[0.42, -0.78], [1.02, -0.76], [1.5, -0.05], [1.02, 0.78], [0.42, 0.78], [-0.18, -0.78]];
const CROUPIER_AV = { g: 'm', h: 2, f: 2, hf: 0, a: 0, b: 2, k: 2, kf: 7, br: 0, hg: 5 };

export class RouletteSpiel {
  constructor(a) {
    this.a = a; this.b = a.buehne; this.drehen = true;
    this.chipWahl = 0; this.stapel = {}; this.marker = null; this.kugelAnim = null; this.rotorWinkel = 0; this.rotorTempo = 0.25;
    this.ablauf = Promise.resolve(); this.letzteDrehung = 0;
  }
  kamera() { return { mitte: new THREE.Vector3(0.0, H, 0.05), breite: 2.8, tiefe: 1.45, neigung: 64, oben: 100, unten: 190 }; }
  sitzAnker(p) { const s = SITZE[p] || SITZE[0]; return V(s[0], s[1], 0.06); }

  aufbauen(z) {
    const tisch = modell('roulettetisch');
    tisch.traverse((o) => { if (o.isMesh && o.material?.name === 'Filz') { o.material = o.material.clone(); o.material.map = rlFilz(z.tisch.stufe); o.material.color.set('#fff'); o.material.roughness = 0.92; this.filz = o; } });
    this.b.wurzel.add(tisch);
    const kessel = modell('roulettekessel');
    kessel.position.set(KX, KH, 0);
    const tex = kesselTexturen();
    kessel.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.name === 'Zahlenring') { o.material = o.material.clone(); o.material.map = tex.zahlen; o.material.color.set('#fff'); o.material.roughness = 0.3; }
      if (o.material.name === 'Faecher') { o.material = o.material.clone(); o.material.map = tex.faecher; o.material.color.set('#fff'); o.material.roughness = 0.5; }
    });
    this.rotor = kessel.getObjectByName('Rotor');
    this.kessel = kessel;
    this.b.wurzel.add(kessel);
    this.kugel = modell('kugel'); this.kugel.scale.setScalar(1.25); this.kugel.visible = false;
    kessel.add(this.kugel);
    for (const [x, y] of SITZE) sessel(this.b.wurzel, x * 1.12, -y * 1.18, 0.4, 0).scale.setScalar(0.75);
    const cr = el('div', { class: 'sitz' }, el('div', { class: 'karte-sitz' }, el('div', { class: 'av', html: avatarSvg(CROUPIER_AV) }), el('div', { class: 'schild' }, el('div', { class: 'n' }, 'Croupier'), el('div', { class: 'c', style: 'color:var(--text2)' }, 'Luca'))));
    this.b.anheften(cr, V(-0.66, 0.66, 0.1));
    // Gewinnmarke (Dolly)
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.06, 24), new THREE.MeshStandardMaterial({ color: '#f5f0e0', metalness: 0.2, roughness: 0.3 }));
    const kopf = new THREE.Mesh(new THREE.SphereGeometry(0.02, 20, 12), new THREE.MeshStandardMaterial({ color: '#ffd34d', metalness: 0.8, roughness: 0.25 }));
    kopf.position.y = 0.035; m.add(kopf); m.castShadow = true; m.visible = false; this.b.wurzel.add(m); this.marker = m;
    this.b.beiFrame.add((dt) => this.frame(dt));
    this.b.renderer.domElement.addEventListener('pointerup', (e) => this.tippen(e));
    this.uiBauen(z);
  }

  uiBauen(z) {
    const s = z.tisch.stufe;
    this.werte = CHIP_WERTE.filter((w) => w >= s.min && w <= s.max).slice(0, 5);
    this.chipLeiste = el('div', { class: 'chipleiste' });
    this.werte.forEach((w, i) => {
      const b = el('button', { class: 'wahl-chip' + (i === 0 ? ' an' : ''), onclick: () => { ton('chip'); this.chipWahl = i; [...this.chipLeiste.children].forEach((c, j) => c.classList.toggle('an', j === i)); } });
      b.append(chipBild(w)); this.chipLeiste.append(b);
    });
    const k = (t, cls, f) => el('button', { class: 'aktion ' + cls, onclick: () => { ton('klick'); f(); } }, t);
    this.kn = el('div', { class: 'reihe' },
      this.kRueck = k('Zurück', '', () => this.a.senden({ t: 'rueckgaengig' })), this.kLoeschen = k('Löschen', '', () => this.a.senden({ t: 'loeschen' })),
      this.kWieder = k('Wiederholen', '', () => this.a.senden({ t: 'wiederholen' })), this.kDoppel = k('Verdoppeln', '', () => this.a.senden({ t: 'verdoppeln' })),
      this.kFertig = k('Fertig', 'gruen', () => this.a.senden({ t: 'bereit' })));
    this.summe = el('div', { class: 'titel', style: 'text-align:right;font-size:18px;padding:4px 6px;color:#ffd34d' });
    this.a.aktionen.append(this.summe, this.chipLeiste, this.kn);
    this.verlauf = el('div', { class: 'rl-verlauf' });
    this.a.ebene.append(this.verlauf);
  }

  tippen(e) {
    const z = this.a.z; if (!z || z.phase !== 'wetten' || z.ich < 0) return;
    const t = this.b.treffer(e, [this.filz]); if (!t || !t.uv) return;
    const F = RL_FILZ;
    const x = F.minx + t.uv.x * (F.maxx - F.minx), y = F.maxy - t.uv.y * (F.maxy - F.miny);
    const { u, v } = rlAusWelt(x, y);
    const k = rlFeld(u, v);
    if (!k || !WETTEN[k]) return;
    ton('chip');
    this.a.senden({ t: 'setzen', k, betrag: this.werte[this.chipWahl] });
  }

  /* ---------- Chips ---------- */
  stapelFuer(p, k) {
    const key = p + '|' + k;
    if (!this.stapel[key]) {
      const pt = rlPunkt(k);
      const off = (p - 2.5) * 0.008;
      this.stapel[key] = new ChipStapel(this.b.wurzel, V(pt.x + off, pt.y + off * 0.6, 0.001), { spalten: 14, maxChips: 14 });
    }
    return this.stapel[key];
  }
  chipsAbgleichen(z, ev) {
    const gesehen = new Set();
    for (const p in z.wetten) {
      const gesetzt = ev.some((e) => e.t === 'gesetzt' && e.platz === +p);
      for (const w of z.wetten[p]) {
        const st = this.stapelFuer(+p, w.k); gesehen.add(p + '|' + w.k);
        if (st.betrag !== w.b) st.setzen(w.b, gesetzt, this.sitzAnker(this.a.anzeigePlatz(+p)));
      }
    }
    for (const key in this.stapel) if (!gesehen.has(key) && this.stapel[key].betrag) { this.stapel[key].setzen(0); }
  }

  zustand(z, ev, erst) { this.ablauf = this.ablauf.then(() => this.verarbeiten(z, ev, erst)).catch((e) => console.error(e)); }

  async verarbeiten(z, ev, erst) {
    if (z.phase === 'wetten' && ev.some((e) => e.t === 'wetten')) { this.marker.visible = false; for (const k in this.stapel) this.stapel[k].setzen(0); this.ergebnisWeg(); }
    if (z.phase !== 'auszahlung') this.chipsAbgleichen(z, ev);
    if (z.dreh && z.dreh.start !== this.letzteDrehung && (z.phase === 'drehen')) { this.letzteDrehung = z.dreh.start; this.a.mitteilung('Nichts geht mehr', '', '', 1400); this.drehung(z.dreh, z.ergebnis); }
    if (erst && z.phase === 'auszahlung' && z.ergebnis !== null) this.kugelInFach(z.ergebnis);
    const zahl = ev.find((e) => e.t === 'zahl');
    if (zahl) await this.auszahlen(z, zahl, ev.filter((e) => e.t === 'ergebnis'));
    this.anzeigen(z);
  }

  /* ---------- Kessel & Kugel ---------- */
  frame(dt) {
    if (this.kugelAnim) this.kugelAnim(dt);
    else { this.rotorWinkel += this.rotorTempo * dt; if (this.fachGesperrt !== undefined) this.kugelInFach(this.fachGesperrt, true); }
    if (this.rotor) this.rotor.rotation.y = this.rotorWinkel;
  }
  fachWinkel(n) { const k = KESSEL.indexOf(n); return (k + 0.5) * Math.PI * 2 / 37; }
  kugelSetzen(r, h, alpha) { this.kugel.position.set(r * Math.cos(alpha), h, -r * Math.sin(alpha)); }
  kugelInFach(n, still = false) {
    this.fachGesperrt = n; this.kugel.visible = true;
    this.kugelSetzen(0.226, 0.046, this.fachWinkel(n) + this.rotorWinkel);
  }
  drehung(d, ergebnis) {
    const start = d.start - (this.a.z.jetzt - Date.now()); // auf lokale Zeit umrechnen
    const D = d.dauer / 1000, dir = d.richtung;
    const beta0 = this.rotorWinkel, alpha0 = d.kugel;
    const wR = 1.6, wB = 11;
    const beta = (t) => beta0 + dir * (wR * t - 0.045 * t * t);
    const alphaNat = (t) => alpha0 - dir * (wB * t - wB * t * t / (2 * D * 1.05));
    const ziel = this.fachWinkel(ergebnis) + beta(D);
    let korr = ziel - alphaNat(D); korr = ((korr % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI; // kleinste Korrektur
    const rollen = kugelRollen();
    this.fachGesperrt = undefined; this.kugel.visible = true;
    let letzterHuepfer = 0;
    this.kugelAnim = () => {
      const t = Math.max(0, (Date.now() - start) / 1000);
      if (t >= D) {
        this.kugelAnim = null; rollen.stopp(); this.rotorWinkel = beta(D); this.rotorTempo = dir * (wR - 0.09 * D) * 0.7;
        this.kugelInFach(ergebnis); return;
      }
      this.rotorWinkel = beta(t);
      const p = t / D;
      const s = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
      const k = s(0.62, 0.97, p);
      const alpha = alphaNat(t) + korr * k;
      // Radius: Laufbahn → Rauten (Hüpfer) → Fach
      let r = 0.372 - 0.03 * s(0.45, 0.68, p) - 0.116 * s(0.66, 0.9, p);
      let h = 0.097 - 0.02 * s(0.45, 0.68, p) - 0.031 * s(0.66, 0.9, p);
      if (p > 0.66 && p < 0.95) {
        const hup = Math.abs(Math.sin((p - 0.66) * 38)) * 0.012 * (1 - s(0.66, 0.95, p));
        h += hup;
        if (hup < 0.0015 && t - letzterHuepfer > 0.18) { letzterHuepfer = t; ton('kugelFall'); }
      }
      this.kugelSetzen(r, h, alpha);
      rollen.tempo(Math.max(0, 1 - p * 1.1));
    };
  }

  /* ---------- Auszahlung ---------- */
  async auszahlen(z, zahl, erg) {
    const n = zahl.zahl;
    this.verlaufZeigen(z.verlauf);
    // Ergebnisanzeige
    this.ergebnisWeg();
    this.ergebnisEl = el('div', { class: 'rl-ergebnis ' + zahl.farbe }, String(n));
    this.a.ebene.append(this.ergebnisEl);
    ton('kugelFall');
    const pt = rlPunkt('z:' + n);
    this.marker.position.copy(V(pt.x, pt.y, 0.04)); this.marker.visible = true;
    tween(400, (p) => { this.marker.position.y = H + 0.03 + 0.25 * (1 - p); }, ease.aus);
    await new Promise((r) => setTimeout(r, 900));
    // Verlierer abräumen, Gewinner auszahlen
    const croupier = V(-0.3, 0.45, 0.02);
    const gewinner = new Set();
    for (const p in z.gewinne || {}) for (const k of z.gewinne[p].gewinner) gewinner.add(p + '|' + k);
    let weg = false;
    for (const key in this.stapel) {
      const st = this.stapel[key]; if (!st.betrag) continue;
      if (!gewinner.has(key)) { st.wegschieben(croupier, 650); weg = true; }
    }
    if (weg) ton('chips');
    await new Promise((r) => setTimeout(r, 800));
    for (const key of gewinner) {
      const st = this.stapel[key]; if (!st) continue;
      const [p, k] = key.split('|');
      const quote = WETTEN[k].quote;
      st.setzen(st.betrag * (quote + 1), true, croupier);
    }
    if (gewinner.size) ton('chips');
    const ich = z.ich;
    for (const e of erg) {
      if (e.platz === ich) {
        if (e.netto > 0) { this.a.mitteilung('Gewonnen!', '+' + chips(e.netto), 'gold', 2200); ton('gewinnGross'); }
        else if (e.zahlung > 0) this.a.mitteilung('Fast …', 'zurück: ' + chips(e.zahlung));
        else ton('verloren');
      }
      if (e.netto > 0) { this.a.sitzStatus(e.platz, '+' + kurz(e.netto), 'gold'); this.a.sitzGewinner(e.platz, true); }
    }
    await new Promise((r) => setTimeout(r, 1500));
    for (const key of gewinner) { const st = this.stapel[key]; if (!st) continue; const p = +key.split('|')[0]; st.wegschieben(this.sitzAnker(this.a.anzeigePlatz(p)), 650); }
    setTimeout(() => { for (let p = 0; p < 6; p++) { this.a.sitzStatus(p, ''); this.a.sitzGewinner(p, false); } }, 2500);
  }
  ergebnisWeg() { if (this.ergebnisEl) { this.ergebnisEl.remove(); this.ergebnisEl = null; } }
  verlaufZeigen(v) {
    this.verlauf.innerHTML = '';
    for (const n of v.slice(-12).reverse()) this.verlauf.append(el('div', { class: 'z ' + farbeVon(n) }, String(n)));
  }

  anzeigen(z) {
    if (!this.verlaufGezeigt) { this.verlaufZeigen(z.verlauf); this.verlaufGezeigt = true; }
    const ich = z.ich, meine = ich >= 0 ? (z.wetten[ich] || []) : [];
    const wetten = z.phase === 'wetten' && ich >= 0;
    this.chipLeiste.classList.toggle('versteckt', !wetten);
    this.kn.classList.toggle('versteckt', !wetten);
    const summe = meine.reduce((a, w) => a + w.b, 0);
    this.summe.innerHTML = summe ? 'Einsatz: ' + chips(summe) : (wetten ? '<span style="color:var(--text2)">Tippe aufs Tableau, um zu setzen</span>' : '');
    this.kRueck.disabled = !summe; this.kLoeschen.disabled = !summe; this.kDoppel.disabled = !summe;
    this.kWieder.disabled = !!summe || !z.letzte; this.kFertig.disabled = !summe || z.bereit;
    this.kFertig.textContent = z.bereit ? 'Bereit' : 'Fertig';
    for (let p = 0; p < 6; p++) {
      if (z.phase === 'wetten') { const l = z.wetten[p]; this.a.sitzStatus(p, l && l.length ? kurz(l.reduce((a, w) => a + w.b, 0)) : '', ''); }
    }
  }
  ticken() {
    const z = this.a.z; if (!z) return;
    if (z.phase === 'wetten') this.a.countdownZeigen('Einsätze bitte', z.ende, 20000); else this.a.countdownZeigen('', 0);
  }
}
