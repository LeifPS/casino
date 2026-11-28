// Lobby: Kopfleiste mit Konto, Banner (Turnier, Missionen), Spiele-Kacheln, Stufenwahl
import { freundeDialog, geschenkePruefen } from './freunde.js';
import { SYM, spielIcon } from './zeichen.js';
import { el, fmt, kurz, chips, dialog, toast, dauer, IKON, $, zaehlen } from './ui.js';
import { konto, beiAenderung, offen, serverJetzt, laden } from './konto.js';
import { avatarSvg } from './avatar.js';
import { api } from './api.js';
import { ton } from './ton.js';
import * as B from './belohnungen.js';

const SPIELE = [
  { id: 'pk', name: 'Texas Hold\'em', bild: 'bilder/poker.webp', gross: true, hot: true },
  { id: 'bj', name: 'Blackjack', bild: 'bilder/blackjack.webp', gross: true },
  { id: 'rl', name: 'Roulette', bild: 'bilder/roulette.webp', gross: true },
];
const BALD = ['Omaha', 'Slots', 'Sportwetten', 'Keno', 'Video Poker', 'Baccarat', 'Craps', 'Ultimate Hold\'em',
  'Pai Gow Poker', 'Set Poker', 'Karibisches Poker', 'Pokerwetten', 'Split Bet Poker', 'Spades', 'Flieger', 'Glücksrad'];

let starteTisch = null;
export function lobbyInit(f) { starteTisch = f; }

// Plausible Spielerzahlen je Tageszeit
function online(spiel) {
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  const basis = { pk: 2400, bj: 1700, rl: 1400 }[spiel] || 500;
  const tag = 0.55 + 0.45 * Math.sin((h - 9) / 24 * Math.PI * 2);
  return Math.round(basis * tag + Math.sin(Date.now() / 60000 + basis) * 60);
}

export function kopfleiste(mitZurueck = null) {
  const ich = konto.ich;
  const leiste = el('div', { class: 'leiste' });
  const avK = el('div', { class: 'av' });
  const nm = el('div', { class: 'nm' });
  const xpb = el('div', { class: 'xpb' }, el('i'));
  const profil = el('button', { class: 'profil', onclick: () => { ton('klick'); B.profilDialog(); } }, avK, el('div', {}, nm, xpb));
  const chipsK = el('span', { class: 'zahl' });
  const plus = el('button', { class: 'plus', onclick: () => { ton('klick'); B.chipsDialog(); } }, '+');
  const kontoChips = el('div', { class: 'konto-chips' }, chipsK, plus);
  const gratis = el('button', { class: 'gratis-knopf', onclick: () => { ton('klick'); B.gratisAbholen(); } });
  const ik = (svg, text, f, badge) => { const b = el('button', { class: 'ikon', onclick: () => { ton('klick'); f(); } }, el('i', { html: svg }), el('span', {}, text)); if (badge) b.append(badge); return b; };
  const mBadge = el('i', { class: 'punkt versteckt' }), eBadge = el('i', { class: 'punkt versteckt' }), bBadge = el('i', { class: 'punkt versteckt' }, '!');
  const rechts = el('div', { class: 'rechts' },
    ik(IKON.turnier, 'Bonus', () => B.tagesbonusDialog(), bBadge),
    ik(IKON.mission, 'Missionen', () => B.missionenDialog(), mBadge),
    ik(IKON.erfolg, 'Erfolge', () => B.erfolgeDialog(), eBadge),
    ik(SYM.freunde, 'Freunde', () => freundeDialog()),
    ik(IKON.rangliste, 'Ranglisten', () => B.ranglistenDialog()),
    ik(IKON.einstellungen, 'Optionen', () => B.einstellungenDialog()));
  if (mitZurueck) leiste.append(el('button', { class: 'knopf dunkel', style: 'font-size:15px;padding:7px 12px', onclick: mitZurueck }, 'Lobby'));
  leiste.append(profil, kontoChips, gratis, rechts);
  let alteChips = null;
  const aktualisieren = (ich) => {
    if (!ich) return;
    avK.innerHTML = avatarSvg(ich.av) + lvRing(ich) + `<span class="lvzahl">${ich.level}</span>`;
    nm.textContent = ich.name;
    xpb.firstChild.style.width = Math.min(100, (ich.xp - ich.xpLevel) / Math.max(1, ich.xpNaechstes - ich.xpLevel) * 100) + '%';
    if (alteChips !== null && alteChips !== ich.chips && Math.abs(ich.chips - alteChips) > 0) zaehlen(chipsK, alteChips, ich.chips, 800, (n) => chips(n));
    else chipsK.innerHTML = chips(ich.chips);
    alteChips = ich.chips;
    geschenkePruefen();
    const o = offen(ich);
    mBadge.classList.toggle('versteckt', !o.missionen); mBadge.textContent = o.missionen;
    eBadge.classList.toggle('versteckt', !o.erfolge); eBadge.textContent = o.erfolge;
    bBadge.classList.toggle('versteckt', !o.bonus);
  };
  const uhr = () => {
    const ich = konto.ich; if (!ich) return;
    const rest = ich.gratis.ab - serverJetzt() / 1000;
    gratis.classList.toggle('bereit', rest <= 0);
    gratis.innerHTML = SYM.geschenk + (rest <= 0 ? kurz(ich.gratis.betrag) + ' gratis' : dauer(rest));
  };
  aktualisieren(ich); uhr();
  const weg = beiAenderung(aktualisieren);
  const iv = setInterval(uhr, 1000);
  leiste.aufraeumen = () => { weg(); clearInterval(iv); };
  return leiste;
}
function lvRing(ich) {
  const p = Math.min(1, (ich.xp - ich.xpLevel) / Math.max(1, ich.xpNaechstes - ich.xpLevel));
  const u = 2 * Math.PI * 23;
  return `<svg class="lvring" viewBox="0 0 50 50"><circle cx="25" cy="25" r="23" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="3"/><circle cx="25" cy="25" r="23" fill="none" stroke="#33d6ff" stroke-width="3" stroke-dasharray="${u * p} ${u}" transform="rotate(-90 25 25)" stroke-linecap="round"/></svg>`;
}

