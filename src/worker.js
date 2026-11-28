// Casino-Worker: statische Dateien, Konto-API und WebSocket-Weiterleitung an die Tische
import * as K from './konto.js';
import { STUFEN, TISCHE_JE_STUFE, tischInfo, CODE_ZEICHEN, mindestChips } from './tische.js';
export { Tisch } from './tisch.js';

const antwort = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fehler = (status, f) => antwort({ fehler: f }, status);

async function body(req) { try { return await req.json(); } catch (e) { return {}; } }

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pfad = url.pathname;
    if (pfad.startsWith('/ws/')) {
      const id = pfad.slice(4);
      if (!tischInfo(id)) return new Response('Tisch unbekannt', { status: 404 });
      return env.TISCH.get(env.TISCH.idFromName(id)).fetch(request);
    }
    if (!pfad.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      const db = env.DB;
      await K.schema(db);
      const m = request.method;
      if (pfad === '/api/gast' && m === 'POST') { const b = await body(request); const r = await K.gastAnlegen(db, b.name, b.av); return r.fehler ? fehler(400, r.fehler) : antwort(r); }
      if (pfad === '/api/hub' && m === 'POST') {
        const b = await body(request);
        if (!env.HUB || typeof b.ausweis !== 'string' || !/^[0-9a-f]{64}$/.test(b.ausweis)) return fehler(400, 'ausweis');
        const r = await env.HUB.fetch('https://hub.leifps.de/api/ausweis/pruefen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: b.ausweis, spiel: 'casino' }) });
        if (!r.ok) return antwort({ fehler: 'ausweis', hub: r.status }, 401);
        const nutzer = await r.json();
        if (!nutzer || !nutzer.id) return fehler(401, 'ausweis');
        return antwort(await K.hubAnmelden(db, nutzer));
      }
      if (pfad === '/api/stufen' && m === 'GET') return antwort({ stufen: STUFEN, tische: TISCHE_JE_STUFE });

      const tok = (/^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization') || '') || [])[1];
      const id = await K.sitzung(db, tok);
      if (!id) return fehler(401, 'nicht_angemeldet');

      if (pfad === '/api/ich' && m === 'GET') { const r = await K.ich(db, id); return r ? antwort(r) : fehler(401, 'nicht_angemeldet'); }
      if (pfad === '/api/profil' && m === 'POST') { const r = await K.profilAendern(db, id, await body(request)); return r.fehler ? fehler(400, r.fehler) : antwort(r); }
      if (pfad === '/api/bonus' && m === 'POST') return antwort(await K.tagesbonus(db, id));
      if (pfad === '/api/gratis' && m === 'POST') return antwort(await K.gratisChips(db, id));
      if (pfad === '/api/rettung' && m === 'POST') return antwort(await K.rettung(db, id));
      if (pfad === '/api/mission' && m === 'POST') { const b = await body(request); return antwort(await K.missionAbholen(db, id, b.idx)); }
      if (pfad === '/api/erfolg' && m === 'POST') { const b = await body(request); return antwort(await K.erfolgAbholen(db, id, String(b.id || ''))); }
      if (pfad === '/api/turnier' && m === 'POST') return antwort(await K.turnierAbholen(db, id));
      if (pfad === '/api/ranglisten' && m === 'GET') return antwort(await K.ranglisten(db, id));
      if (pfad === '/api/freunde' && m === 'POST') { const b = await body(request); return antwort(await K.freundeListe(db, id, b.hub)); }
      if (pfad === '/api/freunde/hinzu' && m === 'POST') { const b = await body(request); return antwort(await K.freundNachName(db, id, b.name)); }
      if (pfad === '/api/freunde/weg' && m === 'POST') { const b = await body(request); return antwort(await K.freundWeg(db, id, +b.id | 0)); }
      if (pfad === '/api/senden' && m === 'POST') { const b = await body(request); return antwort(await K.chipsSenden(db, id, +b.an | 0, b.betrag)); }
      if (pfad === '/api/geschenke' && m === 'POST') return antwort(await K.geschenkeAbholen(db, id));
      if (pfad === '/api/privat' && m === 'POST') {
        // privaten Freundestisch anlegen: Code merken, damit Freunde nur den Code brauchen
        const b = await body(request);
        if (!STUFEN[b.spiel] || !STUFEN[b.spiel].some((s) => s.id === b.stufe)) return fehler(400, 'stufe');
        const p = await K.kurzprofil(db, id);
        const n1 = mindestChips(b.spiel, STUFEN[b.spiel].find((s) => s.id === b.stufe));
        if (p.chips < n1) return antwort({ fehler: 'chips', noetig: n1 });
        let code = '';
        for (let v = 0; v < 6; v++) {
          const z = new Uint8Array(5); crypto.getRandomValues(z);
          code = [...z].map((x) => CODE_ZEICHEN[x % CODE_ZEICHEN.length]).join('');
          const r = await db.prepare('INSERT OR IGNORE INTO privat (code, spiel, stufe, von, erstellt) VALUES (?, ?, ?, ?, ?)').bind(code, b.spiel, b.stufe, id, K.jetzt()).run();
          if (r.meta.changes) break;
        }
        return antwort({ id: `${b.spiel}-${b.stufe}-p${code}`, code });
      }
      if (pfad === '/api/privat/beitreten' && m === 'POST') {
        const b = await body(request);
        const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const r = await db.prepare('SELECT spiel, stufe FROM privat WHERE code = ?').bind(code).first();
        if (!r) return antwort({ fehler: 'code' });
        const p = await K.kurzprofil(db, id);
        const n2 = mindestChips(r.spiel, STUFEN[r.spiel].find((s) => s.id === r.stufe));
        if (p.chips < n2) return antwort({ fehler: 'chips', noetig: n2 });
        return antwort({ id: `${r.spiel}-${r.stufe}-p${code}` });
      }
      if (pfad === '/api/tisch' && m === 'GET') {
        // Schnellstart: Tisch dieser Stufe wählen, bevorzugt einen, an dem schon echte Spieler sitzen
        const spiel = url.searchParams.get('spiel'), stufe = url.searchParams.get('stufe');
        if (!STUFEN[spiel] || !STUFEN[spiel].some((s) => s.id === stufe)) return fehler(400, 'stufe');
        const p = await K.kurzprofil(db, id);
        const n3 = mindestChips(spiel, STUFEN[spiel].find((s) => s.id === stufe));
        if (p.chips < n3) return antwort({ fehler: 'chips', noetig: n3 });
        const infos = await Promise.all(Array.from({ length: TISCHE_JE_STUFE }, (_, i) => {
          const tid = `${spiel}-${stufe}-${i + 1}`;
          return env.TISCH.get(env.TISCH.idFromName(tid)).fetch('https://tisch/info/' + tid).then((r) => r.json()).catch(() => null);
        }));
        let best = null;
        for (const t of infos) if (t && t.belegt < t.plaetze && (!best || t.menschen > best.menschen || (t.menschen === best.menschen && Math.random() < 0.4))) best = t;
        return antwort({ id: best ? best.id : `${spiel}-${stufe}-${1 + Math.floor(Math.random() * TISCHE_JE_STUFE)}` });
      }
      return fehler(404, 'unbekannt');
    } catch (e) {
      return fehler(500, 'server');
    }
  }
};
