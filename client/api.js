// Verbindung zum Server: Konto-API (HTTP) und Tische (WebSocket)
const SCHLUESSEL = 'casino.sitzung';
let token = null;
try { token = localStorage.getItem(SCHLUESSEL); } catch (e) { }

export function hatSitzung() { return !!token; }
export function sitzungSetzen(t) { token = t; try { if (t) localStorage.setItem(SCHLUESSEL, t); else localStorage.removeItem(SCHLUESSEL); } catch (e) { } }

export async function api(methode, pfad, body) {
  const r = await fetch(pfad, {
    method: methode, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  let d = null; try { d = await r.json(); } catch (e) { }
  if (!r.ok) { const f = new Error((d && d.fehler) || 'http' + r.status); f.status = r.status; throw f; }
  return d;
}

// Im Spiele-Hub: Ausweis für das Hub-Konto anfragen (der Hub antwortet nur, wenn er das kennt)
export function hubAusweis(ms = 2500) {
  return new Promise((res) => {
    if (window.parent === window) return res(null);
    const fertig = (x) => { removeEventListener('message', hoer); clearTimeout(to); res(x); };
    const hoer = (e) => {
      if (e.source !== window.parent || !e.data || e.data.lgh !== 'ausweis') return;
      fertig(typeof e.data.token === 'string' ? e.data.token : null);
    };
    addEventListener('message', hoer);
    const to = setTimeout(() => fertig(null), ms);
    try { window.parent.postMessage({ lgh: 'ausweis', spiel: 'casino' }, '*'); } catch (e) { fertig(null); }
  });
}

// Tisch-Verbindung mit automatischem Wiederverbinden
export function tischVerbinden(id, beiNachricht, beiStatus, zuschauen = false) {
  let ws = null, zu = false, versuche = 0, ping = null;
  const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/' + id + '?t=' + encodeURIComponent(token || '') + (zuschauen ? '&zuschauen=1' : '');
  const auf = () => {
    ws = new WebSocket(url);
    ws.onopen = () => { versuche = 0; beiStatus && beiStatus('offen'); ping = setInterval(() => senden({ t: 'ping' }), 20000); };
    ws.onmessage = (e) => { try { beiNachricht(JSON.parse(e.data)); } catch (x) { console.error(x); } };
    ws.onclose = (e) => {
      clearInterval(ping);
      if (zu) return;
      if (e.code === 4000) { beiStatus && beiStatus('woanders'); return; }
      if (e.code === 4003) { beiStatus && beiStatus('level:' + String(e.reason || '').split(':')[1]); return; }
      beiStatus && beiStatus('getrennt');
      setTimeout(auf, Math.min(8000, 600 * Math.pow(1.7, versuche++)));
    };
  };
  const senden = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  auf();
  return { senden, schliessen() { zu = true; clearInterval(ping); try { ws.close(); } catch (e) { } } };
}
