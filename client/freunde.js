// Freunde: Hub-Freunde automatisch, eigene per Name oder vom Tisch aus; Chips senden (Tageslimit) und an den Tisch eines Freundes setzen
import { SYM } from './zeichen.js';
import { el, fmt, chips, dialog, toast, belohnung } from './ui.js';
import { api } from './api.js';
import { konto, laden, chipsSetzen } from './konto.js';
import { avatarSvg } from './avatar.js';
import { ton } from './ton.js';

let tischOeffnen = null;
export function freundeInit(f) { tischOeffnen = f; }

const SPIELNAME = { pk: 'Texas Hold\'em', bj: 'Blackjack', rl: 'Roulette' };
function tischText(id) {
  const [sp, st, nr] = id.split('-');
  const s = (window.STUFEN && window.STUFEN[sp] || []).find((x) => x.id === st);
  return (SPIELNAME[sp] || sp) + ' · ' + (s ? s.name : st) + ' · Tisch ' + nr;
}

// Hub-Freundesliste über den Hub (nur wenn das Casino im Hub läuft)
function hubFreunde(ms = 1500) {
  return new Promise((res) => {
    if (window.parent === window) return res([]);
    const fertig = (x) => { removeEventListener('message', hoer); clearTimeout(to); res(x); };
    const hoer = (e) => { if (e.source === window.parent && e.data && e.data.lgh === 'freunde') fertig(Array.isArray(e.data.liste) ? e.data.liste : []); };
    addEventListener('message', hoer);
    const to = setTimeout(() => fertig([]), ms);
    try { window.parent.postMessage({ lgh: 'freunde', spiel: 'casino' }, '*'); } catch (e) { fertig([]); }
  });
}

export async function freundeDialog() {
  const liste = el('div', { class: 'freunde-liste' }, el('div', { class: 'leer' }, 'Lade Freunde …'));
  const eingabe = el('input', { class: 'feld', placeholder: 'Name eines Spielers', maxlength: 24 });
  const info = el('div', { class: 'freunde-info' });
  const hinzu = el('form', { class: 'freunde-hinzu', onsubmit: async (e) => {
    e.preventDefault(); const n = eingabe.value.trim(); if (!n) return;
    const r = await api('POST', '/api/freunde/hinzu', { name: n });
    if (r.fehler) toast(r.fehler === 'nicht_gefunden' ? 'Niemanden mit diesem Namen gefunden.' : r.fehler === 'selbst' ? 'Das bist du selbst.' : 'Das hat nicht geklappt.');
    else { toast(n + ' ist jetzt dein Freund.', 'gruen'); eingabe.value = ''; neuLaden(); }
  } }, eingabe, el('button', { class: 'knopf gruen', type: 'submit', html: SYM.plus + 'Hinzufügen' }));
  const d = dialog({ titel: 'Freunde', inhalt: el('div', {}, hinzu, info, liste), breite: 560 });
  let hubNamen = null;
  async function neuLaden() {
    if (hubNamen === null) hubNamen = (await hubFreunde()).map((f) => f.name);
    const r = await api('POST', '/api/freunde', { hub: hubNamen });
    if (!r || !r.freunde) return;
    info.innerHTML = `Heute verschenkt: ${chips(r.gesendetHeute)} von ${chips(r.proTag)}`;
    liste.innerHTML = '';
    if (!r.freunde.length) liste.append(el('div', { class: 'leer' }, 'Noch keine Freunde. Füge Spieler per Name hinzu oder tippe am Tisch auf einen Mitspieler.'));
    for (const f of r.freunde) liste.append(zeile(f, r, neuLaden, d));
  }
  neuLaden();
}