export function lobbyZeigen(wurzel) {
  wurzel.innerHTML = '';
  const lobby = el('div', { id: 'lobby', class: 'teppich' });
  const leiste = kopfleiste();
  const inhalt = el('div', { class: 'inhalt' });
  // Banner
  const turnierB = el('button', { class: 'banner turnier', onclick: () => { ton('klick'); B.ranglistenDialog('turnier'); } },
    el('div', { class: 'b-ikon', html: SYM.pokal }), el('div', {}, el('div', { class: 'b-titel' }, 'Wochenturnier'), el('div', { class: 'b-text' }, 'Jeder Gewinn zählt – 1 Million für Platz 1!')), el('div', { class: 'countdown' }));
  const missB = el('button', { class: 'banner missionen', onclick: () => { ton('klick'); B.missionenDialog(); } },
    el('div', { class: 'b-ikon', html: SYM.liste }), el('div', {}, el('div', { class: 'b-titel' }, 'Tagesmissionen'), el('div', { class: 'b-text' })), el('div', { class: 'countdown' }));
  const privatB = el('button', { class: 'banner privat', onclick: () => { ton('klick'); privatDialog(); } },
    el('div', { class: 'b-ikon', html: SYM.freunde }), el('div', {}, el('div', { class: 'b-titel' }, 'Freundestisch'), el('div', { class: 'b-text' }, 'Privat spielen – Tisch erstellen oder Code eingeben')));
  inhalt.append(el('div', { class: 'lobby-banner' }, turnierB, missB, privatB));
  const gross = el('div', { class: 'spiele-gross' });
  for (const s of SPIELE) {
    const on = el('div', { class: 'online' });
    const k = el('button', { class: 'kachel' + (s.hot ? ' neu-band' : ''), onclick: () => { ton('klick'); stufenWahl(s.id); } },
      el('div', { class: 'bild' }, el('img', { src: s.bild, alt: '', draggable: 'false' })), el('div', { class: 'nm titel' }, s.name), on);
    k._on = on; k._sp = s.id; gross.append(k);
  }
  const klein = el('div', { class: 'spiele-klein' });
  for (const n of BALD) klein.append(el('button', { class: 'kachel bald', onclick: () => toast(n + ' kommt bald!') },
    el('div', { class: 'bild', html: spielIcon(n) }), el('div', { class: 'nm titel' }, n), el('div', { class: 'bald-band' }, 'Bald')));
  inhalt.append(gross, klein, el('div', { style: 'text-align:center;color:var(--text3);font:500 12px B;margin-top:22px;display:flex;justify-content:center;align-items:center;gap:10px' }, el('span', { class: 'lgh-marke', html: '<img src="/bilder/lgh-weiss.svg" alt="LGH">' }), 'Nur Spielgeld – kein Echtgeld, nichts zu kaufen.'));
  lobby.append(leiste, inhalt);
  wurzel.append(lobby);
  const tick = () => {
    const ich = konto.ich; if (!ich) return;
    turnierB.querySelector('.countdown').textContent = dauer(ich.turnier.ende - serverJetzt() / 1000);
    const m = ich.missionen; const fertig = m.liste.filter((x) => x.stand >= x.ziel).length;
    missB.querySelector('.b-text').textContent = fertig + ' von 3 geschafft · ' + (m.liste.every((x) => x.ab) && !m.alle ? 'Truhe wartet!' : 'Belohnungen warten');
    const morgen = new Date(); morgen.setHours(24, 0, 0, 0);
    missB.querySelector('.countdown').textContent = dauer((morgen - Date.now()) / 1000);
    for (const k of gross.children) k._on.textContent = fmt(online(k._sp)) + ' online';
  };
  tick(); const iv = setInterval(tick, 1000);
  const weg = beiAenderung(tick);
  return () => { clearInterval(iv); weg(); leiste.aufraeumen(); };
}

