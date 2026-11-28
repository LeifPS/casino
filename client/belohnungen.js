// Dialoge: Tagesbonus (Glücksrad), Gratis-Chips, Missionen, Erfolge, Ranglisten, Profil, Einstellungen, Level-Aufstieg
import { SYM, medaille } from './zeichen.js';
import { el, fmt, kurz, chips, dialog, toast, belohnung, dauer, IKON } from './ui.js';
import { api, sitzungSetzen } from './api.js';
import { konto, laden, setzen, chipsSetzen, serverJetzt } from './konto.js';
import { avatarSvg, AVATAR_OPTIONEN, zufallsAvatar } from './avatar.js';
import { ton, tonAn, tonSetzen, musikIstAn, musikSetzen, musikLautstaerke, musikLautSetzen, musikDucken } from './ton.js';

/* ---------- Glücksrad ---------- */
const RAD_FARBEN = ['#e5383b', '#1d6cc0', '#2fa52f', '#7a3fb5', '#e9a420', '#1aa3b8'];
function radZeichnen(cv, werte, winkel) {
  const g = cv.getContext('2d'), w = cv.width, r = w / 2, n = werte.length;
  g.clearRect(0, 0, w, w);
  g.save(); g.translate(r, r);
  // Außenring mit Lichtern
  const ring = g.createRadialGradient(0, 0, r * .8, 0, 0, r);
  ring.addColorStop(0, '#b5741a'); ring.addColorStop(.5, '#ffd34d'); ring.addColorStop(1, '#8a520c');
  g.fillStyle = ring; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2; const an = (Math.floor(performance.now() / 180) + i) % 2;
    g.fillStyle = an ? '#fffbe0' : '#a86b10'; g.shadowColor = an ? '#fff6a8' : 'transparent'; g.shadowBlur = an ? 10 : 0;
    g.beginPath(); g.arc(Math.cos(a) * r * .9, Math.sin(a) * r * .9, r * .028, 0, Math.PI * 2); g.fill();
  }
  g.shadowBlur = 0;
  g.rotate(winkel);
  const ri = r * .82;
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + (i - .5) / n * Math.PI * 2, a1 = a0 + Math.PI * 2 / n;
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, ri);
    const f = werte[i] >= 25000 ? '#ffcf3a' : RAD_FARBEN[i % RAD_FARBEN.length];
    gr.addColorStop(0, shade(f, .3)); gr.addColorStop(1, f);
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, ri, a0, a1); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.stroke();
    g.save(); g.rotate((a0 + a1) / 2); g.translate(ri * .62, 0); g.rotate(Math.PI / 2);
    g.fillStyle = werte[i] >= 25000 ? '#4a2a00' : '#fff'; g.font = `800 italic ${r * .13}px BC`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = werte[i] >= 25000 ? 0 : 4;
    g.fillText(kurz(werte[i]), 0, 0); g.restore();
  }
  g.rotate(-winkel);
  const mitte = g.createRadialGradient(-r * .03, -r * .03, 0, 0, 0, r * .16);
  mitte.addColorStop(0, '#fff7c2'); mitte.addColorStop(1, '#c4800f');
  g.fillStyle = mitte; g.beginPath(); g.arc(0, 0, r * .14, 0, Math.PI * 2); g.fill();
  g.restore();
}
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255; r = Math.round((255 - r) * f + r); gg = Math.round((255 - gg) * f + gg); b = Math.round((255 - b) * f + b); return `rgb(${r},${gg},${b})`; }

