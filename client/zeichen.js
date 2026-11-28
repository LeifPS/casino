// Selbst gezeichnete Grafiken statt Emojis und Unicode-Symbolen (SVG für die Oberfläche, Pfade für Canvas-Texturen)

// Kartenfarben als Pfade (Koordinaten 0..100)
export const FARB_PFAD = [
  // Pik
  'M50 4C38 22 8 38 8 60c0 14 11 23 23 23 7 0 12-3 15-7-1 8-4 14-10 20h28c-6-6-9-12-10-20 3 4 8 7 15 7 12 0 23-9 23-23C92 38 62 22 50 4z',
  // Herz
  'M50 92C30 74 6 58 6 34 6 18 18 6 32 6c8 0 14 4 18 11 4-7 10-11 18-11 14 0 26 12 26 28 0 24-24 40-44 58z',
  // Karo
  'M50 2C40 20 26 36 10 50c16 14 30 30 40 48 10-18 24-34 40-48C74 36 60 20 50 2z',
  // Kreuz
  'M50 6c-12 0-21 9-21 21 0 6 2 10 5 14-3-1-6-2-9-2-12 0-21 9-21 21s9 21 21 21c9 0 14-4 18-10-1 9-4 15-10 21h34c-6-6-9-12-10-21 4 6 9 10 18 10 12 0 21-9 21-21S87 39 75 39c-3 0-6 1-9 2 3-4 5-8 5-14 0-12-9-21-21-21z'
];
export function farbeZeichnen(g, f, x, y, groesse, farbe) {
  g.save(); g.translate(x - groesse / 2, y - groesse / 2); g.scale(groesse / 100, groesse / 100);
  g.fillStyle = farbe; g.fill(new Path2D(FARB_PFAD[f])); g.restore();
}
export function farbeSvg(f, farbe) { return `<svg viewBox="0 0 100 100"><path d="${FARB_PFAD[f]}" fill="${farbe}"/></svg>`; }

