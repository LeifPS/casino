// Ein Tisch = ein Durable Object. Verwaltet Verbindungen, Plätze, Chat und Mitspieler; die Spielregeln liegen in den Steuerungen.
import { tischInfo, mindestChips } from './tische.js';
import * as K from './konto.js';
import { BOTS, botNachId, freierBot, satz, natuerlich, antwortAuf, persKopie } from './bots.js';
import { zufall, zufallInt } from './spiele/karten.js';
import { BlackjackSteuerung } from './tische/bj.js';
import { RouletteSteuerung } from './tische/rl.js';
import { PokerSteuerung } from './tische/pk.js';

const EMOJIS = 12;
const LAENDER = ['de', 'at', 'ch', 'nl', 'fr', 'it', 'pl', 'es', 'tr'];

export class Tisch {
  constructor(state, env) {
    this.state = state; this.env = env; this.db = env.DB;
    this.verb = new Map();      // ws -> { sid, profil }
    this.plaetze = null; this.chat = []; this.info = null; this.st = null;
    this.timer = null; this.botTimer = []; this.offen = {}; this.geladen = false;
  }

  async init(id) {
    if (this.geladen) return;
    this.info = tischInfo(id);
    if (!this.info) throw new Error('tisch');
    await K.schema(this.db);
    // Nach einem Neustart: offene Einsätze/Stacks zurückbuchen
    const offen = (await this.state.storage.get('offen')) || {};
    for (const sid in offen) if (offen[sid] > 0) await K.gutschrift(this.db, +sid, offen[sid]);
    await this.state.storage.delete('offen');
    this.plaetze = new Array(this.info.plaetze).fill(null);
    const S = this.info.spiel === 'bj' ? BlackjackSteuerung : this.info.spiel === 'rl' ? RouletteSteuerung : PokerSteuerung;
    this.st = new S(this);
    this.botsAuffuellen(true);
    this.geladen = true;
  }

  // offene Beträge (Einsätze auf dem Tisch / Poker-Stacks), die bei einem Absturz zurückgebucht werden
  offenSetzen(sid, betrag) {
    if (betrag > 0) this.offen[sid] = betrag; else delete this.offen[sid];
    this.state.storage.put('offen', this.offen);
  }
  offenPlus(sid, d) { this.offenSetzen(sid, (this.offen[sid] || 0) + d); }

  async fetch(request) {
    const url = new URL(request.url);
    const id = url.pathname.split('/').pop();
    try { await this.init(id); } catch (e) { return new Response('Tisch unbekannt', { status: 404 }); }
    if (request.headers.get('Upgrade') !== 'websocket') return new Response(JSON.stringify(this.lobbyInfo()), { headers: { 'content-type': 'application/json' } });
    const sid = await K.sitzung(this.db, url.searchParams.get('t'));
    if (!sid) return new Response('nicht angemeldet', { status: 401 });
    const profil = await K.kurzprofil(this.db, sid);
    if (!profil) return new Response('nicht angemeldet', { status: 401 });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    // Zu wenig Chips: Verbindung annehmen und mit Grund schließen, damit der Browser es anzeigen kann (statt endlos neu zu verbinden)
    const noetig = mindestChips(this.info.spiel, this.info.stufe);
    if (this.platzVon(sid) < 0 && profil.chips < noetig) {
      try { server.close(4003, 'chips:' + noetig); } catch (e) { }
      return new Response(null, { status: 101, webSocket: client });
    }
    // dieselbe Person doppelt verbunden: alte Verbindung schließen
    for (const [ws, v] of this.verb) if (v.sid === sid) { try { ws.close(4000, 'woanders'); } catch (e) { } this.verb.delete(ws); }
    // Land für die Flagge wie bei den Mitspielern (aus der Verbindung; unbekannte Länder zeigen Deutschland)
    const cc = String((request.cf && request.cf.country) || '').toLowerCase();
    const v = { sid, profil, land: LAENDER.includes(cc) ? cc : 'de' };
    this.verb.set(server, v);
    server.addEventListener('message', (e) => this.nachricht(server, e.data));
    server.addEventListener('close', () => this.weg(server));
    server.addEventListener('error', () => this.weg(server));
    const platz = this.platzVon(sid);
    if (platz >= 0) { this.plaetze[platz].weg = false; this.plaetze[platz].ws = server; }
    else if (url.searchParams.get('zuschauen') !== '1') await this.hinsetzen(server, -1);
    this.senden([]);
    for (const c of this.chat.slice(-25)) this.einzeln(server, { t: 'chat', ...c, alt: true });
    this.st.verbunden && this.st.verbunden(sid);
    return new Response(null, { status: 101, webSocket: client });
  }