export function tagesbonusDialog() {
  const ich = konto.ich; const b = ich.bonus;
  const cv = el('canvas', { width: 660, height: 660 });
  const zeiger = el('div', { class: 'rad-zeiger', html: '<svg viewBox="0 0 34 44"><path d="M17 44 2 10a15 15 0 1 1 30 0z" fill="#e5383b" stroke="#fff" stroke-width="3"/><circle cx="17" cy="15" r="5" fill="#fff"/></svg>' });
  const streak = el('div', { class: 'streak' });
  const heute = b.verfuegbar ? b.naechsterTag : b.streak;
  for (let t = 1; t <= 7; t++) {
    const f = [1, 1, 1.5, 2, 2.5, 3, 4, 5][t];
    streak.append(el('div', { class: 'tag' + (t < heute || (!b.verfuegbar && t <= heute) ? ' erledigt' : '') + (t === heute && b.verfuegbar ? ' heute' : '') }, 'Tag ' + t, el('b', {}, '×' + f)));
  }
  const info = el('div', { style: 'text-align:center;font:600 15px B;color:#cfe6ff;min-height:40px' },
    b.verloren ? el('div', { style: 'color:#ff8a80' }, 'Deine Serie von ' + b.verloren + ' Tagen ist gerissen! Komm jeden Tag wieder, damit der Bonus wächst.') :
      b.verfuegbar ? 'Dreh am Rad! Tag ' + heute + ' deiner Serie: Gewinn ×' + b.faktor : 'Morgen gibt es wieder einen Dreh – mit noch größerem Multiplikator!');
  let winkel = 0, laeuft = true;
  const zeichne = () => { radZeichnen(cv, b.rad, winkel); if (laeuft) requestAnimationFrame(zeichne); };
  const knopf = el('button', { class: 'knopf gruen gross glanz' + (b.verfuegbar ? ' puls' : ''), disabled: !b.verfuegbar }, b.verfuegbar ? 'DREHEN' : 'Morgen wieder');
  const d = dialog({ titel: 'Tagesbonus', inhalt: el('div', {}, streak, el('div', { class: 'rad-wrap' }, zeiger, cv), info), fuss: [knopf], beimSchliessen: () => { laeuft = false; } });
  requestAnimationFrame(zeichne);
  knopf.onclick = async () => {
    knopf.disabled = true; knopf.classList.remove('puls'); ton('klick');
    let r; try { r = await api('POST', '/api/bonus'); } catch (e) { toast('Verbindung fehlgeschlagen'); knopf.disabled = false; return; }
    if (r.fehler) { toast('Heute schon abgeholt'); return; }
    const n = b.rad.length, ziel = -r.feld / n * Math.PI * 2 - Math.PI * 2 * 6 - (Math.random() - .5) * (Math.PI * 2 / n) * .6;
    const start = winkel, t0 = performance.now(), T = 4800; let letztesFeld = -1;
    await new Promise((res) => {
      const s = (t) => {
        const p = Math.min(1, (t - t0) / T), e = 1 - Math.pow(1 - p, 4);
        winkel = start + (ziel - start) * e;
        const feld = Math.floor(((-winkel / (Math.PI * 2)) * n + .5) % n + n) % n;
        if (feld !== letztesFeld) { letztesFeld = feld; ton('rad'); }
        if (p < 1) requestAnimationFrame(s); else res();
      };
      requestAnimationFrame(s);
    });
    info.innerHTML = `${fmt(r.basis)} × ${r.faktor} (Serie)${r.levelFaktor > 1 ? ' × ' + r.levelFaktor.toFixed(2) + ' (Level)' : ''} = <b style="color:#ffd34d">${fmt(r.betrag)}</b>`;
    setTimeout(() => { d.schliessen(); belohnung(r.betrag, 'Tagesbonus · Tag ' + r.streak); chipsSetzen(r.chips); laden(); }, 1100);
  };
}

