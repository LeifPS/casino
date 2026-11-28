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
  const hautH = shade(haut, 0.18), hautS = shade(hautD, -0.18);
  const haar = HAAR[av.hf % HAAR.length || 0];
  const haarD = shade(haar, 0.25);
  const kleid = KLEID[av.kf % KLEID.length || 0], kleidD = shade(kleid, -0.25);
  const [hg1, hg2] = HG[av.hg % HG.length || 0];
  const w = av.g === 'w';
  const fr = w ? haarFrau(av.f | 0, haar, haarD) : { hinten: '', vorne: haarMann(av.f | 0, haar, haarD) };
  // Haar mit Volumen: dieselben Formen noch einmal mit Licht-Verlauf darüber
  const licht = (x) => x.replace(/fill="[^"]+"/g, `fill="url(#${id}hl)"`).replace(/stroke="[^"]+"/g, 'stroke="none"');
  // Kleidung (mit Schattierung und Falten)
  const schultern = `<path d="M12 100c2-19 15-28 38-28s36 9 38 28z" fill="${kleid}"/>`;
  let kleidung;
  switch (av.k | 0) {
    case 1: kleidung = schultern + `<path d="M36 73c3 9 25 9 28 0l-3 27H39z" fill="${kleidD}"/><path d="M43 73h14l-7 10z" fill="${hautD}"/><path d="M41 84c-1 5-1 10 0 16M59 84c1 5 1 10 0 16" stroke="${shade(kleid, 0.35)}" stroke-width="1.2" fill="none"/>`; break; // Hoodie mit Bändern
    case 2: kleidung = schultern + `<path d="M41 72l9 28 9-28-9 5z" fill="#f4f4f2"/><path d="M47.5 77.5h5l1 4-3.5 17-3.5-17z" fill="#a01c22"/><path d="M47.5 77.5h5l-1 2.5h-3z" fill="#7a1218"/><path d="M41 72l9 12-7 5-6-15zm18 0-9 12 7 5 6-15z" fill="${kleidD}"/><circle cx="50" cy="96" r="1" fill="${kleidD}"/>`; break; // Anzug mit Krawatte
    case 3: kleidung = schultern + `<path d="M40 72c2 7 18 7 20 0l3 1c-2 10-24 10-26 0z" fill="${kleidD}"/><path d="M35 76l7 24m23-24-7 24" stroke="${kleidD}" stroke-width="2"/><path d="M48 80v20" stroke="${shade(kleid, 0.3)}" stroke-width="1" stroke-dasharray="1.5 2"/>`; break; // Jacke mit Reißverschluss
    default: kleidung = schultern + `<path d="M39 72c3 8 19 8 22 0" stroke="${kleidD}" stroke-width="3.2" fill="none"/>`; // T-Shirt
  }
  const kleidLicht = `<path d="M12 100c2-19 15-28 38-28s36 9 38 28z" fill="url(#${id}kl)"/>`;
  // Augen: Mandelform mit Lid, Iris mit Verlauf, Glanzpunkt
  const IRIS = ['#3a2516', null, '#6b4423', '#3b7bb0'];
  const auge = (cx, links) => {
    const iris = IRIS[av.a | 0];
    if (!iris) return `<path d="M${cx - 4.5} 51.5q4.5-3.5 9 0" stroke="#2a1a14" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    return `<path d="M${cx - 5} 51.2q5-4.2 10 0q-5 3.2-10 0z" fill="#fbf8f4"/>
<circle cx="${cx + 0.3}" cy="51.1" r="2.35" fill="url(#${id}ir${links ? 'l' : 'r'})"/><circle cx="${cx + 0.3}" cy="51.1" r="1.05" fill="#0e0a08"/>
<circle cx="${cx + 1.1}" cy="50.2" r=".75" fill="#fff"/>
<path d="M${cx - 5.2} 51.3q5.2-4.6 10.4 0" stroke="#2a1a14" stroke-width="${w ? 1.5 : 1.1}" fill="none" stroke-linecap="round"/>
${w ? `<path d="M${cx + (links ? -5.2 : 5.2)} 51.1l${links ? -1.6 : 1.6} -1.4M${cx + (links ? -3.6 : 3.6)} 48.9l${links ? -1 : 1} -1.4" stroke="#2a1a14" stroke-width=".8" stroke-linecap="round"/>` : ''}
<path d="M${cx - 4} 53.6q4 1.6 8 0" stroke="${hautD}" stroke-width=".7" fill="none" opacity=".7"/>`;
  };
  const augen = auge(42, true) + auge(58, false);
  const brauenF = shade(haar, -0.05);
  const brauen = w
    ? `<path d="M36.6 46.2q5-3.2 10.2-.6" stroke="${brauenF}" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M53.2 45.6q5.2-2.6 10.2.6" stroke="${brauenF}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
    : `<path d="M36.4 46.6q5-3.4 10.4-1.2l-.2 1.6q-5-1.2-10 .9z" fill="${brauenF}"/><path d="M63.6 46.6q-5-3.4-10.4-1.2l.2 1.6q5-1.2 10 .9z" fill="${brauenF}"/>`;
  const bart = [
    '',
    `<path d="M35 57c2 13 8 17 15 17s13-4 15-17c-3 5-7 7-9 7l-1-2c-3-1-7-1-10 0l-1 2c-2 0-6-2-9-7z" fill="${haar}" opacity=".92"/><path d="M45 63.5q5-1.6 10 0" stroke="${shade(haar, 0.25)}" stroke-width=".6" fill="none"/>`,
    `<path d="M43.5 61.5c3-1.8 10-1.8 13 0-1.5.8-11.5.8-13 0zM46.5 67c1 4 6 4 7 0z" fill="${haar}"/>`,
    `<path d="M35 55c1 11 7 19 15 19s14-8 15-19c-1 4-3 7-5 8-3-3-17-3-20 0-2-1-4-4-5-8z" fill="${haar}" opacity=".45"/>`
  ][av.b | 0] || '';
  const brille = [
    '',
    `<g stroke="#161616" stroke-width="1.6" fill="rgba(255,255,255,.14)"><rect x="35.5" y="46.5" width="13" height="10" rx="3"/><rect x="51.5" y="46.5" width="13" height="10" rx="3"/><path d="M48.5 50.5h3M35.5 49l-3.5-1M64.5 49l3.5-1" fill="none"/></g><path d="M37 48l3 6M53 48l3 6" stroke="#fff" stroke-width=".8" opacity=".35"/>`,
    `<g stroke="#9a7a32" stroke-width="1.1" fill="rgba(255,255,255,.12)"><circle cx="42" cy="51.5" r="5.5"/><circle cx="58" cy="51.5" r="5.5"/><path d="M47.5 51h5M36.5 50l-4-1M63.5 50l4-1" fill="none"/></g>`
  ][av.br | 0] || '';
  const mund = w
    ? `<path d="M44.5 63.6q2.8-1.6 5.5-.4q2.7-1.2 5.5.4q-2.7 1.2-11 0z" fill="#b8434d"/><path d="M44.5 63.6q5.5 4.4 11 0q-5.5 1.4-11 0z" fill="#cf5a62"/><path d="M48 65.6q2 .6 4 0" stroke="#fff" stroke-width=".7" opacity=".5" stroke-linecap="round"/>`
    : `<path d="M44.5 63.8q5.5 1.6 11 0" stroke="#6e3428" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M46.5 65.3q3.5 2.2 7 0q-3.5.8-7 0z" fill="${shade(hautD, -0.1)}" opacity=".8"/>`;
  const svg = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="avatar-svg">
<defs><radialGradient id="${id}h" cx="50%" cy="38%" r="72%"><stop offset="0" stop-color="${shade(hg1, 0.12)}"/><stop offset=".55" stop-color="${hg1}"/><stop offset="1" stop-color="${hg2}"/></radialGradient>
<radialGradient id="${id}k" cx="40%" cy="36%" r="70%"><stop offset="0" stop-color="${hautH}"/><stop offset=".55" stop-color="${haut}"/><stop offset="1" stop-color="${hautD}"/></radialGradient>
<linearGradient id="${id}hl" x1="0" y1="14" x2="0" y2="62" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".35" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
<linearGradient id="${id}kl" x1="0" y1="72" x2="0" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
<radialGradient id="${id}irl" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="${shade(IRIS[av.a | 0] || '#3a2516', 0.45)}"/><stop offset="1" stop-color="${IRIS[av.a | 0] || '#3a2516'}"/></radialGradient>
<radialGradient id="${id}irr" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="${shade(IRIS[av.a | 0] || '#3a2516', 0.45)}"/><stop offset="1" stop-color="${IRIS[av.a | 0] || '#3a2516'}"/></radialGradient>
<clipPath id="${id}c"><circle cx="50" cy="50" r="50"/></clipPath>
<clipPath id="${id}g"><path d="M32 47c0-14 8-23 18-23s18 9 18 23c0 9-3 16-8 21-3 3-6.5 5-10 5s-7-2-10-5c-5-5-8-12-8-21z"/></clipPath></defs>
<g clip-path="url(#${id}c)"><rect width="100" height="100" fill="url(#${id}h)"/>
<circle cx="50" cy="44" r="34" fill="#fff" opacity=".09"/><circle cx="50" cy="50" r="49" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="6"/>
<g transform="translate(-9 -8) scale(1.18)">
${fr.hinten}${licht(fr.hinten)}
<path d="M42.5 62h15v13c-4.5 3.5-10.5 3.5-15 0z" fill="${hautD}"/><path d="M42.5 66c4 4 11 4 15 0v-4h-15z" fill="${hautS}" opacity=".55"/>
${kleidung}${kleidLicht}
<ellipse cx="31.2" cy="52.5" rx="3.6" ry="5.2" fill="${hautD}"/><path d="M30.4 50.5q1.6-.8 2 2.5" stroke="${hautS}" stroke-width=".9" fill="none"/>
<ellipse cx="68.8" cy="52.5" rx="3.6" ry="5.2" fill="${hautD}"/><path d="M69.6 50.5q-1.6-.8-2 2.5" stroke="${hautS}" stroke-width=".9" fill="none"/>
<path d="M32 47c0-14 8-23 18-23s18 9 18 23c0 9-3 16-8 21-3 3-6.5 5-10 5s-7-2-10-5c-5-5-8-12-8-21z" fill="url(#${id}k)"/>
<g clip-path="url(#${id}g)">
<path d="M60 30c8 6 10 20 6 32-2 6-6 10-10 12 6-8 8-22 4-44z" fill="${hautS}" opacity=".28"/>
<ellipse cx="50" cy="30" rx="20" ry="7" fill="${hautS}" opacity=".22"/>
<ellipse cx="50" cy="74" rx="12" ry="4" fill="${hautS}" opacity=".3"/>
</g>
<ellipse cx="39.5" cy="58" rx="4.4" ry="2.4" fill="#e8806f" opacity="${w ? 0.32 : 0.14}"/><ellipse cx="60.5" cy="58" rx="4.4" ry="2.4" fill="#e8806f" opacity="${w ? 0.32 : 0.14}"/>
${augen}${brauen}
<path d="M50.6 49.5c.4 4 1.6 7 2.9 9.6" stroke="${hautS}" stroke-width="1" fill="none" stroke-linecap="round" opacity=".7"/>
<path d="M46.4 59.4c1.2 1.4 5.9 1.4 7.2 0" stroke="${hautS}" stroke-width="1.1" fill="none" stroke-linecap="round"/>
<ellipse cx="47.8" cy="59.6" rx="1" ry=".6" fill="${hautS}" opacity=".6"/><ellipse cx="52.2" cy="59.6" rx="1" ry=".6" fill="${hautS}" opacity=".6"/>
<path d="M49.4 50.5v6" stroke="#fff" stroke-width="1.1" opacity=".22" stroke-linecap="round"/>
${mund}${bart}${fr.vorne}${licht(fr.vorne)}${brille}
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
