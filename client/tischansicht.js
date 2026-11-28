// Gemeinsame Tisch-Ansicht: 3D-Bühne, Plätze mit Avataren, Chat, Emojis, Kopfbereich, Verbindung
import { SYM, REAKTIONEN } from './zeichen.js';
import { Buehne, THREE, modell } from './szene.js';
import { el, fmt, kurz, chips, toast, dialog, $ } from './ui.js';
import { avatarSvg } from './avatar.js';
import { tischVerbinden } from './api.js';
import { konto, chipsSetzen, zeitAbgleich } from './konto.js';
import { kontoNeuigkeit, chipsDialog } from './belohnungen.js';
import { kopfleiste } from './lobby.js';
import { ton, musikIstAn, musikSetzen } from './ton.js';
import { BlackjackSpiel } from './bj.js';
import { RouletteSpiel } from './rl.js';
import { PokerSpiel } from './pk.js';

const FLAGGEN = { de: ['#000', '#d00', '#ffce00'], at: ['#ed2939', '#fff', '#ed2939'], nl: ['#ae1c28', '#fff', '#21468b'], fr: ['#0055a4', '#fff', '#ef4135', 'v'], it: ['#009246', '#fff', '#ce2b37', 'v'], pl: ['#fff', '#dc143c'], es: ['#aa151b', '#f1bf00', '#aa151b'], tr: ['#e30a17'], ch: ['#d52b1e'] };
function flagge(l) {
  const f = FLAGGEN[l]; if (!f) return '';
  let inner;
  if (f[3] === 'v') inner = `<rect width="10" height="20" fill="${f[0]}"/><rect x="10" width="10" height="20" fill="${f[1]}"/><rect x="20" width="10" height="20" fill="${f[2]}"/>`;
  else if (f.length === 3) inner = `<rect width="30" height="7" fill="${f[0]}"/><rect y="6.6" width="30" height="7" fill="${f[1]}"/><rect y="13.3" width="30" height="7" fill="${f[2]}"/>`;
  else if (f.length === 2) inner = `<rect width="30" height="10" fill="${f[0]}"/><rect y="10" width="30" height="10" fill="${f[1]}"/>`;
  else if (l === 'tr') inner = `<rect width="30" height="20" fill="#e30a17"/><circle cx="12" cy="10" r="5" fill="#fff"/><circle cx="13.4" cy="10" r="4" fill="#e30a17"/><path d="M18 10l4-1.3-2.5 3.4V7.9l2.5 3.4z" fill="#fff"/>`;
  else inner = `<rect width="30" height="20" fill="#d52b1e"/><path d="M13 5h4v4h4v3h-4v4h-4v-4H9V9h4z" fill="#fff"/>`;
  return `<svg class="land" viewBox="0 0 30 20">${inner}</svg>`;
}

const musikText = () => (musikIstAn() ? SYM.note + 'Musik an' : SYM.noteAus + 'Musik aus');