/* ---------- Gratis-Chips ---------- */
export async function gratisAbholen() {
  const ich = konto.ich;
  if (ich.gratis.ab * 1000 > serverJetzt()) {
    toast('Nächste Gratis-Chips in ' + dauer(ich.gratis.ab - serverJetzt() / 1000));
    return;
  }
  try {
    const r = await api('POST', '/api/gratis');
    if (r.fehler) { toast('Noch nicht bereit'); return laden(); }
    belohnung(r.betrag, 'Gratis-Chips');
    chipsSetzen(r.chips); setzen({ gratis: { ...ich.gratis, ab: r.ab } });
  } catch (e) { toast('Verbindung fehlgeschlagen'); }
}
export function chipsDialog() {
  const ich = konto.ich;
  const bereit = ich.gratis.ab * 1000 <= serverJetzt();
  const zeilen = el('div', {});
  const zeile = (ikon, titel, text, knopf) => el('div', { class: 'liste-zeile', style: 'padding:12px' }, el('div', { style: 'width:44px;height:44px', html: ikon }), el('div', { class: 'nm' }, titel, el('small', {}, text)), knopf);
  const g = el('button', { class: 'knopf ' + (bereit ? 'gruen puls' : 'dunkel'), onclick: () => { d.schliessen(); gratisAbholen(); } }, bereit ? 'Abholen' : dauer(ich.gratis.ab - serverJetzt() / 1000));
  zeilen.append(zeile(IKON.gratis, 'Gratis-Chips', fmt(ich.gratis.betrag) + ' Chips alle 3 Stunden', g));
  zeilen.append(zeile(IKON.turnier, 'Tagesbonus', ich.bonus.verfuegbar ? 'Dein Dreh wartet!' : 'Morgen wieder – Serie: ' + ich.bonus.streak + ' Tage', el('button', { class: 'knopf ' + (ich.bonus.verfuegbar ? 'gruen puls' : 'dunkel'), onclick: () => { d.schliessen(); tagesbonusDialog(); } }, ich.bonus.verfuegbar ? 'Drehen' : 'Ansehen')));
  zeilen.append(zeile(IKON.mission, 'Tagesmissionen', 'Bis zu ' + fmt(ich.missionen.liste.reduce((a, m) => a + m.chips, 0) + ich.missionen.alleChips) + ' Chips heute', el('button', { class: 'knopf dunkel', onclick: () => { d.schliessen(); missionenDialog(); } }, 'Ansehen')));
  if (ich.chips < 500) zeilen.append(zeile(IKON.gratis, 'Pleite-Hilfe', 'Ein kleines Startpaket, wenn nichts mehr da ist', el('button', { class: 'knopf gold', onclick: async () => { const r = await api('POST', '/api/rettung'); if (r.fehler) toast(r.fehler === 'warten' ? 'Erst in ' + dauer(r.ab - serverJetzt() / 1000) + ' wieder' : 'Nicht verfügbar'); else { d.schliessen(); belohnung(r.betrag, 'Pleite-Hilfe'); chipsSetzen(r.chips); } } }, 'Holen')));
  const d = dialog({ titel: 'Chips holen', inhalt: zeilen });
}

/* ---------- Missionen ---------- */
export function missionenDialog() {
  const zeichnen = () => {
    const m = konto.ich.missionen;
    const box = el('div', {});
    const morgen = new Date(); morgen.setHours(24, 0, 0, 0);
    box.append(el('div', { style: 'text-align:center;color:var(--text2);font:600 13px B;margin-bottom:10px' }, 'Neue Missionen in ' + dauer((morgen - Date.now()) / 1000)));
    m.liste.forEach((x, i) => {
      const fertig = x.stand >= x.ziel;
      const k = x.ab ? el('div', { class: 'haken-ok', html: SYM.haken }) :
        el('button', { class: 'knopf ' + (fertig ? 'gruen puls' : 'dunkel'), disabled: !fertig, onclick: () => abholen(i) }, fertig ? 'Abholen' : el('span', { html: chips(x.chips, true) }));
      box.append(el('div', { class: 'liste-zeile', style: 'padding:12px' },
        el('div', { class: 'nm', style: 'white-space:normal' }, x.text, el('div', { class: 'fortschritt' }, el('i', { style: 'width:' + Math.min(100, x.stand / x.ziel * 100) + '%' })),
          el('small', {}, fmt(Math.min(x.stand, x.ziel)) + ' / ' + fmt(x.ziel) + ' · +' + x.xp + ' XP')), k));
    });
    const alleFertig = m.liste.every((x) => x.ab);
    box.append(el('div', { class: 'liste-zeile', style: 'padding:14px;background:linear-gradient(90deg,rgba(255,211,77,.25),rgba(0,0,0,.2))' },
      el('div', { class: 'gross-sym', html: SYM.geschenk }),
      el('div', { class: 'nm' }, 'Alle 3 Missionen geschafft', el('small', {}, 'Extra-Truhe mit ' + fmt(m.alleChips) + ' Chips')),
      m.alle ? el('div', { class: 'haken-ok', html: SYM.haken }) : el('button', { class: 'knopf ' + (alleFertig ? 'gold puls' : 'dunkel'), disabled: !alleFertig, onclick: () => abholen('alle') }, 'Öffnen')));
    return box;
  };
  const d = dialog({ titel: 'Tagesmissionen', inhalt: zeichnen() });
  async function abholen(i) {
    const r = await api('POST', '/api/mission', { idx: i });
    if (r.fehler) return toast('Noch nicht geschafft');
    belohnung(r.betrag, i === 'alle' ? 'Missions-Truhe' : 'Mission geschafft · +' + r.xp + ' XP');
    konto.ich.missionen = r.missionen; chipsSetzen(r.chips);
    d.koerper.innerHTML = ''; d.koerper.append(zeichnen());
    laden();
  }
}

