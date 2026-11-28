// 3D-Objekte: Karten, Chipstapel, Dealer-Button – aus den Blender-Modellen
import { THREE, modellRoh, modellTeile, tween, ease, fliegen } from './szene.js';
import { kartenTextur, chipTexturen, chipsFuer, chipsStack } from './texturen.js';

export const KARTEN_SKALA = 2.1;
export const CHIP_SKALA = 1.7;
const CHIP_H = 0.0033 * CHIP_SKALA;

let kartenGeo = null, kartenMat = null;
function kartenTeile() {
  if (kartenGeo) return;
  // Format der Kartenbilder (400 x 580) und eine leichte Wölbung wie bei echten Karten
  kartenGeo = modellTeile('karte').map((t) => {
    const geo = t.geo.clone(); geo.scale(KARTEN_BREITE, 1, 1);
    const pos = geo.attributes.position; geo.computeBoundingBox();
    const hw = (geo.boundingBox.max.x - geo.boundingBox.min.x) / 2, hl = (geo.boundingBox.max.z - geo.boundingBox.min.z) / 2;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / hw, z = pos.getZ(i) / hl;
      pos.setY(i, pos.getY(i) + 0.0011 * (1 - x * x) + 0.0004 * (1 - z * z));
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
    return { ...t, geo };
  });
}
const KARTEN_BREITE = (400 / 580) / (0.063 / 0.088);

export function karte3d(k = -1) {
  kartenTeile();
  const g = new THREE.Group();
  for (const t of kartenGeo) {
    const mat = t.mat.clone();
    mat.roughness = 0.42; mat.metalness = 0;
    if (t.name === 'KarteVorne' || t.name === 'KarteHinten') {
      // bedrucktes Kartenpapier: leicht glänzend, etwas Eigenhelligkeit, damit die Karten gut lesbar bleiben
      mat.map = t.name === 'KarteVorne' ? kartenTextur(k) : kartenTextur(-1);
      mat.color.setScalar(0.55); mat.emissive.set('#ffffff'); mat.emissiveMap = mat.map; mat.emissiveIntensity = 0.14;
      mat.roughness = 0.32; mat.envMapIntensity = 0.7;
      mat.toneMapped = false; // echte Kartenfarben (sonst wird Rot orange)
      if (t.name === 'KarteVorne') g.userData.vorne = mat;
    }
    const m = new THREE.Mesh(t.geo, mat); m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  g.scale.setScalar(KARTEN_SKALA);
  g.userData.k = k;
  // offen = Vorderseite nach oben; verdeckt = um Längsachse gedreht
  g.userData.offen = true;
  return g;
}
export function karteSetzen(g, k) {
  g.userData.k = k;
  if (g.userData.vorne) { const m = g.userData.vorne; m.map = m.emissiveMap = kartenTextur(k); m.needsUpdate = true; }
}
// Gelber Rand um eine Karte (z. B. Karten, die zur eigenen Hand gehören): weiche Fläche knapp unter der Karte
let leuchtGeo = null, leuchtMat = null;
export function karteLeuchten(g, an) {
  if (!!g.userData.leuchten === an) return;
  if (!leuchtGeo) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 180; const x = c.getContext('2d');
    x.shadowColor = '#ffcc33'; x.shadowBlur = 9; x.fillStyle = '#ffd84d';
    const r = 14; x.beginPath(); x.moveTo(12 + r, 12); x.arcTo(116, 12, 116, 168, r); x.arcTo(116, 168, 12, 168, r); x.arcTo(12, 168, 12, 12, r); x.arcTo(12, 12, 116, 12, r); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    leuchtMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
    kartenTeile(); const bb = kartenGeo[0].geo.boundingBox;
    const b = (bb.max.x - bb.min.x) * (128 / 104) * 1.05, l = (bb.max.z - bb.min.z) * (180 / 156) * 1.03;
    leuchtGeo = new THREE.PlaneGeometry(b, l); leuchtGeo.rotateX(-Math.PI / 2);
  }
  if (an) { const m = new THREE.Mesh(leuchtGeo, leuchtMat); m.position.y = -0.0006; m.renderOrder = -1; m.name = 'leuchten'; g.add(m); g.userData.leuchten = m; }
  else { g.remove(g.userData.leuchten); g.userData.leuchten = null; }
}
export const Q_OFFEN = new THREE.Quaternion();
export const Q_VERDECKT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
export function qKarte(offen, drehY = 0) {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), drehY);
  if (!offen) q.multiply(Q_VERDECKT);
  return q;
}
// Karte umdrehen (Aufdecken)
export function umdrehen(g, k, drehY = 0, dauer = 380) {
  const start = g.quaternion.clone(); const ziel = qKarte(true, drehY);
  const p0 = g.position.clone();
  let gesetzt = false;
  return tween(dauer, (p) => {
    if (!gesetzt && p > 0.45) { karteSetzen(g, k); gesetzt = true; }
    g.quaternion.slerpQuaternions(start, ziel, p);
    g.position.y = p0.y + Math.sin(p * Math.PI) * 0.06;
  }, ease.einAus).then(() => { g.position.y = p0.y; });
}

