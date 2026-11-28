// Gezeichnete Avatar-Porträts (SVG). Gleiches System für alle Spieler, damit man nicht sieht, wer ein Computergegner ist.
const HAUT = [['#f6d3b8', '#e2b292'], ['#eec19c', '#d49c77'], ['#d9a27a', '#b9805a'], ['#b8805a', '#94603e'], ['#8d5a3b', '#6d4229'], ['#5e3b27', '#47291a']];
const HAAR = ['#1b1512', '#3b2416', '#6b4325', '#a8733f', '#d9b56e', '#8e8e8e', '#9b2f1f'];
const KLEID = ['#1e2a3a', '#b3262b', '#2a6fb5', '#2f8a4c', '#e9e9ea', '#6b3fa0', '#d77a1d', '#14141a', '#7a8794', '#c43f7a'];
const HG = [['#2b6cb5', '#123c70'], ['#7a3fb5', '#3b1d63'], ['#2e9d8a', '#14544a'], ['#c0582b', '#6b2a12'], ['#b5952b', '#5f4a10'], ['#3a4656', '#1b222c'], ['#b53a5b', '#5e1730'], ['#3f8f2e', '#1c4a13']];

let uid = 0;
export const AVATAR_OPTIONEN = { h: HAUT.length, f: 6, hf: HAAR.length, a: 4, b: 4, k: 4, kf: KLEID.length, br: 3, hg: HG.length };

function haarMann(f, c, d) {
  switch (f) {
    case 0: return `<path d="M30 44c-1-16 9-26 20-26s21 9 20 26c-2-7-6-11-10-12-6 3-15 3-21 0-4 1-8 5-9 12z" fill="${c}"/>`;               // kurz
    case 1: return `<path d="M29 46c-3-18 8-29 21-29 14 0 24 10 21 29-1-9-5-14-9-16-3 4-9 5-14 3-5 3-11 2-14-1-3 3-5 8-5 14z" fill="${c}"/><path d="M38 20c6-5 18-5 25 1-8-2-16-2-25-1z" fill="${d}"/>`; // Tolle
    case 2: return `<path d="M31 40c2-12 10-19 19-19s17 7 19 19c-5-4-11-6-19-6s-14 2-19 6z" fill="${c}"/>`;                                     // Buzz
    case 3: return `<path d="M28 50c-4-20 7-33 22-33s26 13 22 33l-3-8c-1-7-4-10-7-11-8 2-16 2-24 0-3 1-6 4-7 11z" fill="${c}"/><path d="M33 30c4-6 10-8 17-8 8 0 13 3 17 8-7-3-25-3-34 0z" fill="${d}" opacity=".5"/>`; // voll
    case 4: return `<path d="M33 34c3-9 9-13 17-13s14 4 17 13c-3-3-6-4-8-4-3 2-15 2-18 0-2 0-5 1-8 4z" fill="${c}"/>`;                        // Glatze-ish oben
    default: return `<path d="M29 48c-3-19 7-31 21-31s24 12 21 31c-3-10-7-15-12-15l-3 5-3-6c-4 3-9 4-14 2-5 2-8 7-10 14z" fill="${c}"/>`;     // strubbelig
  }
}
function haarFrau(f, c, d) {
  switch (f) {
    case 0: return { hinten: `<path d="M25 76c-6-30 2-58 25-58s31 28 25 58c-4-2-8-3-10-6l2-20H33l2 20c-2 3-6 4-10 6z" fill="${c}"/>`, vorne: `<path d="M29 48c-2-18 8-28 21-28s23 10 21 28c-6-9-13-14-24-12-7 1-13 5-18 12z" fill="${c}"/>` }; // lang offen
    case 1: return { hinten: `<path d="M30 62c-4-24 4-42 20-42s24 18 20 42c-3-1-5-3-6-6l1-14H35l1 14c-1 3-3 5-6 6z" fill="${c}"/>`, vorne: `<path d="M30 46c-1-16 8-25 20-25s21 9 20 25c-4-5-8-8-12-9-3 3-9 4-14 3-6 1-11 3-14 6z" fill="${c}"/>` }; // Bob
    case 2: return { hinten: `<circle cx="50" cy="15" r="9" fill="${c}"/>`, vorne: `<path d="M30 44c0-15 9-24 20-24s20 9 20 24c-5-7-12-11-20-11s-15 4-20 11z" fill="${c}"/><path d="M38 24c5-3 14-3 20 1" stroke="${d}" stroke-width="1.5" fill="none" opacity=".6"/>` }; // Dutt
    case 3: return { hinten: `<path d="M27 70c-5-28 3-50 23-50s28 22 23 50c-3 0-6-2-8-5l1-22H34l1 22c-2 3-5 5-8 5z" fill="${c}"/>`, vorne: `<path d="M29 47c-1-17 9-27 21-27s22 10 21 27c-3-8-8-12-14-12-4 0-6 3-7 6-1-3-4-6-9-6-6 0-10 4-12 12z" fill="${c}"/>` }; // Mittelscheitel
    case 4: return { hinten: `<path d="M24 58c-4-12 2-20 6-24 0-10 9-17 20-17s20 7 20 17c4 4 10 12 6 24-3 6-9 6-12 2l2-16H34l2 16c-3 4-9 4-12-2z" fill="${c}"/>`, vorne: `<path d="M30 45c0-14 9-23 20-23s20 9 20 23c-4-6-10-8-14-8l-6 5-6-5c-4 0-10 2-14 8z" fill="${c}"/>` }; // Locken
    default: return { hinten: `<path d="M64 30c10 8 12 28 6 44-2-6-5-10-8-12z" fill="${c}"/>`, vorne: `<path d="M30 46c-1-16 8-26 20-26 13 0 22 10 20 27-2-6-6-11-12-13-9-1-19 3-28 12z" fill="${c}"/>` }; // Seitenzopf
  }
}