/* ---------- Erfolge ---------- */
export function erfolgeDialog() {
  const zeichnen = () => {
    const box = el('div', {});
    const l = konto.ich.erfolge.slice().sort((a, b) => (b.erreicht && !b.abgeholt) - (a.erreicht && !a.abgeholt) || a.abgeholt - b.abgeholt);
    const n = konto.ich.erfolge.filter((e) => e.abgeholt).length;
    box.append(el('div', { style: 'text-align:center;color:var(--text2);font:600 14px B;margin-bottom:8px' }, n + ' von ' + konto.ich.erfolge.length + ' Erfolgen'));
    for (const e of l) {
      box.append(el('div', { class: 'liste-zeile', style: e.abgeholt ? 'opacity:.7' : '' },
        el('div', { style: 'width:40px;height:40px;filter:' + (e.erreicht ? 'none' : 'grayscale(1) brightness(.6)'), html: IKON.erfolg }),
        el('div', { class: 'nm', style: 'white-space:normal' }, e.name, el('small', {}, e.text)),
        e.abgeholt ? el('div', { class: 'haken-ok', html: SYM.haken }) : el('button', { class: 'knopf ' + (e.erreicht ? 'gold puls' : 'dunkel'), disabled: !e.erreicht, onclick: () => abholen(e.id) }, el('span', { html: chips(e.chips, true) }))));
    }
    return box;
  };
  const d = dialog({ titel: 'Erfolge', inhalt: zeichnen() });
  async function abholen(id) {
    const r = await api('POST', '/api/erfolg', { id });
    if (r.fehler) return toast('Noch nicht erreicht');
    const e = konto.ich.erfolge.find((x) => x.id === id); e.abgeholt = true;
    belohnung(r.betrag, 'Erfolg: ' + e.name); chipsSetzen(r.chips);
    d.koerper.innerHTML = ''; d.koerper.append(zeichnen());
  }
}

/* ---------- Ranglisten ---------- */
export async function ranglistenDialog(start = 'turnier') {
  const box = el('div', {}, el('div', { style: 'text-align:center;padding:30px;color:var(--text2)' }, 'Lade …'));
  const d = dialog({ titel: 'Ranglisten', inhalt: box, breite: 600 });
  let r; try { r = await api('GET', '/api/ranglisten'); } catch (e) { box.textContent = 'Konnte nicht geladen werden.'; return; }
  let art = start;
  const zeigen = () => {
    box.innerHTML = '';
    const reiter = el('div', { class: 'reiter' });
    for (const [k, n] of [['turnier', 'Wochenturnier'], ['chips', 'Reichste'], ['level', 'Level']]) reiter.append(el('button', { class: art === k ? 'an' : '', onclick: () => { art = k; ton('klick'); zeigen(); } }, n));
    box.append(reiter);
    if (art === 'turnier') {
      box.append(el('div', { style: 'text-align:center;margin:-2px 0 10px;font:600 13px B;color:#cfe6ff' },
        'Gewinne zählen als Punkte. Endet in ', el('b', { style: 'color:#ffd34d' }, dauer(r.turnierEnde - serverJetzt() / 1000)),
        el('div', { style: 'margin-top:4px' }, 'Preise: 1. ' + kurz(r.preise[0].betrag) + ' · 2. ' + kurz(r.preise[1].betrag) + ' · 3. ' + kurz(r.preise[2].betrag) + ' · Top 10: ' + kurz(r.preise[3].betrag) + ' · Top 50: ' + kurz(r.preise[5].betrag))));
    }
    const l = r[art];
    let ichDrin = false;
    l.forEach((x, i) => {
      if (x.ich) ichDrin = true;
      box.append(el('div', { class: 'liste-zeile' + (x.ich ? ' ich' : '') },
        el('div', { class: 'platz p' + (i + 1) }, i + 1),
        el('div', { class: 'av', html: avatarSvg(x.av) }),
        el('div', { class: 'nm' }, x.name, el('small', {}, 'Level ' + x.level)),
        el('div', { class: 'wert', html: art === 'level' ? 'Lv. ' + x.wert : chips(x.wert, true) })));
    });
    if (!ichDrin) box.append(el('div', { style: 'text-align:center;color:var(--text2);font:600 13px B;margin-top:6px' }, art === 'turnier' ? 'Gewinne Runden, um in die Rangliste zu kommen!' : 'Du bist noch nicht in den Top 50.'));
  };
  zeigen();
}