  lobbyInfo() {
    const p = this.plaetze || [];
    return { id: this.info.id, belegt: p.filter(Boolean).length, plaetze: p.length, menschen: p.filter((s) => s && s.typ === 'mensch').length };
  }

  platzVon(sid) { return this.plaetze.findIndex((s) => s && s.typ === 'mensch' && s.id === sid); }
  menschen() { return this.plaetze.filter((s) => s && s.typ === 'mensch'); }
  menschenVerbunden() { return [...this.verb.values()].length; }

  async hinsetzen(ws, wunsch) {
    const v = this.verb.get(ws); if (!v) return;
    if (this.platzVon(v.sid) >= 0) return;
    // nie zwei Hinsetz-Vorgänge derselben Person gleichzeitig (sonst doppelter Buy-in, ein Stack ginge verloren)
    this.setztSich = this.setztSich || new Set();
    if (this.setztSich.has(v.sid)) return;
    this.setztSich.add(v.sid);
    try { await this.hinsetzenSicher(ws, v, wunsch); } finally { this.setztSich.delete(v.sid); }
  }
  async hinsetzenSicher(ws, v, wunsch) {
    let p = wunsch >= 0 && wunsch < this.plaetze.length && !this.plaetze[wunsch] ? wunsch : -1;
    if (p < 0) {
      const frei = this.plaetze.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
      if (frei.length) p = frei.includes(Math.floor(this.plaetze.length / 2)) ? Math.floor(this.plaetze.length / 2) : frei[zufallInt(frei.length)];
    }
    // Tisch voll: zuschauen, bis ein Platz frei wird (niemand wird vom Platz verdrängt)
    if (p < 0) return this.einzeln(ws, { t: 'hinweis', text: 'Der Tisch ist voll – du schaust zu, bis ein Platz frei wird.' });
    const sitz = { typ: 'mensch', id: v.sid, name: v.profil.name, av: v.profil.av, level: v.profil.level, chips: v.profil.chips, land: v.land, ws, weg: false };
    if (this.st.vorHinsetzen) { const ok = await this.st.vorHinsetzen(sitz, v); if (!ok) return; }
    // während des Einkaufs belegt? anderen freien Platz nehmen oder den Einkauf zurückbuchen
    if (this.plaetze[p] || this.platzVon(v.sid) >= 0) {
      const frei = this.plaetze.findIndex((x) => !x);
      if (frei < 0 || this.platzVon(v.sid) >= 0) {
        if (sitz.stack > 0) { await K.gutschrift(this.db, v.sid, sitz.stack); const alt = this.plaetze[this.platzVon(v.sid)]; this.offenSetzen(v.sid, alt ? (alt.stack ?? 0) : 0); }
        return this.einzeln(ws, { t: 'hinweis', text: 'Der Platz wurde gerade besetzt – deine Chips sind zurück auf dem Konto.' });
      }
      p = frei;
    }
    this.plaetze[p] = sitz;
    K.tischSetzen(this.db, v.sid, this.info.id);
    this.senden([{ t: 'kommt', platz: p }]);
    // Begrüßung
    this.botReaktion('hallo', 0.35, 1500 + zufall() * 3000);
    this.st.start();
  }

  aufstehen(ws) {
    const v = this.verb.get(ws); if (!v) return;
    const p = this.platzVon(v.sid); if (p < 0) return;
    if (!this.st.darfGehen(p)) {
      // Mitten in der Runde: was nicht mehr im Spiel ist, sofort auszahlen (Poker: Hand wird aufgegeben)
      if (this.st.verlassenImSpiel) this.st.verlassenImSpiel(p);
      this.plaetze[p].weg = true; this.plaetze[p].aufstehen = true; this.senden([]); return; }
    this.platzFrei(p);
  }
  async platzFrei(p) {
    const s = this.plaetze[p]; if (!s) return;
    if (this.st.vorGehen) await this.st.vorGehen(p, s);
    if (s.typ === 'mensch') K.tischSetzen(this.db, s.id, null);
    this.plaetze[p] = null;
    this.senden([{ t: 'geht', platz: p }]);
  }

