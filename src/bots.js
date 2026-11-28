// Mitspieler, die das Casino belebt halten: Namen, Aussehen, Persönlichkeit und Chat
import { zufall, zufallInt } from './spiele/karten.js';

const NAMEN = [
  'Samot', 'Noah', 'Baltar', 'Lena_K', 'MaxPower', 'Jonas', 'Mia', 'Kevin88', 'Sandra', 'Timo', 'Elif', 'Luca', 'Hannah', 'Deniz', 'Paul',
  'Sophie', 'Ben', 'Emre', 'Lina', 'Felix', 'Marie', 'Tobi', 'Anna', 'Leon', 'Julia', 'Niklas', 'Laura', 'Finn', 'Sarah', 'Jan', 'Lea',
  'Murat', 'Vanessa', 'Dominik', 'Jessi', 'Patrick', 'Nina', 'Marco', 'Chris', 'Melanie', 'Sven', 'Katja', 'Alex', 'Yusuf', 'Carina',
  'Rico', 'Olga', 'Dimitri', 'Pia', 'Mehmet', 'Steffi', 'Robin', 'Ayla', 'Marvin', 'Jana', 'Oliver', 'Tanja', 'Kai', 'Selin', 'Andre',
  'Bastian', 'Nele', 'Fabian', 'Ilka', 'Henrik', 'Merve', 'Lukas', 'Svenja', 'Jannik', 'Mira', 'Daniel', 'Zoe', 'Erik', 'Amelie',
  'pokerface91', 'AceHunter', 'luckyLuke', 'royalflush', 'chipleader', 'DerZocker', 'nightowl', 'Kartenhai', 'BigBlind', 'allinAndi',
  'river_rat', 'Glückspilz', 'casinoQueen', 'MrBlack', 'Dealer_Dan', 'Kreuzbube', 'herzdame', 'xXSniperXx', 'Gamer_Tom', 'Mausi',
  'Tiger77', 'Falke', 'Bär', 'Wolfi', 'Spatz', 'kleinerKönig', 'Bluffmaster', 'TheRock', 'Sonnenschein', 'Moneyboy', 'Jackpot_Jo',
  'Ivan', 'Pavel', 'Marta', 'Giulia', 'Matteo', 'Sofia', 'Lucas', 'Emma', 'Liam', 'Olivia', 'Mateo', 'Chloe', 'Hugo', 'Ines', 'Rafael'
];

export function zufallAvatar(rnd = zufall) {
  const i = (n) => Math.floor(rnd() * n);
  const w = rnd() < 0.42;
  return {
    g: w ? 'w' : 'm', h: i(6), f: w ? i(6) : i(6), hf: i(7), a: i(4), b: w ? 0 : (rnd() < 0.35 ? 1 + i(3) : 0),
    k: i(4), kf: i(10), br: rnd() < 0.22 ? 1 + i(2) : 0, hg: i(8)
  };
}