export function avatarSvg(av, opt = {}) {
  av = av || {};
  const id = 'av' + (++uid);
  const [haut, hautD] = HAUT[av.h % HAUT.length || 0];
  const haar = HAAR[av.hf % HAAR.length || 0];
  const haarD = shade(haar, 0.25);
  const kleid = KLEID[av.kf % KLEID.length || 0], kleidD = shade(kleid, -0.25);
  const [hg1, hg2] = HG[av.hg % HG.length || 0];
  const w = av.g === 'w';
  const fr = w ? haarFrau(av.f | 0, haar, haarD) : { hinten: '', vorne: haarMann(av.f | 0, haar, haarD) };
  // Kleidung
  let kleidung;
  switch (av.k | 0) {
    case 1: kleidung = `<path d="M14 100c2-18 14-27 36-27s34 9 36 27z" fill="${kleid}"/><path d="M38 74c4 7 20 7 24 0l-4 26H42z" fill="${kleidD}"/><path d="M43 74h14l-7 9z" fill="${haut}"/>`; break; // Hoodie
    case 2: kleidung = `<path d="M14 100c2-18 14-27 36-27s34 9 36 27z" fill="${kleid}"/><path d="M42 73l8 27 8-27-8 4z" fill="#f2f2f2"/><path d="M48 77h4l1 4-3 16-3-16z" fill="#a01c22"/><path d="M42 73l8 10-6 4zm16 0-8 10 6 4z" fill="${kleidD}"/>`; break; // Anzug
    case 3: kleidung = `<path d="M14 100c2-18 14-27 36-27s34 9 36 27z" fill="${kleid}"/><path d="M40 73c2 6 18 6 20 0l3 1c-2 9-24 9-26 0z" fill="${kleidD}"/><path d="M36 76l6 24m22-24-6 24" stroke="${kleidD}" stroke-width="2"/>`; break; // Jacke
    default: kleidung = `<path d="M14 100c2-18 14-27 36-27s34 9 36 27z" fill="${kleid}"/><path d="M40 73c3 7 17 7 20 0" stroke="${kleidD}" stroke-width="3" fill="none"/>`; // T-Shirt
  }
  const augen = [
    `<ellipse cx="42" cy="51" rx="2.6" ry="3" fill="#1c1c1c"/><ellipse cx="58" cy="51" rx="2.6" ry="3" fill="#1c1c1c"/><circle cx="43" cy="50" r=".9" fill="#fff"/><circle cx="59" cy="50" r=".9" fill="#fff"/>`,
    `<path d="M38.5 51.5q3.5-3 7 0M54.5 51.5q3.5-3 7 0" stroke="#1c1c1c" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    `<ellipse cx="42" cy="51" rx="3.4" ry="2.6" fill="#fff"/><ellipse cx="58" cy="51" rx="3.4" ry="2.6" fill="#fff"/><circle cx="42.4" cy="51.2" r="1.9" fill="#3a2a1a"/><circle cx="58.4" cy="51.2" r="1.9" fill="#3a2a1a"/>`,
    `<ellipse cx="42" cy="51" rx="3.4" ry="2.6" fill="#fff"/><ellipse cx="58" cy="51" rx="3.4" ry="2.6" fill="#fff"/><circle cx="42" cy="51.3" r="1.9" fill="#2d6b9a"/><circle cx="58" cy="51.3" r="1.9" fill="#2d6b9a"/>${w ? '<path d="M38 49l-2-1.5M62 49l2-1.5" stroke="#1c1c1c" stroke-width="1"/>' : ''}`
  ][av.a | 0] || '';
  const brauen = `<path d="M37.5 45.5q4.5-2.5 9 0M53.5 45.5q4.5-2.5 9 0" stroke="${shade(haar, -0.1)}" stroke-width="${w ? 1.3 : 2}" fill="none" stroke-linecap="round"/>`;
  const bart = [
    '',
    `<path d="M36 58c2 12 8 16 14 16s12-4 14-16c-3 5-8 6-14 6s-11-1-14-6z" fill="${haar}" opacity=".9"/>`,
    `<path d="M43 62c3-2 11-2 14 0-2 1-12 1-14 0zM46 66c1 4 7 4 8 0z" fill="${haar}"/>`,
    `<path d="M36 56c1 10 7 18 14 18s13-8 14-18c-1 4-3 7-5 8-3-3-15-3-18 0-2-1-4-4-5-8z" fill="${haar}" opacity=".55"/>`
  ][av.b | 0] || '';
  const brille = [
    '',
    `<g stroke="#161616" stroke-width="1.6" fill="rgba(255,255,255,.12)"><rect x="35.5" y="46.5" width="13" height="10" rx="3"/><rect x="51.5" y="46.5" width="13" height="10" rx="3"/><path d="M48.5 50.5h3" fill="none"/></g>`,
    `<g stroke="#8a6a2a" stroke-width="1.1" fill="rgba(255,255,255,.1)"><circle cx="42" cy="51.5" r="5.5"/><circle cx="58" cy="51.5" r="5.5"/><path d="M47.5 51h5" fill="none"/></g>`
  ][av.br | 0] || '';
  const mund = w ? `<path d="M45 64q5 3.5 10 0q-5 1.2-10 0z" fill="#c4545a"/>` : `<path d="M45 64q5 3 10 0" stroke="#7a3a2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  const svg = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="avatar-svg">
<defs><radialGradient id="${id}h" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="${hg1}"/><stop offset="1" stop-color="${hg2}"/></radialGradient>
<radialGradient id="${id}k" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="${haut}"/><stop offset="1" stop-color="${hautD}"/></radialGradient>
<clipPath id="${id}c"><circle cx="50" cy="50" r="50"/></clipPath></defs>
<g clip-path="url(#${id}c)"><rect width="100" height="100" fill="url(#${id}h)"/><circle cx="50" cy="30" r="40" fill="#fff" opacity=".07"/>
<g transform="translate(-9 -8) scale(1.18)">
${fr.hinten}
<path d="M43 64h14v12c-4 3-10 3-14 0z" fill="${hautD}"/>
${kleidung}
<ellipse cx="31" cy="53" rx="3.5" ry="5" fill="${hautD}"/><ellipse cx="69" cy="53" rx="3.5" ry="5" fill="${hautD}"/>
<path d="M32 48c0-14 8-24 18-24s18 10 18 24c0 13-8 24-18 24S32 61 32 48z" fill="url(#${id}k)"/>
<ellipse cx="40" cy="58" rx="4" ry="2.2" fill="#e88a7a" opacity="${w ? 0.35 : 0.15}"/><ellipse cx="60" cy="58" rx="4" ry="2.2" fill="#e88a7a" opacity="${w ? 0.35 : 0.15}"/>
${augen}${brauen}
<path d="M50 52c-1 4-2 6-3 8 1.5 1 4.5 1 6 0" stroke="${hautD}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
${mund}${bart}${fr.vorne}${brille}
</g></g></svg>`;
  return svg;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, p = Math.abs(f);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

export function zufallsAvatar() {
  const r = (n) => Math.floor(Math.random() * n);
  const w = Math.random() < 0.45;
  return { g: w ? 'w' : 'm', h: r(6), f: r(6), hf: r(7), a: r(4), b: w ? 0 : (Math.random() < 0.3 ? 1 + r(3) : 0), k: r(4), kf: r(10), br: Math.random() < 0.2 ? 1 + r(2) : 0, hg: r(8) };
}