  weg(ws) {
    const v = this.verb.get(ws); if (!v) return;
    this.verb.delete(ws);
    const p = this.platzVon(v.sid);
    if (p >= 0 && this.plaetze[p].ws === ws) {
      if (this.st.darfGehen(p)) this.platzFrei(p);
      else { this.plaetze[p].weg = true; this.plaetze[p].ws = null; this.senden([]); }
    }
    if (!this.verb.size) this.st.pause && this.st.pause();
  }

  nachricht(ws, roh) {
    const v = this.verb.get(ws); if (!v) return;
    v.kette = (v.kette || Promise.resolve()).then(() => this.verarbeite(ws, roh)).catch(() => { });
  }
  async verarbeite(ws, roh) {
    let m; try { m = JSON.parse(roh); } catch (e) { return; }
    const v = this.verb.get(ws); if (!v || !m || typeof m.t !== 'string') return;
    const jetzt = Date.now();
    v.rate = (v.rate || []).filter((t) => jetzt - t < 2000); v.rate.push(jetzt);
    if (v.rate.length > 25) return;
    try {
      if (m.t === 'chat') return this.chatNachricht(v, m.text);
      if (m.t === 'emoji') return this.emoji(v, m.e);
      if (m.t === 'hinsetzen') return await this.hinsetzen(ws, m.platz | 0);
      if (m.t === 'aufstehen') return this.aufstehen(ws);
      if (m.t === 'ping') return this.einzeln(ws, { t: 'pong' });
      if (m.t === 'freund') {
        // Freund vom Tisch aus hinzufügen (die Kennung bleibt auf dem Server, auch bei Mitspielern ohne Konto)
        const s = this.plaetze[m.platz | 0]; if (!s || s.id === v.sid) return;
        const r = await K.freundHinzu(this.db, v.sid, s.id);
        return this.einzeln(ws, { t: 'hinweis', text: r.ok ? s.name + ' ist jetzt dein Freund.' : 'Das hat nicht geklappt.' });
      }
      const p = this.platzVon(v.sid);
      await this.st.aktion(p, m, v, ws);
    } catch (e) {
      this.einzeln(ws, { t: 'hinweis', text: 'Fehler: ' + (e && e.message || e) });
    }
  }

  chatNachricht(v, text) {
    text = String(text || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120);
    if (!text) return;
    const p = this.platzVon(v.sid);
    const c = { von: v.profil.name, platz: p, text, zeit: Date.now() };
    this.chat.push(c); if (this.chat.length > 60) this.chat.shift();
    this.alle({ t: 'chat', ...c });
    const a = antwortAuf(text);
    if (a) this.botSagt(this.zufallsBot(), a, 1500 + zufall() * 3500);
  }
  emoji(v, e) {
    e = e | 0; if (e < 0 || e >= EMOJIS) return;
    const p = this.platzVon(v.sid); if (p < 0) return;
    this.alle({ t: 'emoji', platz: p, e });
  }

