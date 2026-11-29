// Three.js-Bühne für die Tische: Renderer, Licht, Teppich, Kamera, Modelle aus Blender (GLB) und Animationen
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export { THREE };
const MODELLE = ['pokertisch', 'blackjacktisch', 'roulettetisch', 'roulettekessel', 'sessel', 'chip', 'karte', 'dealerbutton', 'kugel'];
const cache = {};
let ladeVersprechen = null;

export function vorladen(fortschritt) {
  if (ladeVersprechen) return ladeVersprechen;
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  let fertig = 0;
  ladeVersprechen = Promise.all(MODELLE.map((n) => new Promise((res, rej) => {
    loader.load('modelle/' + n + '.glb', (g) => { cache[n] = g.scene; fertig++; fortschritt && fortschritt(fertig / MODELLE.length); res(); }, undefined, rej);
  })));
  return ladeVersprechen;
}
export function modell(n) {
  const s = cache[n].clone(true);
  s.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return s;
}
export function modellRoh(n) { return cache[n]; }
// Teile eines Modells als echte Float-Geometrie mit eingerechneter Knoten-Transformation (Meshopt-Quantisierung aufheben)
const teilCache = {};
export function modellTeile(n) {
  if (teilCache[n]) return teilCache[n];
  const root = cache[n]; root.updateMatrixWorld(true);
  const teile = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.geometry, g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(src.attributes)) {
      const s = a.itemSize, arr = new Float32Array(a.count * s);
      for (let i = 0; i < a.count; i++) {
        arr[i * s] = a.getX(i); if (s > 1) arr[i * s + 1] = a.getY(i); if (s > 2) arr[i * s + 2] = a.getZ(i); if (s > 3) arr[i * s + 3] = a.getW(i);
      }
      g.setAttribute(name, new THREE.BufferAttribute(arr, s));
    }
    if (src.index) g.setIndex(src.index.clone());
    g.applyMatrix4(o.matrixWorld);
    g.computeBoundingSphere();
    teile.push({ geo: g, name: o.material.name, mat: o.material });
  });
  return (teilCache[n] = teile);
}

function qualitaet() { try { return localStorage.getItem('casino.qualitaet') || 'hoch'; } catch (e) { return 'hoch'; } }