/* ---------- Profil & Avatar ---------- */
export function avatarEditor(start, beiAenderung) {
  const av = { ...start };
  const vorschau = el('div', { class: 'vorschau', html: avatarSvg(av) });
  const opt = el('div', { class: 'optionen' });
  const NAMEN = { g: 'Typ', h: 'Haut', f: 'Frisur', hf: 'Haarfarbe', a: 'Augen', b: 'Bart', br: 'Brille', k: 'Kleidung', kf: 'Farbe', hg: 'Hintergrund' };
  const neu = () => { vorschau.innerHTML = avatarSvg(av); beiAenderung && beiAenderung(av); };
  for (const k of ['g', 'h', 'f', 'hf', 'a', 'b', 'br', 'k', 'kf', 'hg']) {
    if (k === 'b' && av.g === 'w') { /* trotzdem anzeigen, wirkt bei Frauen nicht */ }
    const n = k === 'g' ? 2 : AVATAR_OPTIONEN[k];
    const span = el('span', {});
    const anzeigen = () => { span.textContent = k === 'g' ? (av.g === 'w' ? 'Frau' : 'Mann') : (av[k] | 0) + 1 + ' / ' + n; };
    const step = (d) => { ton('klick'); if (k === 'g') av.g = av.g === 'w' ? 'm' : 'w'; else av[k] = ((av[k] | 0) + d + n) % n; anzeigen(); neu(); };
    anzeigen();
    opt.append(el('div', {}, NAMEN[k]), el('div', { class: 'pfeile' }, el('button', { html: SYM.links, onclick: () => step(-1) }), span, el('button', { html: SYM.rechts, onclick: () => step(1) })));
  }
  const wuerfel = el('button', { class: 'knopf dunkel', style: 'font-size:14px;padding:6px 12px;margin-top:8px', onclick: () => { Object.assign(av, zufallsAvatar()); ton('klick'); neu(); } , html: SYM.wuerfel + 'Zufall' });
  return { knoten: el('div', { class: 'av-editor' }, el('div', {}, vorschau, wuerfel), opt), av };
}