export class TischAnsicht {
  constructor(wurzel, tischId, zurLobby) {
    this.wurzel = wurzel; this.id = tischId; this.zurLobby = zurLobby;
    this.spielArt = tischId.slice(0, 2);
    wurzel.innerHTML = '';
    this.huelle = el('div', { id: 'tisch' }, el('div', { class: 'ebene' }));
    wurzel.append(this.huelle);
    this.ebene = $('.ebene', this.huelle);
    this.buehne = new Buehne(this.huelle);
    this.z = null; this.sitze = []; this.blasen = {};
    // Kopf
    this.titel = el('div', { class: 'tisch-titel' }, el('div', { class: 't1 titel' }), el('div', { class: 't2' }));
    this.kontoChipsEl = el('span', { class: 'zahl' });
    const kc = el('div', { class: 'konto-chips' }, this.kontoChipsEl, el('button', { class: 'plus', onclick: () => { ton('klick'); chipsDialog(); } }, '+'));
    this.oben = el('div', { class: 'tisch-oben-rechts' }, kc,
      el('button', { class: 'knopf dunkel', onclick: () => this.verlassen() }, 'Tisch verlassen'),
      this.musikK = el('button', { class: 'knopf dunkel', title: 'Musik an/aus', html: musikText(), onclick: () => { musikSetzen(!musikIstAn()); this.musikK.innerHTML = musikText(); ton('klick'); } }));
    this.ebene.append(this.titel, this.oben);
    // Unten: Chat + Aktionen
    this.chatZeilen = el('div', { class: 'zeilen' });
    const eingabe = el('input', { placeholder: 'Nachricht …', maxlength: 120, enterkeyhint: 'send' });
    const emoWahl = el('div', { class: 'emo-wahl versteckt' }, REAKTIONEN.map((e, i) => el('button', { html: e, onclick: () => { this.senden({ t: 'emoji', e: i }); emoWahl.classList.add('versteckt'); } })));
    const form = el('form', { onsubmit: (e) => { e.preventDefault(); const t = eingabe.value.trim(); if (t) this.senden({ t: 'chat', text: t }); eingabe.value = ''; eingabe.blur(); } },
      el('button', { type: 'button', class: 'emo-k', html: SYM.smiley, 'aria-label': 'Reaktion', onclick: () => emoWahl.classList.toggle('versteckt') }), eingabe, el('button', { class: 'senden' }, 'Senden'));
    this.chat = el('div', { class: 'chat', style: 'position:relative' }, emoWahl, this.chatZeilen, form);
    if (innerWidth < 760) this.chat.classList.add('zu');
    this.chatZeilen.addEventListener('click', () => { });
    this.aktionen = el('div', { class: 'aktionen' });
    this.unten = el('div', { class: 'tisch-unten' }, this.chat, this.aktionen);
    this.ebene.append(this.unten);
    this.countdown = el('div', { class: 'countdown-ring versteckt' }, el('div', { class: 'txt titel' }), el('div', { class: 'bar' }, el('i')));
    this.oben.append(this.countdown);
    // Spiel
    const S = this.spielArt === 'bj' ? BlackjackSpiel : this.spielArt === 'rl' ? RouletteSpiel : PokerSpiel;
    this.spiel = new S(this);
    this.buehne.fit = { ...this.buehne.fit, ...this.spiel.kamera() };
    this.buehne.kameraAnpassen();
    this.kontoAnzeigen();
    this.kontoHoerer = () => this.kontoAnzeigen();
    konto.hoerer.add(this.kontoHoerer);
    this.verbindung = tischVerbinden(tischId, (m) => this.nachricht(m), (s) => this.status(s));
    this.uhr = setInterval(() => this.ticken(), 100);
  }
  kontoAnzeigen() { if (konto.ich) this.kontoChipsEl.innerHTML = chips(konto.ich.chips); }
  senden(m) { this.verbindung.senden(m); }

  status(s) {
    if (s === 'getrennt') toast('Verbindung unterbrochen – verbinde neu …');
    if (typeof s === 'string' && s.startsWith('chips:')) { toast('Für diesen Tisch brauchst du mindestens ' + fmt(+s.slice(6)) + ' Chips.'); this.verlassen(true); return; }
    if (s === 'woanders') { toast('Du spielst an diesem Tisch in einem anderen Fenster.'); this.verlassen(true); }
  }

  nachricht(m) {
    if (m.t === 'z') {
      const erst = !this.z;
      zeitAbgleich(m.z.jetzt);
      this.z = m.z;
      if (erst) {
        const NAME = { bj: 'Blackjack', rl: 'Roulette', pk: 'Texas Hold\'em' }[this.spielArt];
        this.titel.firstChild.textContent = NAME;
        this.titel.lastChild.textContent = m.z.tisch.privat ? 'Freundestisch · ' + m.z.tisch.stufe.name + ' · Code ' + m.z.tisch.code : m.z.tisch.stufe.name + ' · Tisch ' + m.z.tisch.nr;
        if (m.z.tisch.privat && !this.codeK) {
          const code = m.z.tisch.code;
          this.codeK = el('button', { class: 'knopf gold code-knopf', onclick: async () => {
            ton('klick');
            const text = 'Komm an meinen Casino-Tisch! Code: ' + code;
            try { await navigator.clipboard.writeText(text); toast('Code ' + code + ' kopiert – schick ihn deinen Freunden', 'gruen'); }
            catch (e) { toast('Code: ' + code); }
          } }, 'Code ' + code);
          this.oben.append(this.codeK);
          // im Hub erscheint der Code bei den Freunden neben "Spielt Casino"
          try { if (window.parent !== window) window.parent.postMessage({ lgh: 'status', spiel: 'casino', raum: code }, '*'); } catch (e) { }
        }
        this.spiel.aufbauen(m.z);
      }
      this.sitzeZeichnen();
      this.spiel.zustand(m.z, m.ev || [], erst);
      // eigener Stand an der Kopfleiste (BJ/Roulette: Konto = Platz-Chips)
      if (this.spielArt !== 'pk' && m.z.ich >= 0 && m.z.plaetze[m.z.ich]) chipsSetzen(m.z.plaetze[m.z.ich].chips);
      for (const e of m.ev || []) if (e.t === 'kommt' && m.z.plaetze[e.platz] && !m.z.plaetze[e.platz].ich) this.chatSystem(m.z.plaetze[e.platz].name + ' setzt sich an den Tisch');
      return;
    }
    if (m.t === 'chat') return this.chatNachricht(m);
    if (m.t === 'emoji') return this.emoji(m.platz, m.e);
    if (m.t === 'konto') return kontoNeuigkeit(m);
    if (m.t === 'hinweis') { toast(m.text); if (m.pleite) setTimeout(() => chipsDialog(), 600); return; }
    if (m.t === 'pleite_tisch') { toast('Deine Chips am Tisch sind aufgebraucht.'); return; }
    if (m.t === 'ausgezahlt') { if (m.betrag) toast(fmt(m.betrag) + ' Chips zurück auf dein Konto', 'gruen'); if (this.beimGehen) this.beimGehen(); return; }
  }

