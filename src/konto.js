// Chipkonto, Level, Boni, Missionen, Erfolge und Ranglisten (D1)
import { BOTS, botRangliste, zufallAvatar } from './bots.js';
import { zufall, zufallInt } from './spiele/karten.js';

export const START_CHIPS = 10000;
export const GRATIS_ABSTAND = 3 * 3600;          // Gratis-Chips alle 3 Stunden
const TAG = 86400;

let schemaOk = false;
export async function schema(db) {
  if (schemaOk) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS spieler (
      id INTEGER PRIMARY KEY AUTOINCREMENT, art TEXT NOT NULL, hub_id INTEGER UNIQUE, name TEXT NOT NULL, av TEXT,
      chips INTEGER NOT NULL DEFAULT 0, xp INTEGER NOT NULL DEFAULT 0, erstellt INTEGER, zuletzt INTEGER,
      bonus_tag TEXT, streak INTEGER NOT NULL DEFAULT 0, gratis_ab INTEGER NOT NULL DEFAULT 0,
      stats TEXT NOT NULL DEFAULT '{}', erfolge TEXT NOT NULL DEFAULT '{}', missionen TEXT NOT NULL DEFAULT '{}',
      einstellungen TEXT NOT NULL DEFAULT '{}')`),
    db.prepare(`CREATE TABLE IF NOT EXISTS sitzungen (token_hash TEXT PRIMARY KEY, spieler_id INTEGER NOT NULL, erstellt INTEGER)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS turnier (woche INTEGER NOT NULL, spieler_id INTEGER NOT NULL, punkte INTEGER NOT NULL DEFAULT 0,
      abgeholt INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (woche, spieler_id))`),
    db.prepare(`CREATE INDEX IF NOT EXISTS turnier_punkte ON turnier (woche, punkte DESC)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS spieler_chips ON spieler (chips DESC)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS freunde (a INTEGER NOT NULL, b INTEGER NOT NULL, erstellt INTEGER, PRIMARY KEY (a, b))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS geschenke (id INTEGER PRIMARY KEY AUTOINCREMENT, von INTEGER NOT NULL, an INTEGER NOT NULL, betrag INTEGER NOT NULL, zeit INTEGER NOT NULL, gelesen INTEGER NOT NULL DEFAULT 0)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS geschenke_von ON geschenke (von, zeit)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS geschenke_an ON geschenke (an, gelesen)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS buchungen (id INTEGER PRIMARY KEY AUTOINCREMENT, spieler INTEGER NOT NULL, betrag INTEGER NOT NULL, rest INTEGER, zeit INTEGER NOT NULL)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS buchungen_spieler ON buchungen (spieler, zeit)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS privat (code TEXT PRIMARY KEY, spiel TEXT NOT NULL, stufe TEXT NOT NULL, von INTEGER, erstellt INTEGER)`),
  ]);
  // neue Spalten (Hub-Name für die Hub-Freunde, aktueller Tisch für "Beitreten")
  for (const sp of ['hub_name TEXT', 'tisch TEXT', 'tisch_zeit INTEGER']) { try { await db.prepare('ALTER TABLE spieler ADD COLUMN ' + sp).run(); } catch (e) { } }
  schemaOk = true;
}

/* ---------- Hilfen ---------- */
export const jetzt = () => Math.floor(Date.now() / 1000);
function hex(buf) { return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
export async function sha256(t) { return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))); }
export function token() { const a = new Uint8Array(32); crypto.getRandomValues(a); return hex(a); }
function json(t, d) { try { return JSON.parse(t || '') || d; } catch (e) { return d; } }
// Tag nach deutscher Zeit (für Tagesbonus und Missionen)
export function tagKey(ts = jetzt()) {
  const d = new Date(ts * 1000);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d);
}
function tagDiff(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }
// Woche: Montag 0 Uhr (Berlin) – als fortlaufende Nummer
export function wocheNr(ts = jetzt()) {
  const tag = tagKey(ts); const t = Date.parse(tag + 'T00:00:00Z') / 864e5; // Tage seit 1970 (Do)
  return Math.floor((t + 3) / 7);
}
export function wocheEnde(nr) { return (nr * 7 - 3 + 7) * TAG - 3600; } // grob: Sonntag 23 Uhr UTC ≈ Mitternacht Berlin

/* ---------- Level ---------- */
export function xpFuer(level) { return Math.round(150 * Math.pow(level - 1, 1.8)); }
export function levelAus(xp) { let l = 1; while (xpFuer(l + 1) <= xp && l < 200) l++; return l; }
export function levelBelohnung(l) { return 2000 + l * l * 400; }
export function levelFaktor(l) { return 1 + (l - 1) * 0.15; }

/* ---------- Missionen ---------- */
const MISSIONEN = [
  { id: 'bj_h', text: 'Spiele {n} Hände Blackjack', n: [8, 12, 20], feld: 'bj_h' },
  { id: 'bj_g', text: 'Gewinne {n} Hände Blackjack', n: [4, 6, 10], feld: 'bj_g' },
  { id: 'bj_bj', text: 'Bekomme {n}× Blackjack', n: [1, 2, 3], feld: 'bj_bj' },
  { id: 'bj_s', text: 'Gewinne eine Nebenwette im Blackjack', n: [1], feld: 'bj_s' },
  { id: 'rl_r', text: 'Spiele {n} Runden Roulette', n: [8, 12, 20], feld: 'rl_r' },
  { id: 'rl_g', text: 'Gewinne {n} Runden Roulette', n: [4, 6, 10], feld: 'rl_g' },
  { id: 'rl_p', text: 'Triff {n}× eine Zahl direkt (Plein)', n: [1, 2], feld: 'rl_p' },
  { id: 'pk_h', text: 'Spiele {n} Hände Texas Hold\'em', n: [10, 15, 25], feld: 'pk_h' },
  { id: 'pk_p', text: 'Gewinne {n} Pots im Poker', n: [2, 3, 5], feld: 'pk_p' },
  { id: 'pk_d', text: 'Gewinne einen Showdown mit Drilling oder besser', n: [1], feld: 'pk_d' },
  { id: 'einsatz', text: 'Setze insgesamt {n} Chips', n: [10000, 25000, 60000], feld: 'einsatz', skal: true },
  { id: 'gewinn', text: 'Gewinne insgesamt {n} Chips', n: [5000, 15000, 40000], feld: 'gewinn', skal: true },
];
function neueMissionen(level, tag) {
  const pool = MISSIONEN.slice(); const liste = [];
  const spiele = new Set();
  while (liste.length < 3 && pool.length) {
    const m = pool.splice(zufallInt(pool.length), 1)[0];
    const sp = m.id.split('_')[0];
    if (spiele.has(sp) && pool.length > 3) continue;
    spiele.add(sp);
    const stufe = zufallInt(m.n.length);
    let n = m.n[stufe]; if (m.skal) n = Math.round(n * levelFaktor(level) * levelFaktor(level) / 1000) * 1000;
    liste.push({ id: m.id, feld: m.feld, text: m.text.replace('{n}', n.toLocaleString('de-DE')), ziel: n, stand: 0,
      chips: Math.round((1500 + stufe * 1200) * levelFaktor(level) / 100) * 100, xp: 40 + stufe * 30, ab: false });
  }
  return { tag, liste, alle: false, alleChips: Math.round(5000 * levelFaktor(level) / 100) * 100 };
}

/* ---------- Erfolge ---------- */
export const ERFOLGE = [
  { id: 'erste_bj', name: 'Erste Hand', text: 'Spiele deine erste Hand Blackjack', test: (s) => s.bj_h >= 1, chips: 1000 },
  { id: 'erste_rl', name: 'Rien ne va plus', text: 'Spiele deine erste Runde Roulette', test: (s) => s.rl_r >= 1, chips: 1000 },
  { id: 'erste_pk', name: 'Am Pokertisch', text: 'Spiele deine erste Hand Texas Hold\'em', test: (s) => s.pk_h >= 1, chips: 1000 },
  { id: 'bj_100', name: 'Kartenzähler', text: 'Spiele 100 Hände Blackjack', test: (s) => s.bj_h >= 100, chips: 10000 },
  { id: 'bj_1000', name: 'Blackjack-Profi', text: 'Spiele 1.000 Hände Blackjack', test: (s) => s.bj_h >= 1000, chips: 100000 },
  { id: 'bj_bj10', name: 'Natürlich!', text: 'Bekomme 10 Blackjacks', test: (s) => s.bj_bj >= 10, chips: 15000 },
  { id: 'bj_5k', name: 'Fünf-Karten-Trick', text: 'Gewinne mit 5 Karten ohne drüber zu gehen', test: (s) => s.bj_5k >= 1, chips: 20000 },
  { id: 'bj_pp', name: 'Perfektes Paar', text: 'Gewinne die Nebenwette mit einem perfekten Paar', test: (s) => s.bj_pp >= 1, chips: 25000 },
  { id: 'rl_100', name: 'Stammgast', text: 'Spiele 100 Runden Roulette', test: (s) => s.rl_r >= 100, chips: 10000 },
  { id: 'rl_p1', name: 'Volltreffer', text: 'Triff eine Zahl direkt', test: (s) => s.rl_p >= 1, chips: 5000 },
  { id: 'rl_p10', name: 'Hellseher', text: 'Triff 10 Zahlen direkt', test: (s) => s.rl_p >= 10, chips: 50000 },
  { id: 'rl_0', name: 'Null-Treffer', text: 'Gewinne mit einer Wette auf die Null', test: (s) => s.rl_0 >= 1, chips: 15000 },
  { id: 'pk_100', name: 'Pokerface', text: 'Spiele 100 Hände Texas Hold\'em', test: (s) => s.pk_h >= 100, chips: 10000 },
  { id: 'pk_p50', name: 'Topf-Sammler', text: 'Gewinne 50 Pots', test: (s) => s.pk_p >= 50, chips: 30000 },
  { id: 'pk_fh', name: 'Volles Haus', text: 'Gewinne mit einem Full House', test: (s) => s.pk_best >= 6, chips: 10000 },
  { id: 'pk_4', name: 'Vierling', text: 'Gewinne mit einem Vierling', test: (s) => s.pk_best >= 7, chips: 40000 },
  { id: 'pk_sf', name: 'Straight Flush', text: 'Gewinne mit einem Straight Flush', test: (s) => s.pk_best >= 8, chips: 150000 },
  { id: 'pk_rf', name: 'Royal Flush', text: 'Gewinne mit einem Royal Flush', test: (s) => s.pk_rf >= 1, chips: 1000000 },
  { id: 'gross', name: 'Großer Fang', text: 'Gewinne 100.000 Chips in einer Runde', test: (s) => s.groesster >= 100000, chips: 25000 },
  { id: 'riesig', name: 'Jackpot', text: 'Gewinne 1.000.000 Chips in einer Runde', test: (s) => s.groesster >= 1000000, chips: 250000 },
  { id: 'mio', name: 'Millionär', text: 'Besitze 1.000.000 Chips', test: (s, p) => p.chips >= 1000000, chips: 50000 },
  { id: 'mio10', name: 'Multimillionär', text: 'Besitze 10.000.000 Chips', test: (s, p) => p.chips >= 10000000, chips: 500000 },
  { id: 'lv5', name: 'Aufsteiger', text: 'Erreiche Level 5', test: (s, p) => p.level >= 5, chips: 5000 },
  { id: 'lv10', name: 'Stammspieler', text: 'Erreiche Level 10', test: (s, p) => p.level >= 10, chips: 20000 },
  { id: 'lv25', name: 'High Roller', text: 'Erreiche Level 25', test: (s, p) => p.level >= 25, chips: 150000 },
  { id: 'lv50', name: 'Legende', text: 'Erreiche Level 50', test: (s, p) => p.level >= 50, chips: 1000000 },
  { id: 'streak7', name: 'Treue Seele', text: 'Hole dir 7 Tage in Folge den Tagesbonus', test: (s, p) => p.streak >= 7, chips: 30000 },
  { id: 'streak30', name: 'Unaufhaltsam', text: 'Hole dir 30 Tage in Folge den Tagesbonus', test: (s, p) => p.streak >= 30, chips: 300000 },
];

/* ---------- Tagesbonus (Glücksrad) ---------- */
export const RAD = [1000, 5000, 1500, 25000, 2000, 7500, 1200, 50000, 3000, 10000, 1800, 100000];
const RAD_GEWICHT = [18, 6, 16, 2, 14, 5, 17, 1, 10, 4, 15, 0.4];
export function streakFaktor(streak) { return [1, 1, 1.5, 2, 2.5, 3, 4, 5][Math.min(streak, 7)]; }

/* ---------- Sitzungen ---------- */
export async function sitzung(db, tok) {
  if (!tok || !/^[0-9a-f]{64}$/.test(tok)) return null;
  const r = await db.prepare('SELECT s.spieler_id AS id FROM sitzungen s WHERE s.token_hash = ?').bind(await sha256(tok)).first();
  return r ? r.id : null;
}
async function neueSitzung(db, id) {
  const t = token();
  await db.prepare('INSERT INTO sitzungen (token_hash, spieler_id, erstellt) VALUES (?, ?, ?)').bind(await sha256(t), id, jetzt()).run();
  return t;
}
export function nameOk(n) { return typeof n === 'string' && /^[\p{L}\p{N} _.\-]{3,16}$/u.test(n.trim()); }
function avOk(av) {
  if (!av || typeof av !== 'object') return null;
  const o = {}; const g = { g: ['m', 'w'] };
  o.g = av.g === 'w' ? 'w' : 'm';
  for (const [k, max] of [['h', 6], ['f', 6], ['hf', 7], ['a', 4], ['b', 4], ['k', 4], ['kf', 10], ['br', 3], ['hg', 8]]) {
    const v = av[k] | 0; o[k] = v >= 0 && v < max ? v : 0;
  }
  return o;
}

export async function gastAnlegen(db, name, av) {
  if (!nameOk(name)) return { fehler: 'name' };
  name = name.trim();
  const t = jetzt();
  const r = await db.prepare('INSERT INTO spieler (art, name, av, chips, erstellt, zuletzt) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
    .bind('gast', name, JSON.stringify(avOk(av) || zufallAvatar()), START_CHIPS, t, t).first();
  return { token: await neueSitzung(db, r.id), neu: true };
}

export async function hubAnmelden(db, nutzer) {
  const t = jetzt();
  let r = await db.prepare('SELECT id FROM spieler WHERE hub_id = ?').bind(nutzer.id).first();
  let neu = false;
  if (!r) {
    r = await db.prepare('INSERT INTO spieler (art, hub_id, name, av, chips, erstellt, zuletzt) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id')
      .bind('hub', nutzer.id, String(nutzer.anzeige || nutzer.name).slice(0, 16), JSON.stringify(zufallAvatar()), START_CHIPS, t, t).first();
    neu = true;
  }
  if (nutzer.name) await db.prepare('UPDATE spieler SET hub_name = ? WHERE id = ?').bind(String(nutzer.name).toLowerCase(), r.id).run();
  return { token: await neueSitzung(db, r.id), neu };
}

/* ---------- Profil ---------- */
async function lade(db, id) { return db.prepare('SELECT * FROM spieler WHERE id = ?').bind(id).first(); }

function missionenAktuell(p) {
  const tag = tagKey();
  let m = json(p.missionen, {});
  if (m.tag !== tag) m = neueMissionen(levelAus(p.xp), tag);
  return m;
}

export async function ich(db, id) {
  const p = await lade(db, id);
  if (!p) return null;
  const t = jetzt(), tag = tagKey(t);
  const level = levelAus(p.xp);
  const m = missionenAktuell(p);
  if (m.tag !== json(p.missionen, {}).tag) await db.prepare('UPDATE spieler SET missionen = ? WHERE id = ?').bind(JSON.stringify(m), id).run();
  await db.prepare('UPDATE spieler SET zuletzt = ? WHERE id = ?').bind(t, id).run();
  const stats = json(p.stats, {}), erf = json(p.erfolge, {});
  const ctx = { chips: p.chips, level, streak: p.streak };
  const erfolge = ERFOLGE.map((e) => ({ id: e.id, name: e.name, text: e.text, chips: e.chips, erreicht: !!erf[e.id] || e.test(stats, ctx), abgeholt: !!erf[e.id] }));
  const diff = p.bonus_tag ? tagDiff(p.bonus_tag, tag) : 99;
  const streakJetzt = diff === 0 ? p.streak : diff === 1 ? p.streak : 0;
  const woche = wocheNr(t);
  const tu = await db.prepare('SELECT punkte FROM turnier WHERE woche = ? AND spieler_id = ?').bind(woche, id).first();
  const preis = await turnierPreisOffen(db, id, woche);
  return {
    id: p.id, art: p.art, name: p.name, av: json(p.av, {}), chips: p.chips, xp: p.xp, level,
    xpLevel: xpFuer(level), xpNaechstes: xpFuer(level + 1), levelBelohnung: levelBelohnung(level + 1),
    bonus: { verfuegbar: diff !== 0, streak: streakJetzt, naechsterTag: Math.min(streakJetzt + 1, 7), faktor: streakFaktor(diff === 0 ? streakJetzt : streakJetzt + 1), verloren: diff > 1 && p.streak > 1 ? p.streak : 0, rad: RAD },
    gratis: { ab: p.gratis_ab, betrag: gratisBetrag(level), jetzt: t },
    missionen: m, erfolge, stats,
    turnier: { woche, punkte: tu ? tu.punkte : 0, ende: wocheEnde(woche), preis },
    einstellungen: json(p.einstellungen, {}),
    geschenkeNeu: (await db.prepare('SELECT COUNT(*) AS n FROM geschenke WHERE an = ? AND gelesen = 0').bind(id).first()).n
  };
}
export function gratisBetrag(level) { return Math.round(1500 * levelFaktor(level) / 100) * 100; }

export async function profilAendern(db, id, b) {
  const set = [], val = [];
  if (b.name !== undefined) { if (!nameOk(b.name)) return { fehler: 'name' }; set.push('name = ?'); val.push(b.name.trim()); }
  if (b.av !== undefined) { const a = avOk(b.av); if (!a) return { fehler: 'av' }; set.push('av = ?'); val.push(JSON.stringify(a)); }
  if (b.einstellungen !== undefined && typeof b.einstellungen === 'object') { set.push('einstellungen = ?'); val.push(JSON.stringify(b.einstellungen).slice(0, 2000)); }
  if (!set.length) return { ok: true };
  val.push(id);
  await db.prepare('UPDATE spieler SET ' + set.join(', ') + ' WHERE id = ?').bind(...val).run();
  return { ok: true };
}

/* ---------- Belohnungen ---------- */
export async function tagesbonus(db, id) {
  const p = await lade(db, id);
  const tag = tagKey(); const diff = p.bonus_tag ? tagDiff(p.bonus_tag, tag) : 99;
  if (diff === 0) return { fehler: 'schon' };
  const streak = diff === 1 ? p.streak + 1 : 1;
  // Glücksrad: gewichteter Zufall
  const summe = RAD_GEWICHT.reduce((a, b) => a + b, 0);
  let r = zufall() * summe, feld = 0;
  for (; feld < RAD.length; feld++) { r -= RAD_GEWICHT[feld]; if (r <= 0) break; }
  feld = Math.min(feld, RAD.length - 1);
  const level = levelAus(p.xp);
  const betrag = Math.round(RAD[feld] * streakFaktor(streak) * levelFaktor(level));
  const r2 = await db.prepare('UPDATE spieler SET chips = chips + ?, bonus_tag = ?, streak = ? WHERE id = ? AND (bonus_tag IS NULL OR bonus_tag != ?) RETURNING chips')
    .bind(betrag, tag, streak, id, tag).first();
  if (!r2) return { fehler: 'schon' };
  return { feld, basis: RAD[feld], faktor: streakFaktor(streak), levelFaktor: levelFaktor(level), betrag, streak, chips: r2.chips };
}

export async function gratisChips(db, id) {
  const p = await lade(db, id); const t = jetzt();
  if (p.gratis_ab > t) return { fehler: 'warten', ab: p.gratis_ab };
  const betrag = gratisBetrag(levelAus(p.xp));
  const r = await db.prepare('UPDATE spieler SET chips = chips + ?, gratis_ab = ? WHERE id = ? AND gratis_ab <= ? RETURNING chips, gratis_ab')
    .bind(betrag, t + GRATIS_ABSTAND, id, t).first();
  if (!r) return { fehler: 'warten' };
  return { betrag, chips: r.chips, ab: r.gratis_ab };
}

// Pleite-Schutz: wer fast nichts mehr hat, kann einmal pro Stunde ein kleines Rettungspaket holen
export async function rettung(db, id) {
  const p = await lade(db, id); const t = jetzt();
  const e = json(p.einstellungen, {});
  if (p.chips >= 500) return { fehler: 'nicht_pleite' };
  if (e.rettung && t - e.rettung < 3600) return { fehler: 'warten', ab: e.rettung + 3600 };
  e.rettung = t;
  const betrag = Math.round(3000 * levelFaktor(levelAus(p.xp)) / 100) * 100;
  const r = await db.prepare('UPDATE spieler SET chips = chips + ?, einstellungen = ? WHERE id = ? RETURNING chips').bind(betrag, JSON.stringify(e), id).first();
  return { betrag, chips: r.chips };
}

export async function missionAbholen(db, id, idx) {
  const p = await lade(db, id); const m = missionenAktuell(p);
  let betrag = 0, xp = 0;
  if (idx === 'alle') {
    if (m.alle || !m.liste.every((x) => x.ab)) return { fehler: 'nein' };
    m.alle = true; betrag = m.alleChips; xp = 100;
  } else {
    const x = m.liste[idx | 0];
    if (!x || x.ab || x.stand < x.ziel) return { fehler: 'nein' };
    x.ab = true; betrag = x.chips; xp = x.xp;
  }
  const r = await db.prepare('UPDATE spieler SET chips = chips + ?, xp = xp + ?, missionen = ? WHERE id = ? RETURNING chips, xp').bind(betrag, xp, JSON.stringify(m), id).first();
  return { betrag, xp, chips: r.chips, missionen: m, level: levelAus(r.xp) };
}

export async function erfolgAbholen(db, id, eid) {
  const p = await lade(db, id); const e = ERFOLGE.find((x) => x.id === eid);
  if (!e) return { fehler: 'nein' };
  const erf = json(p.erfolge, {}); const stats = json(p.stats, {});
  if (erf[eid]) return { fehler: 'schon' };
  if (!e.test(stats, { chips: p.chips, level: levelAus(p.xp), streak: p.streak })) return { fehler: 'nein' };
  erf[eid] = jetzt();
  const r = await db.prepare('UPDATE spieler SET chips = chips + ?, erfolge = ? WHERE id = ? RETURNING chips').bind(e.chips, JSON.stringify(erf), id).first();
  return { betrag: e.chips, chips: r.chips };
}

/* ---------- Turnier (Wochen-Rangliste nach Gewinnen) ---------- */
function turnierPreis(platz) {
  return platz === 1 ? 1000000 : platz === 2 ? 500000 : platz === 3 ? 250000 : platz <= 10 ? 50000 : platz <= 25 ? 15000 : platz <= 50 ? 5000 : 2000;
}
async function turnierPlatz(db, woche, id, punkte) {
  const echte = await db.prepare('SELECT COUNT(*) AS n FROM turnier WHERE woche = ? AND punkte > ?').bind(woche, punkte).first();
  const bots = botRangliste('turnier', woche, wocheEnde(woche) * 1000).filter((b) => b.wert > punkte).length;
  return 1 + echte.n + bots;
}
async function turnierPreisOffen(db, id, woche) {
  const alt = await db.prepare('SELECT woche, punkte FROM turnier WHERE spieler_id = ? AND woche < ? AND abgeholt = 0 AND punkte > 0 ORDER BY woche DESC LIMIT 1').bind(id, woche).first();
  if (!alt) return null;
  const platz = await turnierPlatz(db, alt.woche, id, alt.punkte);
  return { woche: alt.woche, platz, punkte: alt.punkte, betrag: turnierPreis(platz) };
}
export async function turnierAbholen(db, id) {
  const woche = wocheNr(); const p = await turnierPreisOffen(db, id, woche);
  if (!p) return { fehler: 'nein' };
  const u = await db.prepare('UPDATE turnier SET abgeholt = 1 WHERE woche = ? AND spieler_id = ? AND abgeholt = 0').bind(p.woche, id).run();
  if (!u.meta.changes) return { fehler: 'schon' };
  await db.prepare('UPDATE turnier SET abgeholt = 1 WHERE spieler_id = ? AND woche < ?').bind(id, woche).run();
  const r = await db.prepare('UPDATE spieler SET chips = chips + ? WHERE id = ? RETURNING chips').bind(p.betrag, id).first();
  return { ...p, chips: r.chips };
}

export async function ranglisten(db, id) {
  const t = Date.now(); const woche = wocheNr();
  const [chips, lv, tu] = await Promise.all([
    db.prepare('SELECT id, name, av, chips AS wert, xp FROM spieler ORDER BY chips DESC LIMIT 50').all(),
    db.prepare('SELECT id, name, av, xp AS wert, xp FROM spieler ORDER BY xp DESC LIMIT 50').all(),
    db.prepare('SELECT s.id, s.name, s.av, t.punkte AS wert, s.xp FROM turnier t JOIN spieler s ON s.id = t.spieler_id WHERE t.woche = ? ORDER BY t.punkte DESC LIMIT 50').bind(woche).all(),
  ]);
  const echt = (rows, art) => rows.results.map((r) => ({ name: r.name, av: json(r.av, {}), wert: art === 'level' ? levelAus(r.wert) : r.wert, level: levelAus(r.xp), ich: r.id === id }));
  const mix = (a, b) => [...a, ...b].sort((x, y) => y.wert - x.wert).slice(0, 50);
  return {
    chips: mix(echt(chips, 'chips'), botRangliste('chips', woche, t)),
    level: mix(echt(lv, 'level'), botRangliste('level', woche, t)),
    turnier: mix(echt(tu, 'turnier'), botRangliste('turnier', woche, t)),
    turnierEnde: wocheEnde(woche), preise: [1, 2, 3, 10, 25, 50].map((p) => ({ bis: p, betrag: turnierPreis(p) }))
  };
}

/* ---------- Chips buchen (von den Tischen aufgerufen) ---------- */
// Kontobuch: jede Buchung wird kurz protokolliert (14 Tage), damit sich verschwundene Chips nachvollziehen lassen
async function buchen(db, id, betrag, rest) {
  try {
    await db.prepare('INSERT INTO buchungen (spieler, betrag, rest, zeit) VALUES (?, ?, ?, ?)').bind(id, betrag, rest, jetzt()).run();
    if (Math.random() < 0.01) await db.prepare('DELETE FROM buchungen WHERE zeit < ?').bind(jetzt() - 14 * TAG).run();
  } catch (e) { }
}
export async function abbuchen(db, id, betrag) {
  if (!(betrag > 0)) return null;
  const r = await db.prepare('UPDATE spieler SET chips = chips - ? WHERE id = ? AND chips >= ? RETURNING chips').bind(betrag, id, betrag).first();
  if (r) await buchen(db, id, -betrag, r.chips);
  return r ? r.chips : null;
}
export async function gutschrift(db, id, betrag) {
  if (!(betrag > 0)) return null;
  const r = await db.prepare('UPDATE spieler SET chips = chips + ? WHERE id = ? RETURNING chips').bind(betrag, id).first();
  if (r) await buchen(db, id, betrag, r.chips);
  return r ? r.chips : null;
}
export async function kurzprofil(db, id) {
  const p = await db.prepare('SELECT id, name, av, chips, xp FROM spieler WHERE id = ?').bind(id).first();
  return p ? { id: p.id, name: p.name, av: json(p.av, {}), chips: p.chips, level: levelAus(p.xp) } : null;
}

/* ---------- Freunde, Chips senden ---------- */
export const SENDEN_PRO_TAG = 10000;
export const SENDEN_AB_LEVEL = 3;
const BERLIN = 3600;
function tagBeginn(t) { return Math.floor((t + BERLIN) / TAG) * TAG - BERLIN; }
export async function tischSetzen(db, id, tisch) {
  try { await db.prepare('UPDATE spieler SET tisch = ?, tisch_zeit = ? WHERE id = ?').bind(tisch, jetzt(), id).run(); } catch (e) { }
}
// Bots wirken wie echte Freunde: mal online, mal nicht (wechselt stündlich), sitzen aber nie an einem Tisch, dem man folgen kann
function botStatus(b, t) {
  const h = Math.floor(t / 3600), x = Math.sin((h + 13) * 12.9898 + b.id * 78.233) * 43758.5453;
  return (x - Math.floor(x)) < 0.45;
}
export async function freundeListe(db, id, hubNamen = []) {
  const t = jetzt();
  const eigene = (await db.prepare('SELECT b FROM freunde WHERE a = ? UNION SELECT a FROM freunde WHERE b = ?').bind(id, id).all()).results.map((r) => r.b ?? r.a);
  const namen = (Array.isArray(hubNamen) ? hubNamen : []).filter((n) => typeof n === 'string').slice(0, 200).map((n) => n.toLowerCase());
  const ids = new Set(eigene.filter((x) => x > 0));
  const hubIds = new Set();
  if (namen.length) {
    const ph = namen.map(() => '?').join(',');
    for (const r of (await db.prepare(`SELECT id FROM spieler WHERE hub_name IN (${ph})`).bind(...namen).all()).results) { ids.add(r.id); hubIds.add(r.id); }
  }
  ids.delete(id);
  const liste = [];
  if (ids.size) {
    const arr = [...ids]; const ph = arr.map(() => '?').join(',');
    for (const p of (await db.prepare(`SELECT id, name, av, xp, zuletzt, tisch, tisch_zeit FROM spieler WHERE id IN (${ph})`).bind(...arr).all()).results) {
      const amTisch = p.tisch && t - (p.tisch_zeit || 0) < 6 * 3600;
      liste.push({ id: p.id, name: p.name, av: json(p.av, {}), level: levelAus(p.xp), online: amTisch || t - (p.zuletzt || 0) < 180, tisch: amTisch ? p.tisch : null, hub: hubIds.has(p.id), eigen: eigene.includes(p.id) });
    }
  }
  for (const b of eigene.filter((x) => x < 0)) {
    const bot = BOTS[-b - 1]; if (!bot) continue;
    liste.push({ id: b, name: bot.name, av: bot.av, level: bot.level, online: botStatus(bot, t), tisch: null, hub: false, eigen: true });
  }
  liste.sort((a, b) => (b.online - a.online) || (!!b.tisch - !!a.tisch) || a.name.localeCompare(b.name));
  const heute = await db.prepare('SELECT COALESCE(SUM(betrag), 0) AS s FROM geschenke WHERE von = ? AND zeit >= ?').bind(id, tagBeginn(t)).first();
  return { freunde: liste, gesendetHeute: heute.s, proTag: SENDEN_PRO_TAG };
}
export async function freundHinzu(db, id, ziel) {
  if (!ziel || ziel === id) return { fehler: 'selbst' };
  if (ziel < 0 && !BOTS[-ziel - 1]) return { fehler: 'unbekannt' };
  if (ziel > 0 && !(await db.prepare('SELECT id FROM spieler WHERE id = ?').bind(ziel).first())) return { fehler: 'unbekannt' };
  await db.prepare('INSERT OR IGNORE INTO freunde (a, b, erstellt) VALUES (?, ?, ?)').bind(id, ziel, jetzt()).run();
  return { ok: true };
}
export async function freundNachName(db, id, name) {
  name = String(name || '').trim(); if (name.length < 2) return { fehler: 'name' };
  const p = await db.prepare('SELECT id FROM spieler WHERE (name = ? COLLATE NOCASE OR hub_name = ?) AND id != ? ORDER BY zuletzt DESC LIMIT 1').bind(name, name.toLowerCase(), id).first();
  if (p) return freundHinzu(db, id, p.id);
  const b = BOTS.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (b) return freundHinzu(db, id, b.id);
  return { fehler: 'nicht_gefunden' };
}
export async function freundWeg(db, id, ziel) {
  await db.batch([db.prepare('DELETE FROM freunde WHERE a = ? AND b = ?').bind(id, ziel), db.prepare('DELETE FROM freunde WHERE a = ? AND b = ?').bind(ziel, id)]);
  return { ok: true };
}
export async function chipsSenden(db, id, an, betrag) {
  betrag = Math.floor(+betrag);
  if (!(betrag >= 100)) return { fehler: 'betrag' };
  if (!an || an === id) return { fehler: 'empfaenger' };
  const t = jetzt();
  const heute = (await db.prepare('SELECT COALESCE(SUM(betrag), 0) AS s FROM geschenke WHERE von = ? AND zeit >= ?').bind(id, tagBeginn(t)).first()).s;
  if (heute + betrag > SENDEN_PRO_TAG) return { fehler: 'limit', rest: Math.max(0, SENDEN_PRO_TAG - heute) };
  // gegen "Füttern" mit frischen Zweitkonten: Senden erst ab Level 3
  const ich = await db.prepare('SELECT xp FROM spieler WHERE id = ?').bind(id).first();
  if (!ich || levelAus(ich.xp) < SENDEN_AB_LEVEL) return { fehler: 'level', level: SENDEN_AB_LEVEL };
  if (an > 0 && !(await db.prepare('SELECT id FROM spieler WHERE id = ?').bind(an).first())) return { fehler: 'empfaenger' };
  if (an < 0 && !BOTS[-an - 1]) return { fehler: 'empfaenger' };
  const rest = await abbuchen(db, id, betrag);
  if (rest === null) return { fehler: 'chips' };
  if (an > 0) await gutschrift(db, an, betrag);
  await db.prepare('INSERT INTO geschenke (von, an, betrag, zeit) VALUES (?, ?, ?, ?)').bind(id, an, betrag, t).run();
  return { ok: true, chips: rest, gesendetHeute: heute + betrag };
}
// ungelesene Geschenke (werden beim Abholen als gelesen markiert)
export async function geschenkeAbholen(db, id) {
  const l = (await db.prepare('SELECT g.id, g.betrag, g.zeit, s.name, s.av FROM geschenke g JOIN spieler s ON s.id = g.von WHERE g.an = ? AND g.gelesen = 0 ORDER BY g.zeit').bind(id).all()).results;
  if (l.length) await db.prepare('UPDATE geschenke SET gelesen = 1 WHERE an = ? AND gelesen = 0').bind(id).run();
  return { geschenke: l.map((g) => ({ betrag: g.betrag, zeit: g.zeit, von: g.name, av: json(g.av, {}) })) };
}

/* Ereignis nach einer Runde: XP, Statistik, Missionen, Turnierpunkte.
   e = { einsatz, netto, felder: { bj_h: 1, … }, best: Kategorie (Poker) } – gibt Neuigkeiten für den Spieler zurück */
export async function ereignis(db, id, e) {
  const p = await lade(db, id); if (!p) return null;
  const stats = json(p.stats, {});
  const f = e.felder || {};
  for (const k in f) stats[k] = (stats[k] || 0) + f[k];
  stats.einsatz = (stats.einsatz || 0) + (e.einsatz || 0);
  if (e.netto > 0) stats.gewinn = (stats.gewinn || 0) + e.netto;
  if (e.netto > (stats.groesster || 0)) stats.groesster = e.netto;
  if (e.best !== undefined && e.best > (stats.pk_best || -1)) stats.pk_best = e.best;
  const xpAlt = p.xp;
  const xpNeu = xpAlt + Math.max(1, Math.round(Math.sqrt(e.einsatz || 0) * 0.9)) + (e.netto > 0 ? 2 : 0);
  const lvAlt = levelAus(xpAlt), lvNeu = levelAus(xpNeu);
  const m = missionenAktuell(p);
  const fertig = [];
  for (const x of m.liste) {
    if (x.ab || x.stand >= x.ziel) continue;
    let plus = x.feld === 'einsatz' ? (e.einsatz || 0) : x.feld === 'gewinn' ? Math.max(0, e.netto || 0) : (f[x.feld] || 0);
    if (plus > 0) { x.stand = Math.min(x.ziel, x.stand + plus); if (x.stand >= x.ziel) fertig.push(x.text); }
  }
  let bonus = 0;
  for (let l = lvAlt + 1; l <= lvNeu; l++) bonus += levelBelohnung(l);
  const erfAlt = json(p.erfolge, {});
  const ctx = { chips: p.chips + bonus, level: lvNeu, streak: p.streak };
  const neueErfolge = ERFOLGE.filter((x) => !erfAlt[x.id] && x.test(stats, ctx) && !x.test(json(p.stats, {}), { chips: p.chips, level: lvAlt, streak: p.streak })).map((x) => x.name);
  const r = await db.prepare('UPDATE spieler SET xp = ?, stats = ?, missionen = ?, chips = chips + ? WHERE id = ? RETURNING chips')
    .bind(xpNeu, JSON.stringify(stats), JSON.stringify(m), bonus, id).first();
  if (e.netto > 0) {
    await db.prepare('INSERT INTO turnier (woche, spieler_id, punkte) VALUES (?, ?, ?) ON CONFLICT (woche, spieler_id) DO UPDATE SET punkte = punkte + excluded.punkte')
      .bind(wocheNr(), id, e.netto).run();
  }
  return { chips: r.chips, xp: xpNeu, level: lvNeu, levelAuf: lvNeu > lvAlt ? { level: lvNeu, bonus } : null, missionFertig: fertig, erfolge: neueErfolge,
    xpLevel: xpFuer(lvNeu), xpNaechstes: xpFuer(lvNeu + 1) };
}