export function profilDialog() {
  const ich = konto.ich;
  const name = el('input', { class: 'feld', value: ich.name, maxlength: 16, placeholder: 'Dein Name' });
  const ed = avatarEditor(ich.av || {});
  const s = ich.stats || {};
  const stat = (t, v) => el('div', { class: 'liste-zeile' }, el('div', { class: 'nm' }, t), el('div', { class: 'wert' }, v));
  const statBox = el('div', { style: 'margin-top:12px' },
    stat('Level', ich.level + ' (' + fmt(ich.xp) + ' XP)'),
    stat('Hände Blackjack', fmt(s.bj_h || 0)), stat('Runden Roulette', fmt(s.rl_r || 0)), stat('Hände Poker', fmt(s.pk_h || 0)),
    stat('Größter Gewinn', el('span', { html: chips(s.groesster || 0) })), stat('Insgesamt gesetzt', el('span', { html: chips(s.einsatz || 0) })));
  const speichern = el('button', { class: 'knopf gruen', onclick: async () => {
    try {
      await api('POST', '/api/profil', { name: name.value, av: ed.av });
      setzen({ name: name.value.trim(), av: { ...ed.av } }); toast('Gespeichert', 'gruen'); d.schliessen();
    } catch (e) { toast(e.message === 'name' ? 'Name: 3–16 Zeichen, nur Buchstaben, Zahlen, Leerzeichen, _ . -' : 'Fehler beim Speichern'); }
  } }, 'Speichern');
  const d = dialog({ titel: 'Profil', inhalt: el('div', {}, el('div', { style: 'font:600 13px B;color:var(--text2);margin-bottom:4px' }, 'Name'), name, el('div', { style: 'height:12px' }), ed.knoten, statBox), fuss: [speichern], breite: 600 });
}

export function einstellungenDialog() {
  const tonK = el('button', { class: 'knopf ' + (tonAn() ? 'gruen' : 'dunkel') }, tonAn() ? 'An' : 'Aus');
  tonK.onclick = () => { tonSetzen(!tonAn()); tonK.className = 'knopf ' + (tonAn() ? 'gruen' : 'dunkel'); tonK.textContent = tonAn() ? 'An' : 'Aus'; ton('klick'); };
  const q = (() => { try { return localStorage.getItem('casino.qualitaet') || 'hoch'; } catch (e) { return 'hoch'; } })();
  const qk = el('button', { class: 'knopf dunkel' }, q === 'hoch' ? 'Hoch' : 'Schnell');
  qk.onclick = () => { const n = qk.textContent === 'Hoch' ? 'schnell' : 'hoch'; try { localStorage.setItem('casino.qualitaet', n); } catch (e) { } qk.textContent = n === 'hoch' ? 'Hoch' : 'Schnell'; toast('Gilt ab dem nächsten Tisch'); };
  const zeile = (t, s, k) => el('div', { class: 'liste-zeile', style: 'padding:12px' }, el('div', { class: 'nm' }, t, el('small', {}, s)), k);
  const musikK = el('button', { class: 'knopf ' + (musikIstAn() ? 'gruen' : 'dunkel') }, musikIstAn() ? 'An' : 'Aus');
  musikK.onclick = () => { musikSetzen(!musikIstAn()); musikK.className = 'knopf ' + (musikIstAn() ? 'gruen' : 'dunkel'); musikK.textContent = musikIstAn() ? 'An' : 'Aus'; ton('klick'); };
  const regler = el('input', { type: 'range', min: 0, max: 100, value: Math.round(musikLautstaerke() * 100), style: 'width:140px;accent-color:#ffd34d' });
  regler.oninput = () => musikLautSetzen(regler.value / 100);
  const inhalt = el('div', {},
    zeile('Musik', 'Eigene Musik in Lobby, Poker, Blackjack und Roulette', musikK),
    zeile('Musiklautstärke', 'Töne bleiben gleich laut', regler),
    zeile('Töne', 'Karten, Chips, Kugel, Gewinne', tonK),
    zeile('Grafik', '„Schnell“ für ältere Geräte (weniger Schatten)', qk),
    zeile('Konto', konto.ich.art === 'hub' ? 'Verbunden mit deinem Leif-Game-Hub-Konto' : 'Gastkonto – auf diesem Gerät gespeichert', el('span', {})),
    el('div', { style: 'text-align:center;color:#8fb3da;font:500 12px B;margin-top:10px' }, 'Nur Spielgeld – kein Echtgeld, nichts zu kaufen.'));
  dialog({ titel: 'Einstellungen', inhalt });
}

