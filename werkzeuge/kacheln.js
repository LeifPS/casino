// Rendert die Lobby-Bilder aus den 3D-Modellen (läuft nur im Browser zum Erzeugen, nicht im Spiel)
import { THREE, vorladen, modell } from '../client/szene.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { karte3d, qKarte, ChipStapel, chip3d, CHIP_SKALA } from '../client/objekte.js';
function turm(s, x, z, wert, n) { for (let i = 0; i < n; i++) { const c = chip3d(wert); c.position.set(x + (Math.random() - .5) * 0.002, (i + 0.5) * 0.0033 * CHIP_SKALA, z); s.add(c); } }
import { kesselTexturen } from '../client/texturen.js';

const K = (r, f) => f * 13 + '23456789TJQKA'.indexOf(r);
async function bild(aufbau, cam, ziel) {
  const w = 640, h = 480;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(w, h); r.setClearColor(0, 0); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene();
  s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.5;
  s.add(new THREE.HemisphereLight('#ffffff', '#335', 0.55));
  const d = new THREE.DirectionalLight('#fff', 1.3); d.position.set(1, 3, 2); s.add(d);
  const c = new THREE.PerspectiveCamera(30, w / h, 0.01, 20); c.position.set(...cam.pos); c.lookAt(...cam.ziel);
  aufbau(s);
  r.render(s, c);
  return r.domElement.toDataURL('image/png');
}
window.erzeugen = async () => {
  await vorladen();
  const out = {};
  out.poker = await bild((s) => {
    const a = karte3d(K('A', 0)), b = karte3d(K('A', 1));
    a.position.set(-0.05, 0.02, 0); a.quaternion.copy(qKarte(true, 0.25)); b.position.set(0.06, 0.03, 0.01); b.quaternion.copy(qKarte(true, -0.2));
    a.rotateX(0.9); b.rotateX(0.9); a.position.y = 0.09; b.position.y = 0.1;
    s.add(a, b);
    turm(s, -0.17, 0.06, 10000, 12); turm(s, -0.105, 0.09, 1000, 8); turm(s, 0.16, 0.07, 25000, 10); turm(s, 0.1, 0.1, 5000, 5);
  }, { pos: [0, 0.32, 0.62], ziel: [0, 0.07, 0] });
  out.blackjack = await bild((s) => {
    const a = karte3d(K('A', 0)), b = karte3d(K('K', 1));
    a.position.set(-0.04, 0.1, 0); a.quaternion.copy(qKarte(true, 0.18)); a.rotateX(1.0);
    b.position.set(0.05, 0.11, 0.015); b.quaternion.copy(qKarte(true, -0.16)); b.rotateX(1.0);
    s.add(a, b);
    turm(s, 0.17, 0.08, 500, 11); turm(s, 0.115, 0.11, 2500, 6); turm(s, -0.16, 0.09, 100, 7);
  }, { pos: [0, 0.3, 0.6], ziel: [0, 0.08, 0] });
  out.roulette = await bild((s) => {
    const k = modell('roulettekessel'); const t = kesselTexturen();
    k.traverse((o) => { if (o.isMesh && o.material.name === 'Zahlenring') { o.material = o.material.clone(); o.material.map = t.zahlen; o.material.color.set('#fff'); } if (o.isMesh && o.material.name === 'Faecher') { o.material = o.material.clone(); o.material.map = t.faecher; o.material.color.set('#fff'); } });
    k.rotation.y = 0.4; s.add(k);
    const ball = modell('kugel'); ball.position.set(0.226 * Math.cos(1.2), 0.05, -0.226 * Math.sin(1.2)); ball.scale.setScalar(1.3); k.add(ball);
  }, { pos: [0, 0.75, 0.95], ziel: [0, 0.02, 0] });
  return out;
};
