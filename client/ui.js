// Kleine Helfer für die Oberfläche: Elemente, Zahlen, Dialoge, Hinweise, Belohnungs-Effekte
import { SYM } from './zeichen.js';
import { ton, musikDucken } from './ton.js';

export function el(tag, attr = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const k in attr) {
    const v = attr[k];
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kinder.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
export const $ = (s, r = document) => r.querySelector(s);

export function fmt(n) { return Math.round(n || 0).toLocaleString('de-DE'); }
// Kurzform wie im Casino: 1,5K / 2M
export function kurz(n) {
  n = Math.round(n || 0);
  const a = Math.abs(n);
  if (a >= 1e9) return +(n / 1e9).toFixed(a >= 1e10 ? 0 : 1) + 'B';
  if (a >= 1e6) return +(n / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
  if (a >= 1e4) return +(n / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K';
  return n.toLocaleString('de-DE');
}
export function dauer(sek) {
  sek = Math.max(0, Math.floor(sek));
  const t = Math.floor(sek / 86400), h = Math.floor(sek % 86400 / 3600), m = Math.floor(sek % 3600 / 60), s = sek % 60;
  if (t) return t + 'T ' + h + 'h';
  if (h) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  return m + ':' + String(s).padStart(2, '0');
}

export const CHIP_SVG = '<svg class="chip-i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor"/><circle cx="12" cy="12" r="7.2" fill="none" stroke="#0a2a4f" stroke-width="1.6"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4.2 4.2l2.8 2.8M17 17l2.8 2.8M19.8 4.2 17 7M7 17l-2.8 2.8" stroke="#0a2a4f" stroke-width="2.2"/><circle cx="12" cy="12" r="3.2" fill="#0a2a4f"/></svg>';
export function chips(n, kurzform = false) { return CHIP_SVG + (kurzform ? kurz(n) : fmt(n)); }

export const IKON = {
  gratis: '<svg viewBox="0 0 32 32"><rect x="4" y="12" width="24" height="16" rx="2" fill="#e5383b"/><rect x="2" y="8" width="28" height="6" rx="2" fill="#ff5a5d"/><rect x="14" y="8" width="4" height="20" fill="#ffd34d"/><path d="M16 8c-4-6-10-4-8 0M16 8c4-6 10-4 8 0" stroke="#ffd34d" stroke-width="2.4" fill="none"/></svg>',
  mission: '<svg viewBox="0 0 32 32"><rect x="6" y="4" width="20" height="25" rx="3" fill="#f2f6fb"/><rect x="11" y="2" width="10" height="5" rx="2" fill="#7a8ca3"/><path d="M10 13l2 2 4-4M10 21l2 2 4-4" stroke="#2fa52f" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M18 14h5M18 22h5" stroke="#7a8ca3" stroke-width="2.2" stroke-linecap="round"/></svg>',
  erfolg: '<svg viewBox="0 0 32 32"><path d="M9 4h14v7a7 7 0 0 1-14 0z" fill="#ffd34d"/><path d="M9 6H4c0 6 3 8 6 8M23 6h5c0 6-3 8-6 8" stroke="#e9a420" stroke-width="2.4" fill="none"/><rect x="14" y="17" width="4" height="6" fill="#e9a420"/><rect x="9" y="23" width="14" height="5" rx="1.5" fill="#b5741a"/></svg>',
  rangliste: '<svg viewBox="0 0 32 32"><rect x="3" y="15" width="8" height="13" rx="1.5" fill="#c9d6e6"/><rect x="12" y="8" width="8" height="20" rx="1.5" fill="#ffd34d"/><rect x="21" y="19" width="8" height="9" rx="1.5" fill="#e09a5a"/><path d="M16 2l1.5 3 3.3.4-2.4 2.3.6 3.3L16 9.4 13 11l.6-3.3-2.4-2.3 3.3-.4z" fill="#fff"/></svg>',
  einstellungen: '<svg viewBox="0 0 32 32"><path d="M16 10a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm12.5 8.2-2.6-.4a10 10 0 0 1-1 2.4l1.6 2.1-2.7 2.7-2.1-1.6a10 10 0 0 1-2.4 1l-.4 2.6h-3.8l-.4-2.6a10 10 0 0 1-2.4-1l-2.1 1.6-2.7-2.7 1.6-2.1a10 10 0 0 1-1-2.4l-2.6-.4v-3.8l2.6-.4a10 10 0 0 1 1-2.4L5.5 8.3 8.2 5.6l2.1 1.6a10 10 0 0 1 2.4-1l.4-2.6h3.8l.4 2.6a10 10 0 0 1 2.4 1l2.1-1.6 2.7 2.7-1.6 2.1a10 10 0 0 1 1 2.4l2.6.4z" fill="#c9d9ec"/></svg>',
  turnier: '<svg viewBox="0 0 32 32"><path d="M16 2l4.1 8.4 9.2 1.3-6.7 6.5 1.6 9.2L16 23.1l-8.2 4.3 1.6-9.2-6.7-6.5 9.2-1.3z" fill="#ffd34d" stroke="#b5741a" stroke-width="1.4"/></svg>',
  zurueck: '<svg viewBox="0 0 32 32"><path d="M20 6L10 16l10 10" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ton: '<svg viewBox="0 0 32 32"><path d="M5 12h5l7-6v20l-7-6H5z" fill="#c9d9ec"/><path d="M21 11c2 3 2 7 0 10M24 8c4 5 4 11 0 16" stroke="#c9d9ec" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
};

/* ---------- Hinweise ---------- */
export function toast(text, art = '') {
  let box = $('#toasts'); if (!box) { box = el('div', { id: 'toasts' }); document.body.append(box); }
  const t = el('div', { class: 'toast ' + art }, text);
  box.append(t);
  setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, 2600);
}

/* ---------- Dialoge ---------- */
export function dialog({ titel, inhalt, fuss, breite, beimSchliessen, ohneZu }) {
  const schleier = el('div', { class: 'schleier' });
  const d = el('div', { class: 'dialog paneel' });
  if (breite) d.style.width = 'min(' + breite + 'px, 100%)';
  const schliessen = () => { schleier.remove(); beimSchliessen && beimSchliessen(); };
  const kopf = el('div', { class: 'kopf titel' }, titel || '');
  if (!ohneZu) kopf.append(el('button', { class: 'zu', onclick: () => { ton('klick'); schliessen(); }, 'aria-label': 'Schließen', html: SYM.kreuz }));
  const koerper = el('div', { class: 'koerper' });
  if (inhalt) koerper.append(inhalt);
  d.append(kopf, koerper);
  if (fuss) d.append(el('div', { class: 'fuss' }, fuss));
  schleier.append(d);
  if (!ohneZu) schleier.addEventListener('pointerdown', (e) => { if (e.target === schleier) schliessen(); });
  document.body.append(schleier);
  return { schliessen, koerper, d, schleier };
}

/* ---------- Belohnung: großer Betrag + Chips fliegen zum Kontostand ---------- */
export function belohnung(betrag, unten = '', ziel = null) {
  ton('gewinnGross'); musikDucken(3);
  const b = el('div', { class: 'belohnung' }, el('div', { class: 'strahlen' }),
    el('div', { class: 'box titel' }, el('div', { class: 'gross', html: '+' + fmt(betrag) }), unten ? el('div', { class: 'klein' }, unten) : null));
  document.body.append(b);
  setTimeout(() => { b.style.transition = 'opacity .5s'; b.style.opacity = '0'; setTimeout(() => b.remove(), 500); }, 1900);
  setTimeout(() => chipsFliegen(innerWidth / 2, innerHeight / 2, ziel || $('.konto-chips'), 14), 500);
}
export function chipsFliegen(x, y, ziel, n = 10) {
  if (!ziel) return;
  const r = ziel.getBoundingClientRect();
  const zx = r.left + 24, zy = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    const c = el('div', { class: 'flug-chip', html: CHIP_SVG.replace('class="chip-i"', 'style="width:100%;height:100%;color:#ffd34d"') });
    document.body.append(c);
    const sx = x + (Math.random() - .5) * 120, sy = y + (Math.random() - .5) * 80;
    c.style.left = sx + 'px'; c.style.top = sy + 'px';
    const a = c.animate([{ transform: 'translate(0,0) scale(1.2)', opacity: 1 }, { transform: `translate(${zx - sx}px, ${zy - sy}px) scale(.6)`, opacity: .9 }],
      { duration: 650 + i * 45, easing: 'cubic-bezier(.5,0,.6,1)', delay: i * 35 });
    a.onfinish = () => { c.remove(); if (i % 3 === 0) ton('chip'); };
  }
  setTimeout(() => { ziel.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 300 }); }, 700 + n * 40);
}

// Zahl hochzählen lassen
export function zaehlen(knoten, von, bis, ms = 900, form = (n) => chips(n)) {
  const t0 = performance.now();
  const schritt = (t) => {
    const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3);
    knoten.innerHTML = form(von + (bis - von) * e);
    if (p < 1) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}
