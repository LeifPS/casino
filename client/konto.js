// Kontostand und Profil im Browser, mit Benachrichtigung bei Änderungen
import { api } from './api.js';

export const konto = { ich: null, hoerer: new Set() };
export function beiAenderung(f) { konto.hoerer.add(f); return () => konto.hoerer.delete(f); }
function melden() { for (const f of konto.hoerer) { try { f(konto.ich); } catch (e) { console.error(e); } } }

export async function laden() { konto.ich = await api('GET', '/api/ich'); melden(); return konto.ich; }
export function setzen(teil) { if (!konto.ich) return; Object.assign(konto.ich, teil); melden(); }
export function chipsSetzen(n) { if (konto.ich && typeof n === 'number') { konto.ich.chips = n; melden(); } }

// Zähler für rote Punkte (offene Belohnungen)
export function offen(ich = konto.ich) {
  if (!ich) return { missionen: 0, erfolge: 0, bonus: false, gratis: false };
  const m = ich.missionen.liste.filter((x) => !x.ab && x.stand >= x.ziel).length + (ich.missionen.liste.every((x) => x.ab) && !ich.missionen.alle ? 1 : 0);
  const e = ich.erfolge.filter((x) => x.erreicht && !x.abgeholt).length;
  return { missionen: m, erfolge: e, bonus: ich.bonus.verfuegbar, gratis: ich.gratis.ab * 1000 <= Date.now() + serverVersatz(), turnier: !!ich.turnier.preis };
}
let versatz = 0;
export function serverVersatz() { return versatz; }
export function zeitAbgleich(serverMs) { versatz = serverMs - Date.now(); }
export function serverJetzt() { return Date.now() + versatz; }