/* ---------- Level-Aufstieg / Turnierpreis ---------- */
export function levelAufstieg(l) {
  ton('level'); musikDucken(3);
  const box = el('div', { style: 'text-align:center' },
    el('div', { class: 'titel', style: 'font-size:64px;color:#ffd34d;line-height:1' }, 'Level ' + l.level),
    el('div', { style: 'font:600 16px B;color:#cfe6ff;margin:8px 0 12px' }, 'Glückwunsch! Du bist aufgestiegen.'),
    el('div', { class: 'titel', style: 'font-size:34px', html: '+' + chips(l.bonus) }));
  const neu = [];
  for (const [sp, n] of [['bj', 'Blackjack'], ['rl', 'Roulette'], ['pk', 'Poker']]) for (const s of (window.STUFEN && window.STUFEN[sp]) || []) if (s.level === l.level) neu.push(n + ' ' + s.name);
  if (neu.length) box.append(el('div', { style: 'margin-top:10px;font:700 15px B;color:#7cf05a' }, 'Neu freigeschaltet: ' + neu.join(', ')));
  const d = dialog({ titel: 'Aufgestiegen!', inhalt: box, fuss: [el('button', { class: 'knopf gruen glanz', onclick: () => d.schliessen() }, 'Super!')] });
}

export function turnierPreisDialog(p) {
  const box = el('div', { style: 'text-align:center' },
    el('div', { class: 'medaille-gross', html: p.platz <= 3 ? medaille(p.platz) : SYM.pokal }),
    el('div', { class: 'titel', style: 'font-size:30px' }, 'Platz ' + p.platz),
    el('div', { style: 'font:600 15px B;color:#cfe6ff;margin:6px 0 10px' }, 'im Wochenturnier mit ' + fmt(p.punkte) + ' Punkten'),
    el('div', { class: 'titel', style: 'font-size:38px;color:#ffd34d', html: '+' + chips(p.betrag) }));
  const k = el('button', { class: 'knopf gold glanz gross', onclick: async () => {
    k.disabled = true; const r = await api('POST', '/api/turnier');
    d.schliessen(); if (!r.fehler) { belohnung(r.betrag, 'Turnierpreis'); chipsSetzen(r.chips); laden(); }
  } }, 'Abholen');
  const d = dialog({ titel: 'Turnier vorbei!', inhalt: box, fuss: [k], ohneZu: true });
}

// Neuigkeiten nach einer Runde (vom Tisch gesendet)
export function kontoNeuigkeit(m) {
  const ich = konto.ich; if (!ich) return;
  ich.chips = m.chips; ich.xp = m.xp; ich.level = m.level; ich.xpLevel = m.xpLevel; ich.xpNaechstes = m.xpNaechstes;
  setzen({});
  for (const t of m.missionFertig || []) { toast('Mission geschafft: ' + t, 'gold'); ton('gewinn'); }
  for (const t of m.erfolge || []) toast('Erfolg freigeschaltet: ' + t, 'gold erfolg');
  if (m.levelAuf) { setTimeout(() => levelAufstieg(m.levelAuf), 600); }
  if ((m.missionFertig || []).length || (m.erfolge || []).length) laden();
}

export function willkommenDialog() {
  return new Promise((res) => {
    const name = el('input', { class: 'feld', maxlength: 16, placeholder: 'Wie heißt du?' });
    const ed = avatarEditor(zufallsAvatar());
    const fehler = el('div', { style: 'color:#ff8a80;font:600 13px B;min-height:18px;margin-top:6px' });
    const los = el('button', { class: 'knopf gruen gross glanz' }, 'Los geht\'s');
    los.onclick = async () => {
      los.disabled = true;
      try {
        const r = await api('POST', '/api/gast', { name: name.value, av: ed.av });
        sitzungSetzen(r.token); d.schliessen(); res(true);
      } catch (e) { fehler.textContent = e.message === 'name' ? 'Name: 3–16 Zeichen (Buchstaben, Zahlen, Leerzeichen, _ . -)' : 'Verbindung fehlgeschlagen, bitte nochmal.'; los.disabled = false; }
    };
    const d = dialog({ titel: 'Willkommen im Casino', ohneZu: true, breite: 600, inhalt: el('div', {},
      el('div', { style: 'text-align:center;font:600 15px B;color:#cfe6ff;margin-bottom:12px' }, 'Du bekommst 10.000 Chips zum Start. Nur Spielgeld – viel Spaß!'),
      name, fehler, ed.knoten), fuss: [los] });
    setTimeout(() => name.focus(), 300);
  });
}