  /* ---------- Plätze ---------- */
  // Platz auf dem Bildschirm: Poker und Roulette drehen die Plätze so, dass man selbst unten sitzt
  anzeigePlatz(p) {
    if (!this.spiel.drehen || !this.z || this.z.ich < 0) return p;
    const n = this.z.plaetze.length; return (p - this.z.ich + n) % n;
  }
  sitzeZeichnen() {
    const z = this.z;
    z.plaetze.forEach((s, p) => {
      let st = this.sitze[p];
      if (!st) {
        const k = el('div', { class: 'karte-sitz' });
        const box = el('div', { class: 'sitz' }, k);
        st = this.sitze[p] = { box, k, anker: null, sig: '' };
        st.anker = this.buehne.anheften(box, () => this.spiel.sitzAnker(this.anzeigePlatz(p)));
      }
      const sig = s ? [s.name, JSON.stringify(s.av), s.ich, s.land].join('|') : 'leer' + (z.ich >= 0);
      if (st.sig !== sig) {
        st.sig = sig; st.k.innerHTML = '';
        if (s) {
          st.av = el('div', { class: 'av', html: avatarSvg(s.av) + (s.land ? flagge(s.land) : '') });
          st.timerSvg = el('div', { html: '<svg class="timer" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="6"/><circle class="tr" cx="50" cy="50" r="47" fill="none" stroke="#ffd34d" stroke-width="6" stroke-linecap="round" stroke-dasharray="295.3 295.3" stroke-dashoffset="0"/></svg>' }).firstChild;
          st.timerSvg.style.display = 'none';
          st.av.append(st.timerSvg);
          st.statusEl = el('div', { class: 'status versteckt' });
          st.nameEl = el('div', { class: 'n' }, s.name);
          st.chipsEl = el('div', { class: 'c' });
          st.schild = el('div', { class: 'schild' }, st.statusEl, st.nameEl, st.chipsEl);
          st.k.append(st.av, st.schild);
          st.av.addEventListener('click', () => this.profilKarte(p));
        } else if (z.ich < 0) {
          st.k.append(el('button', { class: 'leer', onclick: () => { ton('klick'); this.senden({ t: 'hinsetzen', platz: p }); } }, '+'));
        }
      }
      st.box.classList.toggle('ich', !!(s && s.ich));
      st.box.classList.toggle('weg', !!(s && s.weg));
      if (s && st.chipsEl) st.chipsEl.innerHTML = chips(this.spiel.sitzChips ? this.spiel.sitzChips(p, s) : s.chips, true);
    });
  }
  sitzStatus(p, text, klasse = '') {
    const st = this.sitze[p]; if (!st || !st.statusEl) return;
    st.statusEl.className = 'status ' + klasse + (text ? '' : ' versteckt'); st.statusEl.textContent = text || '';
  }
  sitzKlasse(p, k, an) { const st = this.sitze[p]; if (st) st.box.classList.toggle(k, !!an); }
  sitzGewinner(p, an) { const st = this.sitze[p]; if (st) st.k.classList.toggle('gewinner', !!an); }
  timer(p, ende, gesamt) {
    this.sitze.forEach((st, i) => { if (st && st.timerSvg) st.timerSvg.style.display = i === p && ende ? 'block' : 'none'; });
    this._timer = p >= 0 && ende ? { p, ende, gesamt } : null;
  }
  ticken() {
    const t = this._timer;
    if (t) {
      const st = this.sitze[t.p];
      if (st && st.timerSvg) {
        const rest = Math.max(0, t.ende - (Date.now() + (this.z ? this.z.jetzt - this.z.jetzt : 0)));
        const p = Math.max(0, Math.min(1, rest / t.gesamt));
        const c = st.timerSvg.querySelector('.tr');
        c.setAttribute('stroke-dashoffset', String(295.3 * (1 - p)));
        c.setAttribute('stroke', p < 0.25 ? '#ff5a4f' : p < 0.5 ? '#ffb13d' : '#7cf05a');
        if (this.z && this.z.plaetze[t.p]?.ich && rest < 5000 && rest > 0 && Math.floor(rest / 1000) !== this._tick) { this._tick = Math.floor(rest / 1000); ton('klick'); }
      }
    }
    this.spiel.ticken && this.spiel.ticken();
  }
  countdownZeigen(text, ende, gesamt) {
    if (!ende || ende < Date.now()) { this.countdown.classList.add('versteckt'); return; }
    this.countdown.classList.remove('versteckt');
    const rest = ende - Date.now();
    this.countdown.firstChild.textContent = text + ' ' + Math.ceil(rest / 1000);
    this.countdown.lastChild.firstChild.style.width = Math.max(0, Math.min(100, rest / gesamt * 100)) + '%';
  }
  mitteilung(t1, t2 = '', klasse = '', ms = 1800) {
    const m = el('div', { class: 'mitteilung ' + klasse }, el('div', { class: 'm1 titel' }, t1), t2 ? el('div', { class: 'm2', html: t2 }) : null);
    this.ebene.append(m);
    setTimeout(() => { m.style.transition = 'opacity .4s'; m.style.opacity = '0'; setTimeout(() => m.remove(), 400); }, ms);
  }