export function stufenWahl(spiel, privat = false) {
  const ich = konto.ich;
  const stufen = window.STUFEN[spiel];
  const NAME = { bj: 'Blackjack', rl: 'Roulette', pk: 'Texas Hold\'em' }[spiel];
  const box = el('div', { class: 'stufen' });
  // Empfehlung: höchste Stufe, die zum Kontostand passt
  let empf = stufen[0];
  for (const s of stufen) {
    const passt = spiel === 'pk' ? ich.chips >= s.minBuy * 2 : ich.chips >= s.min * 40;
    if (passt) empf = s;
  }
  for (const s of stufen) {
    const noetig = spiel === 'pk' ? s.minBuy : s.min;
    const gesperrt = ich.chips < noetig;
    const text = spiel === 'pk' ? 'Blinds ' + kurz(s.sb) + ' / ' + kurz(s.bb) : 'Einsatz ' + kurz(s.min) + ' – ' + kurz(s.max);
    const sub = spiel === 'pk' ? 'Buy-in ' + kurz(s.minBuy) + ' – ' + kurz(s.maxBuy) : fmt(Math.round(online(spiel) / (2 + stufen.indexOf(s) * 1.6))) + ' Spieler';
    const k = el('button', { class: 'stufe' + (gesperrt ? ' gesperrt' : '') + (s === empf ? ' empfohlen' : ''), onclick: () => {
      ton('klick');
      if (gesperrt) return toast('Dafür brauchst du mindestens ' + fmt(noetig) + ' Chips');
      d.schliessen(); los(spiel, s.id, privat);
    } }, el('div', { class: 's1' }, s.name), el('div', { class: 's2', html: text }), el('div', { class: 's3' }, sub), gesperrt ? el('div', { class: 'schloss', html: SYM.schloss + 'Ab ' + kurz(noetig) + ' Chips' }) : null);
    box.append(k);
  }
  const jetzt = el('button', { class: 'knopf gruen gross glanz', onclick: () => { ton('klick'); d.schliessen(); los(spiel, empf.id, privat); } }, privat ? 'Privaten Tisch erstellen' : 'Jetzt spielen');
  const d = dialog({ titel: privat ? 'Freundestisch · ' + NAME : NAME, inhalt: box, fuss: [jetzt], breite: 620 });
}

async function los(spiel, stufe, privat = false) {
  try {
    const r = privat ? await api('POST', '/api/privat', { spiel, stufe }) : await api('GET', '/api/tisch?spiel=' + spiel + '&stufe=' + stufe);
    if (r.fehler) throw new Error(r.fehler);
    starteTisch(r.id);
  } catch (e) {
    toast(e.message === 'chips' ? 'Dafür hast du nicht genug Chips' : 'Tisch konnte nicht geöffnet werden');
  }
}

// Privater Freundestisch: neuen Tisch für ein Spiel erstellen oder per Code beitreten
export function privatDialog() {
  const feld = el('input', { class: 'feld code-feld', placeholder: 'CODE', maxlength: 5, autocapitalize: 'characters', autocomplete: 'off' });
  feld.oninput = () => { feld.value = feld.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  const beitreten = async (e) => {
    e && e.preventDefault();
    const code = feld.value.trim(); if (code.length !== 5) return toast('Der Code hat 5 Zeichen.');
    const r = await api('POST', '/api/privat/beitreten', { code });
    if (r.fehler) return toast(r.fehler === 'chips' ? 'Dafür brauchst du mindestens ' + fmt(r.noetig) + ' Chips' : 'Diesen Tisch gibt es nicht.');
    d.schliessen(); starteTisch(r.id);
  };
  const spielK = (sp, name, bild) => el('button', { class: 'privat-spiel', onclick: () => { ton('klick'); d.schliessen(); stufenWahl(sp, true); } },
    el('img', { src: bild, alt: '' }), el('span', { class: 'titel' }, name));
  const inhalt = el('div', { class: 'privat-dialog' },
    el('div', { class: 'privat-ueber' }, 'Mit Code beitreten'),
    el('form', { class: 'privat-code', onsubmit: beitreten }, feld, el('button', { class: 'knopf gruen', type: 'submit' }, 'Beitreten')),
    el('div', { class: 'privat-ueber' }, 'Neuen Tisch erstellen'),
    el('div', { class: 'privat-spiele' }, spielK('pk', 'Poker', '/bilder/poker.webp'), spielK('bj', 'Blackjack', '/bilder/blackjack.webp'), spielK('rl', 'Roulette', '/bilder/roulette.webp')),
    el('div', { class: 'klein-info' }, 'Am privaten Tisch sitzen nur du und deine Freunde. Teile den Code oder lass Freunde über die Freundesliste beitreten.'));
  const d = dialog({ titel: 'Freundestisch', inhalt, breite: 520 });
  setTimeout(() => feld.focus(), 50);
}