  /* ---------- Bots ---------- */
  zufallsBot() { const b = this.plaetze.map((s, i) => (s && s.typ === 'bot' ? i : -1)).filter((i) => i >= 0); return b.length ? b[zufallInt(b.length)] : -1; }
  botSagt(platz, text, verz = 0) {
    if (platz < 0 || !text) return;
    const t = setTimeout(() => {
      const s = this.plaetze[platz]; if (!s || s.typ !== 'bot') return;
      const c = { von: s.name, platz, text: natuerlich(text), zeit: Date.now() };
      this.chat.push(c); if (this.chat.length > 60) this.chat.shift();
      this.alle({ t: 'chat', ...c });
    }, verz);
    this.botTimer.push(t);
  }
  botReaktion(art, chance, verz = 1200, platz = -1) {
    if (zufall() > chance) return;
    const p = platz >= 0 ? platz : this.zufallsBot();
    const s = this.plaetze[p];
    if (!s || s.typ !== 'bot' || zufall() > 0.3 + s.pers.gespraechig * 0.7) return;
    this.botSagt(p, satz(art), verz + zufall() * 1500);
  }
  botEmoji(platz, e, verz = 600) {
    const t = setTimeout(() => { if (this.plaetze[platz] && this.plaetze[platz].typ === 'bot') this.alle({ t: 'emoji', platz, e }); }, verz);
    this.botTimer.push(t);
  }
  neuerBot(p, schonDa = false) {
    if (this.info.privat) return null;
    const belegt = new Set(this.plaetze.filter(Boolean).map((s) => s.id));
    const b = freierBot(belegt, this.st.mindestChips ? this.st.mindestChips() : 0);
    if (!b) return;
    const chips = this.st.botChips ? this.st.botChips(b, schonDa) : Math.round(b.basisChips * (0.6 + zufall() * 0.8) / 100) * 100;
    this.plaetze[p] = { typ: 'bot', id: b.id, name: b.name, av: b.av, level: b.level, land: b.land, chips, pers: persKopie(b) };
    return this.plaetze[p];
  }
  botsAuffuellen(still = false) {
    if (this.info.privat) return;
    const ziel = this.st.botZiel ? this.st.botZiel() : [2, 4];
    const belegt = this.plaetze.filter(Boolean).length;
    const soll = ziel[0] + zufallInt(ziel[1] - ziel[0] + 1);
    let n = soll - belegt;
    const evs = [];
    while (n-- > 0) {
      const frei = this.plaetze.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
      if (frei.length <= (this.st.freiLassen ? this.st.freiLassen() : 1)) break;
      const p = frei[zufallInt(frei.length)];
      if (this.neuerBot(p, still)) { evs.push({ t: 'kommt', platz: p }); if (!still) this.botReaktion('hallo', 0.4, 2000, p); }
    }
    if (evs.length && !still) this.senden(evs);
  }
  botGeht(p, still = false) {
    const s = this.plaetze[p]; if (!s || s.typ !== 'bot') return;
    if (!still && zufall() < 0.4) this.botSagt(p, satz('tschuess'));
    const t = setTimeout(() => { if (this.plaetze[p] === s) { this.plaetze[p] = null; this.senden([{ t: 'geht', platz: p }]); } }, still ? 0 : 1200);
    if (still) { clearTimeout(t); this.plaetze[p] = null; }
  }
  // zwischen Runden: Bots kommen und gehen wie echte Spieler
  botsWechsel() {
    if (this.info.privat) return;
    for (let i = 0; i < this.plaetze.length; i++) {
      const s = this.plaetze[i];
      if (s && s.typ === 'bot' && this.st.darfGehen(i) && zufall() < 0.06) this.botGeht(i);
    }
    if (zufall() < 0.35) setTimeout(() => this.botsAuffuellen(), 1500 + zufall() * 3000);
  }

  /* ---------- Senden ---------- */
  sitzOeffentlich(s, i) {
    if (!s) return null;
    return { name: s.name, av: s.av, level: s.level, chips: s.chips, land: s.land || null, weg: !!s.weg, ich: false, mensch: s.typ === 'mensch' ? s.id : 0 };
  }
  snapshot(sid) {
    const ichPlatz = this.platzVon(sid);
    return {
      tisch: { id: this.info.id, spiel: this.info.spiel, stufe: this.info.stufe, nr: this.info.nr, privat: !!this.info.privat, code: this.info.code || null },
      plaetze: this.plaetze.map((s, i) => { const o = this.sitzOeffentlich(s, i); if (o && i === ichPlatz) o.ich = true; delete o?.mensch; return o; }),
      ich: ichPlatz, jetzt: Date.now(),
      ...this.st.snapshot(sid, ichPlatz)
    };
  }
  senden(ev) {
    for (const [ws, v] of this.verb) {
      try { ws.send(JSON.stringify({ t: 'z', z: this.snapshot(v.sid), ev })); } catch (e) { }
    }
  }
  alle(m) { const t = JSON.stringify(m); for (const ws of this.verb.keys()) { try { ws.send(t); } catch (e) { } } }
  einzeln(ws, m) { try { ws.send(JSON.stringify(m)); } catch (e) { } }
  anSpieler(sid, m) { for (const [ws, v] of this.verb) if (v.sid === sid) this.einzeln(ws, m); }

  // Konto-Neuigkeiten (Level, Missionen, Erfolge) nach einer Runde an den Spieler
  async ereignis(sid, e) {
    try {
      const r = await K.ereignis(this.db, sid, e);
      if (!r) return;
      const p = this.platzVon(sid);
      if (p >= 0 && this.info.spiel !== 'pk') this.plaetze[p].chips = r.chips;
      if (p >= 0) this.plaetze[p].level = r.level;
      this.anSpieler(sid, { t: 'konto', ...r });
    } catch (x) { }
  }

  planen(fn, ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; Promise.resolve(fn()).catch(() => { }); }, ms);
  }
}