/* ---------- Kleine Symbole ---------- */
export const SYM = {
  haken: '<svg viewBox="0 0 24 24" class="sym"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  kreuz: '<svg viewBox="0 0 24 24" class="sym"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  links: '<svg viewBox="0 0 24 24" class="sym"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  rechts: '<svg viewBox="0 0 24 24" class="sym"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  box: '<svg viewBox="0 0 24 24" class="sym"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  boxAn: '<svg viewBox="0 0 24 24" class="sym"><rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor"/><path d="M7 12.5l3.2 3.2L17 8.8" fill="none" stroke="#3b2300" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  schloss: '<svg viewBox="0 0 24 24" class="sym"><path d="M7 10V8a5 5 0 0 1 10 0v2" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="currentColor"/><circle cx="12" cy="15" r="1.8" fill="#0b2a4f"/></svg>',
  wuerfel: '<svg viewBox="0 0 24 24" class="sym"><rect x="3" y="3" width="18" height="18" rx="4" fill="#fff"/><g fill="#c62828"><circle cx="8" cy="8" r="1.8"/><circle cx="16" cy="16" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="16" cy="8" r="1.8"/><circle cx="8" cy="16" r="1.8"/></g></svg>',
  note: '<svg viewBox="0 0 24 24" class="sym"><path d="M9 17V5l11-2v12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="6.5" cy="17.5" rx="3.5" ry="2.8" fill="currentColor"/><ellipse cx="17.5" cy="15.5" rx="3.5" ry="2.8" fill="currentColor"/></svg>',
  noteAus: '<svg viewBox="0 0 24 24" class="sym"><path d="M9 17V5l11-2v12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" opacity=".5"/><ellipse cx="6.5" cy="17.5" rx="3.5" ry="2.8" fill="currentColor" opacity=".5"/><ellipse cx="17.5" cy="15.5" rx="3.5" ry="2.8" fill="currentColor" opacity=".5"/><path d="M3 3l18 18" stroke="#ff6a5c" stroke-width="2.6" stroke-linecap="round"/></svg>',
  geschenk: '<svg viewBox="0 0 24 24" class="sym"><rect x="3" y="9" width="18" height="12" rx="2" fill="#e5383b"/><rect x="2" y="7" width="20" height="5" rx="1.5" fill="#ff5a5d"/><rect x="10.5" y="7" width="3" height="14" fill="#ffd34d"/><path d="M12 7C9 2 4 3 5.5 6S12 7 12 7zm0 0c3-5 8-4 6.5-1S12 7 12 7z" fill="none" stroke="#ffd34d" stroke-width="2"/></svg>',
  pokal: '<svg viewBox="0 0 24 24" class="sym"><path d="M7 3h10v6a5 5 0 0 1-10 0z" fill="#ffd34d"/><path d="M7 5H4a3 3 0 0 0 3 5M17 5h3a3 3 0 0 1-3 5" fill="none" stroke="#e8a817" stroke-width="2"/><path d="M10.5 13.5h3l.5 4h-4z" fill="#e8a817"/><rect x="7" y="17.5" width="10" height="3.5" rx="1" fill="#b5760c"/><path d="M9.5 5v4" stroke="#fff6c8" stroke-width="1.6" stroke-linecap="round"/></svg>',
  liste: '<svg viewBox="0 0 24 24" class="sym"><rect x="4" y="3.5" width="16" height="18" rx="2.5" fill="#f3efe4"/><rect x="8" y="2" width="8" height="4" rx="1.5" fill="#8a5a2b"/><path d="M7.5 10l1.5 1.5L11.5 9M7.5 15l1.5 1.5 2.5-2.5" fill="none" stroke="#2e9d4a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.5 10.5h4M13.5 15.5h4" stroke="#7a8794" stroke-width="1.8" stroke-linecap="round"/></svg>',
  smiley: '<svg viewBox="0 0 24 24" class="sym"><circle cx="12" cy="12" r="10" fill="#ffcf3a"/><circle cx="8.5" cy="10" r="1.5" fill="#5a3a00"/><circle cx="15.5" cy="10" r="1.5" fill="#5a3a00"/><path d="M7.5 14.5q4.5 4 9 0" fill="none" stroke="#5a3a00" stroke-width="1.8" stroke-linecap="round"/></svg>',
};
export function medaille(platz) {
  const f = [['#ffe27a', '#d39a14'], ['#f1f5fa', '#9aa9bb'], ['#f0b07a', '#a8622a']][platz - 1] || ['#8fb3da', '#4a6b94'];
  return `<svg viewBox="0 0 64 64"><path d="M20 4h10l6 18h-10zM44 4H34l-6 18h10z" fill="#c62828"/><path d="M24 4h4l6 18h-4zM40 4h-4l-6 18h4z" fill="#1d6cc0"/><circle cx="32" cy="40" r="20" fill="${f[1]}"/><circle cx="32" cy="40" r="16" fill="${f[0]}"/><text x="32" y="47" text-anchor="middle" font-family="BC" font-weight="800" font-size="20" fill="${f[1]}">${platz}</text></svg>`;
}

