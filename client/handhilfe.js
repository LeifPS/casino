// Eigene Hand verstehen: beste 5 aus bis zu 7 Karten, welche Karten dazu beitragen und ein verständlicher Name
import { bewerte, kategorie } from '../src/spiele/poker.js';

const EINZ = ['Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Bube', 'Dame', 'König', 'Ass'];
const MEHR = ['Zweien', 'Dreien', 'Vieren', 'Fünfen', 'Sechsen', 'Siebenen', 'Achten', 'Neunen', 'Zehnen', 'Buben', 'Damen', 'Könige', 'Asse'];
const rang = (k) => k % 13;

function kombis(n, k) {
  const r = [], c = [];
  (function weiter(s) { if (c.length === k) { r.push(c.slice()); return; } for (let i = s; i < n; i++) { c.push(i); weiter(i + 1); c.pop(); } })(0);
  return r;
}
// höchste Karte einer Straße (Rad A-2-3-4-5 endet bei der Fünf)
function strassenHoch(ranks) {
  const s = [...new Set(ranks)].sort((a, b) => a - b);
  if (s.includes(12) && s.includes(0) && s.includes(3)) return s.includes(4) ? 4 : 3;
  return s[s.length - 1];
}

// karten: alle bekannten Karten (eigene zuerst, dann Board). Ergebnis: { name, idx: Indizes der beitragenden Karten }
export function handAnalyse(karten) {
  karten = karten.filter((k) => k >= 0);
  if (karten.length < 2) return null;
  let idx = karten.map((_, i) => i);
  if (karten.length > 5) {
    let best = -1;
    for (const c of kombis(karten.length, 5)) { const w = bewerte(c.map((i) => karten[i])); if (w > best) { best = w; idx = c; } }
  }
  const auswahl = idx.map((i) => karten[i]);
  const anz = {}; for (const k of auswahl) anz[rang(k)] = (anz[rang(k)] || 0) + 1;
  const mit = (n) => idx.filter((i) => anz[rang(karten[i])] === n);
  const raenge = (n) => [...new Set(mit(n).map((i) => rang(karten[i])))].sort((a, b) => b - a);
  const kat = auswahl.length === 5 ? kategorie(bewerte(auswahl)) : (Object.values(anz).includes(2) ? 1 : 0);
  switch (kat) {
    case 1: return { name: 'Paar ' + MEHR[raenge(2)[0]], idx: mit(2) };
    case 2: { const r = raenge(2); return { name: 'Zwei Paare: ' + MEHR[r[0]] + ' und ' + MEHR[r[1]], idx: mit(2) }; }
    case 3: return { name: 'Drilling ' + MEHR[raenge(3)[0]], idx: mit(3) };
    case 4: return { name: 'Straße bis ' + EINZ[strassenHoch(auswahl.map(rang))], idx };
    case 5: return { name: 'Flush, ' + EINZ[Math.max(...auswahl.map(rang))] + ' hoch', idx };
    case 6: return { name: 'Full House: ' + MEHR[raenge(3)[0]] + ' und ' + MEHR[raenge(2)[0]], idx };
    case 7: return { name: 'Vierling ' + MEHR[raenge(4)[0]], idx: mit(4) };
    case 8: { const h = strassenHoch(auswahl.map(rang)); return { name: h === 12 ? 'Royal Flush' : 'Straight Flush bis ' + EINZ[h], idx }; }
    default: {
      // höchste Karte
      let hi = idx[0]; for (const i of idx) if (rang(karten[i]) > rang(karten[hi])) hi = i;
      return { name: 'Höchste Karte: ' + EINZ[rang(karten[hi])], idx: [hi] };
    }
  }
}
