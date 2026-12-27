// Dates (chaînes AAAA-MM-JJ, calculs en UTC), heures (minutes depuis minuit), semaines et saisons

export const pad = n => String(n).padStart(2, '0');
export const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const S = d => d.toISOString().slice(0, 10);
export const add = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return S(d); };
export const dow = s => D(s).getUTCDay();
export const today = () => { const n = new Date(); return n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate()); };
export const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
export const wkOf = s => { const d = D(s); const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day); const y = d.getUTCFullYear(); return y + '-' + pad(Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)); };
export const monOf = k => { const [y, w] = k.split('-').map(Number); const j = new Date(Date.UTC(y, 0, 4)); const day = j.getUTCDay() || 7; j.setUTCDate(j.getUTCDate() - (day - 1) + (w - 1) * 7); return S(j); };
export const normWk = s => { const m = String(s || '').match(/(\d{4})\D+(\d{1,2})/); return m ? m[1] + '-' + pad(+m[2]) : ''; };
export const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
export const maj = s => s[0].toUpperCase() + s.slice(1); // première lettre en majuscule
export const JOURS_C = JOURS.map(maj); // « Sam. »
export const JOURS_L = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const fd = s => { const d = D(s); return JOURS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; };
export const fdl = s => { const d = D(s); return JOURS_L[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; };
// « Samedi 16 janv. »
export const fdc = s => { const d = D(s), j = JOURS_L[d.getUTCDay()]; return maj(j) + ' ' + d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; };
export const fds = s => { const d = D(s); return JOURS[d.getUTCDay()] + ' ' + pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1); };
export const mn = h => { const m = String(h || '').match(/(\d{1,2})[:h](\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
// « 14:30 » -> 870 (minutes) ; « 14 » -> 840
export const mins = s => { const [h, mi] = String(s).split(':').map(Number); return h * 60 + (mi || 0); };
export const hm = t => pad(Math.floor(t / 60)) + ':' + pad(t % 60);
// Date du week-end en grand, numéro de semaine en petit : « 16-17 janv. » et « sem. 2 »
const dn = d => d === 1 ? '1er' : String(d);
export function wkLabel(k) {
  const sat = add(monOf(k), 5), a = D(sat), b = D(add(sat, 1));
  const big = a.getUTCMonth() === b.getUTCMonth() ? `${dn(a.getUTCDate())}-${dn(b.getUTCDate())} ${MOIS[a.getUTCMonth()]}` : `${dn(a.getUTCDate())} ${MOIS[a.getUTCMonth()]} – ${dn(b.getUTCDate())} ${MOIS[b.getUTCMonth()]}`;
  return { big, small: 'sem. ' + +k.slice(5), sat, sun: add(sat, 1) };
}
export const fh = t => Math.floor(t / 60) + 'h' + (t % 60 ? pad(t % 60) : '');
// Une saison va du 1er août au 31 juillet : « 2026-2027 »
export const saisonDe = d => { const a = +d.slice(0, 4) - (+d.slice(5, 7) >= 8 ? 0 : 1); return a + '-' + (a + 1); };
export const debutSaison = d => saisonDe(d).slice(0, 4) + '-08-01';