/* ---------- Reaktionen am Tisch (statt Emojis) ---------- */
const GESICHT = (inhalt, grund = '#ffcf3a', rand = '#e59f12') => `<svg viewBox="0 0 64 64" class="reaktion"><defs><radialGradient id="rg${grund.slice(1)}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="${grund}"/><stop offset="1" stop-color="${rand}"/></radialGradient></defs><circle cx="32" cy="32" r="28" fill="url(#rg${grund.slice(1)})"/>${inhalt}</svg>`;
const AUGE = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="4.6" fill="#4a2c00"/><circle cx="${x + 1.2}" cy="${y - 1.6}" r="1.2" fill="#fff"/>`;
export const REAKTIONEN = [
  GESICHT(AUGE(23, 26) + AUGE(41, 26) + '<path d="M18 37q14 14 28 0z" fill="#7a2a14"/><path d="M22 40q10 5 20 0" fill="#fff"/>'),                                     // Lachen
  GESICHT('<path d="M17 27q6-6 12 0M35 27q6-6 12 0" stroke="#4a2c00" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M16 36q16 18 32 0z" fill="#7a2a14"/><path d="M14 30q-4 10-1 16" stroke="#5ec3ff" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M50 30q4 10 1 16" stroke="#5ec3ff" stroke-width="5" stroke-linecap="round" fill="none"/>'), // Tränen lachen
  GESICHT('<path d="M12 22h40v4c0 7-5 10-10 10s-8-4-9-8h-2c-1 4-4 8-9 8s-10-3-10-10z" fill="#1b1b1b"/><path d="M17 25h9M38 25h9" stroke="#5a5a5a" stroke-width="2"/><path d="M22 45q10 6 20-2" stroke="#4a2c00" stroke-width="3" fill="none" stroke-linecap="round"/>'),     // Cool
  GESICHT(AUGE(23, 25) + AUGE(41, 25) + '<ellipse cx="32" cy="44" rx="6" ry="8" fill="#7a2a14"/>'),                                                                                   // Staunen
  GESICHT(AUGE(23, 28) + AUGE(41, 28) + '<path d="M22 47q10-9 20 0" stroke="#4a2c00" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M44 34q3 6 0 9q-3-3 0-9z" fill="#5ec3ff"/>', '#9fd0ff', '#4a8fd6'), // Traurig
  GESICHT('<path d="M17 21l10 5M47 21l-10 5" stroke="#4a1000" stroke-width="3.4" stroke-linecap="round"/>' + AUGE(23, 30) + AUGE(41, 30) + '<path d="M22 46q10-8 20 0" stroke="#4a1000" stroke-width="3.4" fill="none" stroke-linecap="round"/>', '#ff7a5a', '#c62828'), // Wütend
  '<svg viewBox="0 0 64 64" class="reaktion"><path d="M22 28h-8a3 3 0 0 0-3 3v22a3 3 0 0 0 3 3h8z" fill="#2a6fb5"/><path d="M22 30l10-18c2-4 9-3 9 3l-2 11h12c4 0 7 4 6 8l-4 17c-1 3-3 5-6 5H22z" fill="#ffcf3a" stroke="#e59f12" stroke-width="2"/></svg>', // Daumen hoch
  '<svg viewBox="0 0 64 64" class="reaktion"><path d="M32 56C18 44 4 34 4 20 4 11 11 4 20 4c5 0 9 3 12 7 3-4 7-7 12-7 9 0 16 7 16 16 0 14-14 24-28 36z" fill="#e5383b"/><path d="M14 14q4-5 10-3" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".6"/></svg>', // Herz
  '<svg viewBox="0 0 64 64" class="reaktion"><g fill="#2fa52f"><circle cx="22" cy="22" r="12"/><circle cx="42" cy="22" r="12"/><circle cx="22" cy="40" r="12"/><circle cx="42" cy="40" r="12"/></g><path d="M32 32q6 14 16 26" stroke="#1d7d12" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="32" cy="31" r="6" fill="#5fd63d"/></svg>', // Kleeblatt
  '<svg viewBox="0 0 64 64" class="reaktion"><path d="M32 4c4 12 18 18 18 34a18 18 0 0 1-36 0c0-9 5-14 9-18 0 7 3 10 6 10-2-9 0-18 3-26z" fill="#ff7a1a"/><path d="M32 30c3 7 10 9 10 18a10 10 0 0 1-20 0c0-5 3-7 5-9 0 4 2 5 3 5-1-5 0-10 2-14z" fill="#ffd34d"/></svg>', // Feuer
  '<svg viewBox="0 0 64 64" class="reaktion"><path d="M10 56c-6-2-6-12 2-14-4-8 4-14 10-12-2-8 6-14 12-14-2 6 10 8 6 14 8 0 12 8 6 12 8 2 8 12 2 14z" fill="#8a5a2b" stroke="#5e3a16" stroke-width="2"/>' + AUGE(25, 40) + AUGE(39, 40) + '<path d="M26 48q6 5 12 0" stroke="#3a2008" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>', // Häufchen
  '<svg viewBox="0 0 64 64" class="reaktion"><g transform="rotate(-14 22 34)"><path d="M12 10h20l-3 22a7 7 0 0 1-14 0z" fill="#ffe8a0" stroke="#d39a14" stroke-width="2"/><path d="M14 18h16l-2 13a6 6 0 0 1-12 0z" fill="#ffcf3a"/><path d="M22 39v14M15 54h14" stroke="#d39a14" stroke-width="3" stroke-linecap="round"/></g><g transform="rotate(14 42 34)"><path d="M32 10h20l-3 22a7 7 0 0 1-14 0z" fill="#ffe8a0" stroke="#d39a14" stroke-width="2"/><path d="M34 18h16l-2 13a6 6 0 0 1-12 0z" fill="#ffcf3a"/><path d="M42 39v14M35 54h14" stroke="#d39a14" stroke-width="3" stroke-linecap="round"/></g><path d="M30 4l2 4M36 3l-1 5M24 6l3 3" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>', // Anstoßen
];

/* ---------- Lobby-Icons der kommenden Spiele ---------- */
const karte = (x, y, r, inhalt = '', w = 26, h = 36) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="4" fill="#fbfbf8" stroke="#c8c8c0" stroke-width="1.2"/>${inhalt}</g>`;
const farbe = (f, x, y, s, col) => `<path d="${FARB_PFAD[f]}" transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 100})" fill="${col}"/>`;
const chip = (x, y, r, c) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * .62}" fill="none" stroke="#fff" stroke-width="${r * .18}" stroke-dasharray="${r * .5} ${r * .38}"/><circle cx="${x}" cy="${y}" r="${r * .42}" fill="#fff" opacity=".9"/><circle cx="${x}" cy="${y}" r="${r * .32}" fill="${c}"/></g>`;
export const SPIEL_ICONS = {
  'Omaha': karte(28, 40, -24, farbe(0, 0, 0, 16, '#141414')) + karte(40, 36, -8, farbe(1, 0, 0, 16, '#d3201b')) + karte(52, 36, 8, farbe(2, 0, 0, 16, '#d3201b')) + karte(64, 40, 24, farbe(3, 0, 0, 16, '#141414')),
  'Slots': '<rect x="22" y="14" width="44" height="54" rx="8" fill="#c62828"/><rect x="26" y="8" width="36" height="12" rx="6" fill="#ffd34d"/><rect x="27" y="26" width="34" height="22" rx="3" fill="#fff"/><g font-family="BC" font-weight="800" font-size="16" fill="#c62828" text-anchor="middle"><text x="33" y="43">7</text><text x="44" y="43">7</text><text x="55" y="43">7</text></g><path d="M38 26v22M50 26v22" stroke="#ddd" stroke-width="1.5"/><path d="M70 22v24" stroke="#999" stroke-width="3"/><circle cx="70" cy="20" r="5" fill="#e5383b"/><rect x="28" y="54" width="32" height="8" rx="3" fill="#7a1010"/>',
  'Sportwetten': '<circle cx="44" cy="40" r="26" fill="#fff" stroke="#222" stroke-width="2"/><path d="M44 28l11 8-4 13H37l-4-13z" fill="#1b1b1b"/><path d="M44 28V15M55 36l12-4M51 49l7 11M37 49l-7 11M33 36l-12-4" stroke="#1b1b1b" stroke-width="2.4"/>',
  'Keno': '<circle cx="34" cy="46" r="18" fill="#e5383b"/><circle cx="34" cy="46" r="9" fill="#fff"/><text x="34" y="51" font-family="BC" font-weight="800" font-size="12" text-anchor="middle" fill="#222">27</text><circle cx="56" cy="32" r="16" fill="#2fa52f"/><circle cx="56" cy="32" r="8" fill="#fff"/><text x="56" y="36.5" font-family="BC" font-weight="800" font-size="11" text-anchor="middle" fill="#222">4</text>',
  'Video Poker': '<rect x="12" y="16" width="64" height="44" rx="6" fill="#1b2a44" stroke="#5aa0e6" stroke-width="2"/>' + karte(26, 38, 0, farbe(0, 0, 0, 10, '#141414'), 12, 18) + karte(38, 38, 0, farbe(1, 0, 0, 10, '#d3201b'), 12, 18) + karte(50, 38, 0, farbe(2, 0, 0, 10, '#d3201b'), 12, 18) + karte(62, 38, 0, farbe(3, 0, 0, 10, '#141414'), 12, 18) + '<g fill="#ffd34d"><rect x="20" y="64" width="10" height="5" rx="2"/><rect x="33" y="64" width="10" height="5" rx="2"/><rect x="46" y="64" width="10" height="5" rx="2"/><rect x="59" y="64" width="10" height="5" rx="2"/></g>',
  'Baccarat': karte(34, 40, -12, '<text x="0" y="6" font-family="BC" font-weight="800" font-size="20" text-anchor="middle" fill="#141414">K</text>') + karte(52, 40, 12, '<text x="0" y="6" font-family="BC" font-weight="800" font-size="20" text-anchor="middle" fill="#d3201b">9</text>') + chip(66, 60, 9, '#2e9d4a'),
  'Craps': '<g transform="rotate(-12 32 44)"><rect x="16" y="28" width="30" height="30" rx="6" fill="#e5383b"/><g fill="#fff"><circle cx="24" cy="36" r="3"/><circle cx="38" cy="50" r="3"/><circle cx="31" cy="43" r="3"/></g></g><g transform="rotate(14 56 36)"><rect x="42" y="20" width="28" height="28" rx="6" fill="#c62828"/><g fill="#fff"><circle cx="49" cy="27" r="2.8"/><circle cx="63" cy="27" r="2.8"/><circle cx="49" cy="41" r="2.8"/><circle cx="63" cy="41" r="2.8"/></g></g>',
  'Ultimate Hold\'em': '<path d="M14 50c4-6 16-8 30-8s26 2 30 8c-6 6-18 8-30 8s-24-2-30-8z" fill="#8a5a2b"/><path d="M28 46c0-14 4-24 16-24s16 10 16 24c-6 2-26 2-32 0z" fill="#a8733f"/><path d="M28 42c8 2 24 2 32 0v4c-8 2-24 2-32 0z" fill="#c62828"/>',
  'Pai Gow Poker': '<rect x="22" y="14" width="22" height="46" rx="4" fill="#f5f0e0" stroke="#999" stroke-width="1.5"/><path d="M24 37h18" stroke="#999" stroke-width="1.5"/><g fill="#c62828"><circle cx="33" cy="22" r="2.6"/><circle cx="33" cy="30" r="2.6"/></g><g fill="#1b1b1b"><circle cx="28" cy="44" r="2.4"/><circle cx="38" cy="44" r="2.4"/><circle cx="28" cy="52" r="2.4"/><circle cx="38" cy="52" r="2.4"/></g>' + chip(58, 46, 13, '#e98b1a'),
  'Set Poker': karte(30, 40, -14, farbe(2, 0, 0, 16, '#d3201b')) + karte(44, 36, 0, farbe(2, 0, 0, 16, '#d3201b')) + karte(58, 40, 14, farbe(2, 0, 0, 16, '#d3201b')),
  'Karibisches Poker': '<path d="M44 66c2-16 1-30-4-44" stroke="#8a5a2b" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M40 22c-10-6-22-4-28 4 10-2 18 0 28-4zM40 22c4-10 16-14 26-10-10 2-18 4-26 10zM40 22c10-2 22 4 26 14-8-6-16-8-26-14zM40 22c-8 2-16 12-16 22 4-10 10-16 16-22z" fill="#2fa52f"/><ellipse cx="44" cy="68" rx="24" ry="5" fill="#e9c27a"/>',
  'Pokerwetten': chip(40, 42, 24, '#c62828') + '<text x="40" y="48" font-family="BC" font-weight="800" font-style="italic" font-size="16" text-anchor="middle" fill="#c62828">x5</text>',
  'Split Bet Poker': chip(28, 48, 14, '#1565c0') + chip(52, 48, 14, '#e98b1a') + '<path d="M40 14v18M32 24l8 8 8-8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  'Spades': farbe(0, 44, 40, 50, '#1b1b1b'),
  'Flieger': '<path d="M14 46l60-26-22 34-8-12-12 10 2-14z" fill="#e5383b"/><path d="M44 42l30-22-38 18z" fill="#b3201b"/><text x="58" y="66" font-family="BC" font-weight="800" font-style="italic" font-size="16" fill="#ffd34d">x5</text>',
  'Glücksrad': '<g transform="translate(44 40)">' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2; const c = ['#e5383b', '#ffd34d', '#2fa52f', '#1d6cc0'][i % 4]; return `<path d="M0 0L${(Math.cos(a0) * 26).toFixed(1)} ${(Math.sin(a0) * 26).toFixed(1)}A26 26 0 0 1 ${(Math.cos(a1) * 26).toFixed(1)} ${(Math.sin(a1) * 26).toFixed(1)}z" fill="${c}"/>`; }).join('') + '<circle r="26" fill="none" stroke="#d39a14" stroke-width="4"/><circle r="5" fill="#fff"/><path d="M-5 -34h10l-5 9z" fill="#fff"/></g>',
};
export function spielIcon(name) { return `<svg viewBox="0 0 88 80" class="spiel-icon">${SPIEL_ICONS[name] || ''}</svg>`; }