/* ---------- Chips ---------- */
let chipGeo = null; const chipMats = {};
function chipTeile() {
  if (chipGeo) return;
  chipGeo = modellTeile('chip');
}
function chipMaterial(wert, teil) {
  const key = wert + teil;
  if (!chipMats[key]) {
    const t = chipTexturen(wert);
    const base = chipGeo.find((x) => x.name === (teil === 'f' ? 'ChipFlaeche' : 'ChipRand')).mat;
    // Ton-Chip mit leichter Lackschicht: matter Grund, feiner Glanz obendrauf
    const m = new THREE.MeshPhysicalMaterial({ map: teil === 'f' ? t.flaeche : t.rand, color: 0xd8d8d8, roughness: 0.6, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.5 });
    void base;
    chipMats[key] = m;
  }
  return chipMats[key];
}
export function chip3d(wert) {
  chipTeile();
  const g = new THREE.Group();
  for (const t of chipGeo) {
    const m = new THREE.Mesh(t.geo, chipMaterial(wert, t.name === 'ChipFlaeche' ? 'f' : 'r'));
    m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  g.scale.setScalar(CHIP_SKALA);
  g.rotation.y = Math.random() * Math.PI * 2;
  g.userData.wert = wert;
  return g;
}

// Ein Chipstapel auf dem Tisch, der einen Betrag darstellt
export class ChipStapel {
  constructor(parent, pos, { spalten = 10, maxChips = 30 } = {}) {
    this.g = new THREE.Group(); this.g.position.copy(pos); parent.add(this.g);
    this.betrag = 0; this.spalten = spalten; this.maxChips = maxChips;
  }
  // kompakt: höchstens 4 Türme dicht beieinander (wie ein echter Spieler-Stack), sonst eine Reihe nach Wert
  setzen(betrag, animiert = false, von = null) {
    if (this.kompakt) return this.setzenKompakt(betrag);
    if (betrag === this.betrag) return;
    const alt = this.betrag; this.betrag = betrag;
    while (this.g.children.length) this.g.remove(this.g.children[0]);
    if (betrag <= 0) return;
    const l = chipsFuer(betrag, this.maxChips);
    // nach Wert gruppiert stapeln (große unten)
    const gruppen = []; let akt = null;
    for (const w of l) { if (!akt || akt.w !== w || akt.n >= this.spalten) { akt = { w, n: 0 }; gruppen.push(akt); } akt.n++; }
    const breite = 0.0205 * CHIP_SKALA * 2.05;
    const neu = [];
    gruppen.forEach((gr, gi) => {
      const sx = (gi - (gruppen.length - 1) / 2) * breite * 0.92;
      const sz = (gi % 2) * 0.006;
      for (let i = 0; i < gr.n; i++) {
        const c = chip3d(gr.w);
        c.position.set(sx + (Math.random() - .5) * 0.0015, CHIP_H * (i + 0.5), sz + (Math.random() - .5) * 0.0015);
        this.g.add(c); neu.push(c);
      }
    });
    if (animiert && betrag > alt) {
      const start = von ? this.g.worldToLocal(von.clone()) : null;
      neu.forEach((c, i) => {
        const ziel = c.position.clone();
        if (start) { c.position.copy(start).add(new THREE.Vector3(0, i * CHIP_H, 0)); fliegen(c, ziel, { dauer: 380, hoehe: 0.12, verz: i * 18 }); }
        else { c.position.y += 0.08; tween(240, (p) => { c.position.y = ziel.y + 0.08 * (1 - p); }, ease.zurueck, i * 15); }
      });
    }
  }
  setzenKompakt(betrag) {
    if (betrag === this.betrag) return;
    this.betrag = betrag;
    while (this.g.children.length) this.g.remove(this.g.children[0]);
    if (betrag <= 0) return;
    const l = chipsStack(betrag, this.maxChips).sort((a, b) => b - a);
    const n = Math.min(4, Math.max(1, Math.ceil(l.length / 6)));
    const proTurm = Math.ceil(l.length / n), d = 0.0205 * CHIP_SKALA * 2.04;
    const ort = [[0, 0], [d, 0], [d * 0.5, -d * 0.86], [-d * 0.5, -d * 0.86]];
    for (let t = 0; t < n; t++) {
      const teil = l.slice(t * proTurm, (t + 1) * proTurm);
      teil.forEach((w, i) => {
        const c = chip3d(w);
        c.position.set(ort[t][0] - d * 0.25 + (Math.random() - .5) * 0.0012, CHIP_H * (i + 0.5), ort[t][1] + d * 0.3 + (Math.random() - .5) * 0.0012);
        this.g.add(c);
      });
    }
  }
  weltPos() { return this.g.getWorldPosition(new THREE.Vector3()); }
  // Chips zu einem Ziel schieben (Gewinn einsammeln / auszahlen) und Stapel leeren
  async wegschieben(ziel, dauer = 520) {
    const kinder = [...this.g.children];
    if (!kinder.length) return;
    const zl = this.g.worldToLocal(ziel.clone());
    await Promise.all(kinder.map((c, i) => fliegen(c, zl.clone().add(new THREE.Vector3(0, i * CHIP_H * .3, 0)), { dauer, hoehe: 0.06, verz: i * 10 })));
    while (this.g.children.length) this.g.remove(this.g.children[0]);
    this.betrag = 0;
  }
  entfernen() { this.g.parent && this.g.parent.remove(this.g); }
}

export function dealerButton() {
  const g = modellRoh('dealerbutton').clone(true);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      if (o.material.name === 'ButtonFlaeche') {
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
        x.fillStyle = '#f6f1e2'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#1b1b1b'; x.font = '800 84px BC'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('D', 64, 70);
        const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
        o.material = o.material.clone(); o.material.map = t; o.material.color.set('#fff');
      }
    }
  });
  g.scale.setScalar(1.5);
  return g;
}