function seedRnd(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Spielstile wie bei echten Spielern (locker = wie oft mitspielen, aggro = erhöhen statt mitgehen,
// risiko = wie viel vom eigenen Geld eingesetzt wird, fehler = wie oft unsauber gespielt wird)
export const STILE = {
  fels:     { locker: 0.18, aggro: 0.28, bluff: 0.04, risiko: 0.22, fehler: 0.03, ruhe: 0.9 }, // spielt wenig und sicher
  solide:   { locker: 0.32, aggro: 0.62, bluff: 0.22, risiko: 0.45, fehler: 0.04, ruhe: 0.75 }, // tight-aggressiv
  zocker:   { locker: 0.66, aggro: 0.74, bluff: 0.42, risiko: 0.78, fehler: 0.08, ruhe: 0.45 }, // loose-aggressiv
  rufer:    { locker: 0.72, aggro: 0.18, bluff: 0.06, risiko: 0.55, fehler: 0.12, ruhe: 0.6 },  // geht fast immer mit
  wild:     { locker: 0.86, aggro: 0.94, bluff: 0.62, risiko: 0.95, fehler: 0.1, ruhe: 0.25 },  // Maniac
  anfaenger:{ locker: 0.58, aggro: 0.34, bluff: 0.14, risiko: 0.6, fehler: 0.22, ruhe: 0.5 }
};
const STIL_GEWICHT = [['fels', 18], ['solide', 26], ['zocker', 16], ['rufer', 16], ['wild', 7], ['anfaenger', 17]];

// Feste Bot-Persönlichkeiten: jeder Name hat immer dasselbe Aussehen und denselben Stil (auch in den Ranglisten)
export const BOTS = NAMEN.map((name, idx) => {
  const r = seedRnd(1000 + idx * 7919);
  const reich = Math.pow(r(), 2.2);
  let w = r() * 100, stil = 'solide';
  for (const [n, g] of STIL_GEWICHT) { if ((w -= g) < 0) { stil = n; break; } }
  const b = STILE[stil], j = (x, d) => Math.max(0.02, Math.min(0.98, x + (r() - 0.5) * d));
  return {
    id: -(idx + 1), name, av: zufallAvatar(r),
    level: 3 + Math.floor(reich * 60 + r() * 8),
    basisChips: Math.round((20000 + reich * 60000000) / 1000) * 1000,
    pers: { stil, locker: j(b.locker, 0.14), aggro: j(b.aggro, 0.16), bluff: j(b.bluff, 0.12), risiko: j(b.risiko, 0.16), fehler: j(b.fehler, 0.06), ruhe: j(b.ruhe, 0.2),
      gespraechig: r(), tempo: 0.6 + r() * 0.9, tilt: 0 },
    land: ['de', 'de', 'de', 'de', 'at', 'ch', 'tr', 'pl', 'it', 'nl', 'es', 'fr'][Math.floor(r() * 12)]
  };
});
// Kopie pro Sitzung, damit Stimmung (Tilt) nicht alle Tische teilt
export function persKopie(b) { return { ...b.pers, tilt: 0 }; }

// "Schöne" Chipbeträge wie echte Spieler sie setzen (1, 2, 2,5, 5 × Zehnerpotenz), nie unter min oder über max
export function schoenerBetrag(x, min, max) {
  x = Math.max(min, Math.min(max, x));
  const e = Math.pow(10, Math.floor(Math.log10(x)));
  const stufen = [1, 2, 2.5, 5, 10].map((f) => f * e);
  let best = stufen[0];
  for (const s of stufen) if (Math.abs(s - x) < Math.abs(best - x)) best = s;
  return Math.max(min, Math.min(max, Math.round(best / min) * min || min));
}
// Log-gleichverteilte Zufallszahl zwischen a und b (viele kleine, einige große Werte)
export function logZufall(a, b) { return Math.exp(Math.log(a) + zufall() * (Math.log(b) - Math.log(a))); }
export function botNachId(id) { return BOTS[-id - 1]; }

export function freierBot(belegt, minChips = 0) {
  const kand = BOTS.filter((b) => !belegt.has(b.id) && b.basisChips >= minChips * 3);
  const pool = kand.length ? kand : BOTS.filter((b) => !belegt.has(b.id));
  return pool[zufallInt(pool.length)];
}

// Ranglisten: Bots wachsen über die Woche leicht, damit die Liste lebendig wirkt
export function botRangliste(art, wocheSeed, jetzt) {
  const wochenFortschritt = ((jetzt / 1000) % 604800) / 604800;
  return BOTS.map((b, i) => {
    const r = seedRnd(wocheSeed * 131 + i);
    if (art === 'chips') return { name: b.name, av: b.av, wert: Math.round(b.basisChips * (0.7 + r() * 0.6) / 100) * 100, level: b.level, bot: true };
    if (art === 'level') return { name: b.name, av: b.av, wert: b.level, bot: true };
    // Turnier: nur ein Teil der Bots spielt diese Woche mit
    if (r() > 0.55) return null;
    const t = Math.round(Math.pow(r(), 3) * 900000 * (0.15 + wochenFortschritt) / 100) * 100;
    return { name: b.name, av: b.av, wert: t, level: b.level, bot: true };
  }).filter(Boolean);
}

/* ---------- Chat ---------- */
const SAETZE = {
  hallo: ['hi', 'hallo', 'servus', 'moin', 'hey', 'na', 'hi zusammen', 'n abend', 'gl all', 'viel glück euch', 'hallöchen', 'moinsen'],
  tschuess: ['bye', 'tschau', 'muss los', 'bin weg', 'gn8', 'ciao', 'bis später', 'reicht für heute'],
  grossGewinn: ['nh', 'nice hand', 'wow', 'glückwunsch', 'gg', 'krass', 'nicht schlecht', 'whoa', 'respekt', 'stark', 'gönn dir', 'ui'],
  verloren: ['mist', 'nein...', 'wie immer', 'unglaublich', 'ernsthaft?', 'pech', 'war ja klar', 'argh', 'na super', 'das gibts doch nicht', 'neeein'],
  gewonnen: ['jaaa', 'yes', 'endlich', 'läuft', 'haha', 'nimm das', 'so muss das', 'danke danke', ':)', 'yesss'],
  blackjack: ['bj!', 'blackjack baby', 'perfekt', '21!!', 'na also'],
  croupierBust: ['dealer bust :)', 'danke dealer', 'yes dealer drüber', 'schön'],
  plein: ['volltreffer!', 'JAAA die zahl', 'hab ich doch gesagt', 'wusste es'],
  allin: ['all in', 'alles oder nichts', 'ich bin drin', 'yolo'],
  smalltalk: ['wo kommt ihr her?', 'heute läufts nicht', 'dealer ist heute gnädig', 'noch eine runde dann schluss', 'wie lange spielt ihr schon?',
    'die karten hassen mich', 'kaffee holen brb', 're', 'endlich wochenende', 'wer gewinnt heute?', 'lol', 'hmm', 'gute runde hier',
    'der tisch ist heiß', 'auf geht\'s', 'jetzt aber', 'ich spür das', 'kommt schon'],
  antwortHallo: ['hi', 'hey', 'moin', 'hallo', 'servus', 'na du', 'willkommen', 'hi :)'],
  antwortFrage: ['keine ahnung', 'vielleicht', 'jo', 'joa', 'kp', 'eher nicht', 'mal sehen', 'klar', 'haha ja'],
  antwortLob: ['danke', 'thx', 'danke dir', 'merci', ':)', 'glück gehabt'],
};
export function satz(art) { const l = SAETZE[art]; return l ? l[zufallInt(l.length)] : null; }
// Ab und zu Kleinschreibung/Tippfehler wie echte Spieler
export function natuerlich(t) {
  if (!t) return t;
  if (zufall() < 0.15) t = t.toUpperCase();
  if (zufall() < 0.1) t += t.endsWith('!') ? '' : '!';
  if (zufall() < 0.08 && t.length > 4) { const i = 1 + zufallInt(t.length - 2); t = t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2); }
  return t;
}
// Antwort auf eine Chatnachricht eines Menschen (nur manchmal)
export function antwortAuf(text) {
  const t = text.toLowerCase();
  if (/\b(hi|hallo|hey|moin|servus|na)\b/.test(t)) return zufall() < 0.6 ? satz('antwortHallo') : null;
  if (/\b(nh|gg|glückwunsch|nice|gut gespielt)\b/.test(t)) return zufall() < 0.55 ? satz('antwortLob') : null;
  if (t.includes('?')) return zufall() < 0.45 ? satz('antwortFrage') : null;
  if (/\b(bot|bots|ki|computer)\b/.test(t)) return zufall() < 0.5 ? ['bot? ich?', 'haha nein', 'was?', 'lol', 'wer ist hier bot'][zufallInt(5)] : null;
  return zufall() < 0.12 ? satz('smalltalk') : null;
}