  /* ---------- Chat & Emojis ---------- */
  chatNachricht(m) {
    const z = el('div', {}, el('b', {}, m.von + ': '), m.text);
    this.chatZeilen.append(z); this.chatZeilen.scrollTop = 1e6;
    while (this.chatZeilen.children.length > 80) this.chatZeilen.firstChild.remove();
    if (m.alt || m.platz < 0) return;
    const st = this.sitze[m.platz]; if (!st) return;
    if (this.blasen[m.platz]) this.blasen[m.platz].remove();
    const b = el('div', { class: 'blase' }, m.text); st.k.append(b); this.blasen[m.platz] = b;
    ton('nachricht');
    setTimeout(() => { if (this.blasen[m.platz] === b) { b.remove(); delete this.blasen[m.platz]; } }, 4200);
  }
  chatSystem(t) { this.chatZeilen.append(el('div', { class: 'sys' }, t)); this.chatZeilen.scrollTop = 1e6; }
  emoji(p, e) {
    const st = this.sitze[p]; if (!st) return;
    const x = el('div', { class: 'emo', html: REAKTIONEN[e] || REAKTIONEN[0] }); st.k.append(x); setTimeout(() => x.remove(), 2500);
    ton('nachricht');
  }
  profilKarte(p) {
    const s = this.z.plaetze[p]; if (!s) return;
    const inhalt = el('div', { style: 'text-align:center' }, el('div', { style: 'width:120px;height:120px;margin:0 auto 8px', html: avatarSvg(s.av) }),
      el('div', { class: 'titel', style: 'font-size:28px' }, s.name), el('div', { style: 'color:var(--text2);font:600 15px B' }, 'Level ' + s.level),
      el('div', { class: 'titel', style: 'font-size:24px;color:#ffd34d;margin-top:6px', html: chips(s.chips) }));
    if (!s.ich) inhalt.append(el('button', { class: 'knopf gruen', style: 'margin-top:12px', html: SYM.plus + 'Als Freund hinzufügen', onclick: () => { ton('klick'); this.senden({ t: 'freund', platz: p }); d.schliessen(); } }));
    if (!s.ich) inhalt.append(el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:12px' },
      REAKTIONEN.slice(0, 6).map((e, i) => el('button', { class: 'knopf dunkel reakt-k', html: e, onclick: () => { this.senden({ t: 'emoji', e: i }); d.schliessen(); } }))));
    const d = dialog({ titel: 'Spieler', inhalt, breite: 360 });
  }

  verlassen(sofort = false) {
    ton('klick');
    this.senden({ t: 'aufstehen' });
    if (this.codeK) { try { window.parent !== window && window.parent.postMessage({ lgh: 'status', spiel: 'casino', raum: null }, '*'); } catch (e) { } }
    // auf die Auszahlung warten, damit der Kontostand in der Lobby gleich stimmt
    let fertig = false;
    const weiter = () => { if (fertig) return; fertig = true; this.aufraeumen(); this.zurLobby(); };
    this.beimGehen = () => setTimeout(weiter, 120);
    setTimeout(weiter, sofort ? 0 : 900);
  }
  aufraeumen() {
    clearInterval(this.uhr);
    konto.hoerer.delete(this.kontoHoerer);
    this.verbindung.schliessen();
    this.spiel.aufraeumen && this.spiel.aufraeumen();
    this.buehne.entsorgen();
  }
}

// Sessel an eine Position stellen, Blick zur Tischmitte
export function sessel(parent, x, z, zielX = 0, zielZ = 0) {
  const s = modell('sessel');
  s.position.set(x, 0, z);
  s.rotation.y = Math.atan2(zielX - x, zielZ - z);
  s.scale.setScalar(0.95);
  parent.add(s);
  return s;
}