function zeile(f, r, neuLaden, d) {
  const status = f.tisch ? 'Spielt ' + tischText(f.tisch) : f.online ? 'Online' : 'Offline';
  const knoepfe = el('div', { class: 'f-knoepfe' });
  if (f.tisch && tischOeffnen) {
    const [sp, st] = f.tisch.split('-');
    const stufe = (window.STUFEN && window.STUFEN[sp] || []).find((x) => x.id === st);
    const noetig = stufe ? (sp === 'pk' ? stufe.minBuy : stufe.min) : 0;
    const fehlt = konto.ich && konto.ich.chips < noetig ? noetig : 0;
    knoepfe.append(el('button', { class: 'knopf gruen klein' + (fehlt ? ' aus' : ''), onclick: () => {
      ton('klick');
      if (fehlt) return toast('Für den Tisch von ' + f.name + ' brauchst du ' + fmt(fehlt) + ' Chips.');
      d.schliessen(); tischOeffnen(f.tisch);
    } }, fehlt ? 'Ab ' + fmt(fehlt) : 'Beitreten'));
  }
  knoepfe.append(el('button', { class: 'knopf gold klein', html: SYM.geschenk + 'Senden', onclick: () => sendenDialog(f, r, neuLaden) }));
  if (f.eigen) knoepfe.append(el('button', { class: 'knopf dunkel klein', title: 'Entfernen', html: SYM.kreuz, onclick: async () => { await api('POST', '/api/freunde/weg', { id: f.id }); neuLaden(); } }));
  return el('div', { class: 'liste-zeile freund' + (f.online ? ' online' : '') },
    el('div', { class: 'f-av', html: avatarSvg(f.av) }),
    el('div', { class: 'f-text' },
      el('div', { class: 'f-name' }, f.name, f.hub ? el('span', { class: 'f-hub' }, 'Hub') : ''),
      el('div', { class: 'f-status' }, el('i', { class: 'f-punkt' }), 'Level ' + f.level + ' · ' + status)),
    knoepfe);
}

function sendenDialog(f, r, neuLaden) {
  const rest = Math.max(0, r.proTag - r.gesendetHeute);
  const ich = konto.ich ? konto.ich.chips : 0;
  const max = Math.min(rest, ich);
  if (max < 100) return toast(rest < 100 ? 'Du hast heute schon ' + fmt(r.proTag) + ' Chips verschenkt.' : 'Du hast nicht genug Chips.');
  let betrag = Math.min(1000, max);
  const anzeige = el('div', { class: 'titel senden-betrag', html: chips(betrag) });
  const regler = el('input', { type: 'range', min: 100, max, step: 100, value: betrag, oninput: () => { betrag = +regler.value; anzeige.innerHTML = chips(betrag); } });
  const schnell = el('div', { class: 'senden-schnell' }, [500, 1000, 2500, 5000, 10000].filter((x) => x <= max).map((x) => el('button', { class: 'knopf dunkel klein', onclick: () => { betrag = x; regler.value = x; anzeige.innerHTML = chips(x); } }, fmt(x))));
  const dd = dialog({
    titel: 'Chips senden', breite: 420,
    inhalt: el('div', { class: 'senden' },
      el('div', { class: 'f-av gross', html: avatarSvg(f.av) }),
      el('div', { class: 'f-name' }, 'an ' + f.name),
      anzeige, regler, schnell,
      el('div', { class: 'klein-info' }, 'Noch ' + fmt(rest) + ' Chips heute möglich'),
      el('button', { class: 'knopf gold', style: 'width:100%;margin-top:12px', onclick: async () => {
        const x = await api('POST', '/api/senden', { an: f.id, betrag });
        if (x.fehler) return toast(x.fehler === 'level' ? 'Chips senden geht ab Level ' + x.level + '.' : x.fehler === 'limit' ? 'Tageslimit erreicht (noch ' + fmt(x.rest) + ').' : x.fehler === 'chips' ? 'Nicht genug Chips.' : 'Das hat nicht geklappt.');
        ton('muenzen'); chipsSetzen(x.chips); dd.schliessen(); toast(fmt(betrag) + ' Chips an ' + f.name + ' gesendet', 'gruen'); neuLaden();
      } }, 'Senden'))
  });
}

// Geschenke von Freunden anzeigen (wird nach dem Laden des Kontos aufgerufen)
let pruefe = false;
export async function geschenkePruefen() {
  if (pruefe || !konto.ich || !konto.ich.geschenkeNeu) return;
  pruefe = true;
  try {
    const r = await api('POST', '/api/geschenke');
    const summe = (r.geschenke || []).reduce((a, g) => a + g.betrag, 0);
    if (summe > 0) {
      const von = [...new Set(r.geschenke.map((g) => g.von))];
      belohnung(summe, 'Geschenk von ' + (von.length > 2 ? von.slice(0, 2).join(', ') + ' und weiteren' : von.join(' und ')));
      laden();
    }
  } finally { pruefe = false; }
}
