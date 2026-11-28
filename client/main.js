// Einstieg: Laden, Anmelden (Hub-Konto oder Gast), Lobby, Tische
import { freundeInit } from './freunde.js';
import { el, $, toast } from './ui.js';
import { api, hatSitzung, sitzungSetzen, hubAusweis } from './api.js';
import { konto, laden, zeitAbgleich } from './konto.js';
import { vorladen } from './szene.js';
import { kartenVorladen } from './texturen.js';
import { lobbyZeigen, lobbyInit } from './lobby.js';
import { TischAnsicht } from './tischansicht.js';
import * as B from './belohnungen.js';
import { musik } from './ton.js';

const wurzel = $('#app');
let lobbyWeg = null, tisch = null;

function balken(p, t) { const b = $('#laden .ladebalken i'); if (b) b.style.width = Math.round(p * 100) + '%'; if (t) $('#laden .hinweis').textContent = t; }

async function anmelden() {
  const ausweis = await hubAusweis();
  if (ausweis) {
    try { const r = await api('POST', '/api/hub', { ausweis }); sitzungSetzen(r.token); return; } catch (e) { console.warn('[Casino] Hub-Anmeldung fehlgeschlagen', e.message, e.status); }
  }
  if (hatSitzung()) {
    try { await laden(); return; } catch (e) { if (e.status === 401) sitzungSetzen(null); else throw e; }
  }
  $('#laden').style.opacity = '0'; $('#laden').classList.add('weg');
  await B.willkommenDialog();
}

function zurLobby() {
  tisch = null;
  if (lobbyWeg) lobbyWeg();
  lobbyWeg = lobbyZeigen(wurzel);
  musik('lobby');
  // Gewinne aus einer Runde, die nach dem Verlassen noch zu Ende lief, kommen etwas später an
  laden().catch(() => { });
  for (const ms of [2500, 8000, 20000]) setTimeout(() => { if (!tisch) laden().catch(() => { }); }, ms);
}
function tischOeffnen(id) {
  if (lobbyWeg) { lobbyWeg(); lobbyWeg = null; }
  tisch = new TischAnsicht(wurzel, id, zurLobby);
  musik({ pk: 'poker', bj: 'blackjack', rl: 'roulette' }[id.slice(0, 2)]);
}
lobbyInit(tischOeffnen);
freundeInit(tischOeffnen);

async function start() {
  balken(0.05, 'Lade Tische …');
  const modelle = Promise.all([vorladen((p) => balken(0.05 + p * 0.6)), kartenVorladen()]);
  try {
    const st = await api('GET', '/api/stufen'); window.STUFEN = st.stufen;
    await anmelden();
    await modelle;
    balken(0.8, 'Lade dein Konto …');
    const ich = await laden();
    zeitAbgleich(ich.gratis.jetzt * 1000);
    await document.fonts.ready;
    balken(1, '');
  } catch (e) {
    console.error(e);
    $('#laden .hinweis').textContent = 'Verbindung fehlgeschlagen. Bitte neu laden.';
    return;
  }
  const l = $('#laden'); l.style.opacity = '0'; setTimeout(() => l.remove(), 500);
  zurLobby();
  // Belohnungen gleich beim Start zeigen
  const ich = konto.ich;
  if (location.hash.includes('test')) { /* Test: keine Popups */ }
  else if (ich.turnier.preis) B.turnierPreisDialog(ich.turnier.preis);
  else if (ich.bonus.verfuegbar) setTimeout(() => B.tagesbonusDialog(), 400);
  // Direktstart per Adresse (#tisch=bj-a-1) – zum Testen
  const m = /tisch=([a-z]{2}-[a-d]-\d)/.exec(location.hash);
  if (m) tischOeffnen(m[1]);
}
start();