/* ---------- Tweens ---------- */
const tweens = new Set();
export const ease = {
  linear: (t) => t, aus: (t) => 1 - Math.pow(1 - t, 3), ein: (t) => t * t * t, einAus: (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  zurueck: (t) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
};
export function tween(dauer, fn, e = ease.aus, verz = 0) {
  return new Promise((res) => {
    const t = { start: performance.now() + verz, dauer, fn, e, res };
    tweens.add(t);
  });
}
function tweensUpdate(jetzt) {
  for (const t of tweens) {
    if (jetzt < t.start) continue;
    const p = Math.min(1, (jetzt - t.start) / t.dauer);
    t.fn(t.e(p), p);
    if (p >= 1) { tweens.delete(t); t.res(); }
  }
}
// Objekt in einem Bogen von a nach b fliegen lassen (Karten, Chips)
export function fliegen(obj, ziel, { dauer = 420, hoehe = 0.25, dreh = null, verz = 0, e = ease.einAus } = {}) {
  const a = obj.position.clone(); const b = ziel.clone ? ziel.clone() : new THREE.Vector3(ziel.x, ziel.y, ziel.z);
  const q0 = obj.quaternion.clone(); const q1 = dreh ? dreh.clone() : q0.clone();
  return tween(dauer, (p) => {
    obj.position.lerpVectors(a, b, p);
    obj.position.y += Math.sin(p * Math.PI) * hoehe;
    obj.quaternion.slerpQuaternions(q0, q1, p);
  }, e, verz);
}

/* ---------- Bühne ---------- */
export class Buehne {
  constructor(huelle) {
    this.huelle = huelle;
    const hoch = qualitaet() === 'hoch';
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, hoch ? 2 : 1.25));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = hoch ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
    this.renderer.domElement.className = 'drei';
    huelle.prepend(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#140d09');
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    this.kamera = new THREE.PerspectiveCamera(36, 1, 0.05, 60);
    // Licht: weiches Raumlicht + Hauptlicht mit Schatten + Spot auf den Tisch
    this.scene.add(new THREE.HemisphereLight('#bcd9ff', '#0b2440', 0.65));
    const sonne = new THREE.DirectionalLight('#fff6e8', 1.6);
    sonne.position.set(1.2, 5, 2.4); sonne.castShadow = true;
    sonne.shadow.mapSize.set(hoch ? 2048 : 1024, hoch ? 2048 : 1024);
    const sc = sonne.shadow.camera; sc.left = -2.2; sc.right = 2.2; sc.top = 2.2; sc.bottom = -2.2; sc.near = 1; sc.far = 10;
    sonne.shadow.bias = -0.0004; sonne.shadow.normalBias = 0.01; sonne.shadow.radius = 4;
    this.scene.add(sonne); this.sonne = sonne;
    const spot = new THREE.SpotLight('#fff1d6', 26, 9, Math.PI / 5, 0.6, 1.6);
    spot.position.set(0, 4.2, 0.4); spot.target.position.set(0, 0.7, 0); this.scene.add(spot, spot.target);
    // Teppich
    const boden = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: teppichTextur(), roughness: 0.95 }));
    boden.material.map.repeat.set(26, 26);
    boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; this.scene.add(boden);
    this.wurzel = new THREE.Group(); this.scene.add(this.wurzel);
    this.ray = new THREE.Raycaster();
    this.beiFrame = new Set();
    this.anker = []; // { obj/vec, el, versatz } – HTML-Elemente, die einer 3D-Position folgen
    this.fit = { mitte: new THREE.Vector3(0, 0.78, 0.15), breite: 3, tiefe: 2.2, neigung: 52, oben: 70, unten: 150 };
    this.groesse(); this._rs = () => this.groesse(); addEventListener('resize', this._rs);
    this.laeuft = true; this.letzte = performance.now(); this.frames = 0; window.__b = this;
    const schleife = (t) => {
      if (!this.laeuft) return;
      requestAnimationFrame(schleife);
      const dt = Math.min(0.05, (t - this.letzte) / 1000); this.letzte = t;
      this.frames++;
      tweensUpdate(t);
      for (const f of this.beiFrame) f(dt, t);
      this.renderer.render(this.scene, this.kamera);
      this.ankerUpdate();
    };
    requestAnimationFrame(schleife);
  }
  groesse() {
    const w = this.huelle.clientWidth, h = this.huelle.clientHeight;
    this.renderer.setSize(w, h, false);
    this.kamera.aspect = w / h;
    this.kameraAnpassen();
  }
  // Kamera so setzen, dass der Tischbereich (breite × tiefe) zwischen Kopf- und Fußleiste passt
  kameraAnpassen() {
    const f = this.fit, k = this.kamera;
    const w = this.huelle.clientWidth, h = this.huelle.clientHeight;
    const hoch = h > w * 1.05;
    const neigung = THREE.MathUtils.degToRad(hoch ? Math.min(f.neigung + 12, 72) : f.neigung);
    k.fov = hoch ? 40 : 32; k.updateProjectionMatrix();
    // auf flachen Bildschirmen (Handy quer) nicht so viel Platz für Kopf-/Fußleiste reservieren, sonst wird der Tisch winzig
    const oben = Math.min(f.oben, h * 0.1), unten = Math.min(f.unten, h * 0.19);
    const nutzH = Math.max(0.3, (h - oben - unten) / h);
    const vfov = THREE.MathUtils.degToRad(k.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * k.aspect);
    // benötigte Entfernung für Breite und (geneigte) Tiefe
    const tiefeSicht = f.tiefe * Math.sin(neigung) + 0.35 * Math.cos(neigung);
    const dB = (f.breite / 2) / Math.tan(hfov / 2) * 1.04;
    const dT = (tiefeSicht / 2) / Math.tan(vfov * nutzH / 2) * 1.04;
    const d = Math.max(dB, dT);
    // Mitte leicht verschieben, damit der Tisch zwischen den Leisten sitzt
    const versatz = ((unten - oben) / h) * Math.tan(vfov / 2) * d;
    const dir = new THREE.Vector3(0, Math.sin(neigung), Math.cos(neigung));
    k.position.copy(f.mitte).addScaledVector(dir, d);
    k.lookAt(f.mitte);
    k.position.addScaledVector(new THREE.Vector3(0, Math.cos(neigung), -Math.sin(neigung)), -versatz);
    k.updateMatrixWorld();
  }
  // HTML folgt 3D-Punkt
  anheften(el, pos, versatz = [0, 0]) { const a = { el, pos, versatz }; this.anker.push(a); this.huelle.querySelector('.ebene').append(el); return a; }
  loesen(a) { const i = this.anker.indexOf(a); if (i >= 0) this.anker.splice(i, 1); a.el.remove(); }
  bildschirm(v) {
    const p = (v.isVector3 ? v : v.getWorldPosition(new THREE.Vector3())).clone().project(this.kamera);
    return { x: (p.x + 1) / 2 * this.huelle.clientWidth, y: (1 - p.y) / 2 * this.huelle.clientHeight };
  }
  ankerUpdate() {
    for (const a of this.anker) {
      const s = this.bildschirm(typeof a.pos === 'function' ? a.pos() : a.pos);
      a.el.style.left = (s.x + a.versatz[0]) + 'px'; a.el.style.top = (s.y + a.versatz[1]) + 'px';
      if (a.anpassen) a.anpassen(a, s.x + a.versatz[0], s.y + a.versatz[1]);
    }
  }
  treffer(ev, objekte) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const m = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(m, this.kamera);
    return this.ray.intersectObjects(objekte, true)[0] || null;
  }
  entsorgen() {
    this.laeuft = false; removeEventListener('resize', this._rs);
    this.scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose && o.geometry.dispose(); } });
    this.renderer.dispose(); this.renderer.domElement.remove();
    tweens.clear();
  }
}

function teppichTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#241710'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#4a2f1c'; g.lineWidth = 4;
  const muster = (x, y, s) => {
    g.beginPath(); g.arc(x, y, 34 * s, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(x, y, 14 * s, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 40 * s, y + Math.sin(a) * 40 * s); g.lineTo(x + Math.cos(a) * 56 * s, y + Math.sin(a) * 56 * s); g.stroke(); }
  };
  muster(128, 128, 1); muster(0, 0, .6); muster(256, 0, .6); muster(0, 256, .6); muster(256, 256, .6);
  g.fillStyle = '#6b4322';
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; g.beginPath(); g.arc(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90, 6, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
