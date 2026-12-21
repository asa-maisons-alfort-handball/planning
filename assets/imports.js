import { fds, hm, add, monOf } from './dates.js';
import { enrich, aScore } from './rencontres.js';
// Imports Gesthand : différences entre deux imports, message WhatsApp, salles reprises des anciennes listes

/* ---------- Différences entre deux imports ---------- */
export function diff(oldUp, newUp, oldPast, newPast) {
  const O = new Map(oldUp.map(m => [m.code, m])), items = [];
  for (const n of newUp.map(enrich)) {
    if (!n.code) continue; const o = O.get(n.code);
    const when = n.dated ? `${fds(n.le)} à ${hm(n.t)}${n.home ? ' · ' + (n.salle || 'Palais des Sports') : ''}` : '';
    const base = { k: n.k, team: n.team, opp: n.opp, home: n.home, le: n.le || '', code: n.code };
    if (!o) { if (n.dated) items.push({ ty: 'nouveau', ...base, txt: when }); }
    else if (!o.le && n.le) items.push({ ty: 'conclu', ...base, txt: when });
    else if (o.le && (o.le !== n.le || o.h !== n.h)) items.push({ ty: 'modif', ...base, txt: n.dated ? when + ` (avant : ${fds(o.le)} à ${o.h})` : 'date retirée, à reconclure' });
  }
  const P = new Set(oldPast.map(m => m.code)), results = [];
  if (newPast) for (const n of newPast.map(enrich)) if (n.code && !P.has(n.code) && aScore(n)) {
    const a = n.home ? n.scr : n.scv, b = n.home ? n.scv : n.scr;
    results.push({ k: n.k, team: n.team, opp: n.opp, home: n.home, txt: `${a} – ${b}` });
  }
  return { items, results };
}
// Changements de « Mon équipe » : on garde ceux des derniers imports (`cumul`, chacun avec la date `at` de son import), pas seulement ceux du dernier.
// Les fichiers d'avant (sans `cumul`) sont lus comme un seul import. Le message WhatsApp n'utilise pas cette liste (il lit `items`, le dernier import).
const datés = CH => {
  const at0 = CH && CH.at ? CH.at.slice(0, 10) : '';
  return (CH && Array.isArray(CH.cumul) ? CH.cumul : (CH && CH.items) || []).map(c => { const at = c.at || at0; return { ...c, at, le: c.le || dateDuTexte(c.txt, at) }; }).filter(c => c.at);
};
const age = (today, at) => (Date.parse(today) - Date.parse(at)) / 864e5;
// Liste à écrire dans `cumul` après un import : les nouveautés, puis les anciennes de `jours` jours au plus (un match modifié remplace son ancienne information)
export function cumulerChangements(ancien, items, at, jours) {
  const jour = at.slice(0, 10), codes = new Set(items.map(c => c.code).filter(Boolean));
  return [...items.map(c => ({ ...c, at: jour })), ...datés(ancien).filter(c => age(jour, c.at) <= jours && !(c.le && c.le < jour) && !(c.code && codes.has(c.code)))];
}
// À afficher : équipes suivies, import de `jours` jours au plus, match pas encore passé, pas déjà masqué (`lus`) ; le plus récent d'abord
export function changementsRecents(CH, teams, today, jours, lus = []) {
  return datés(CH).filter(c => teams.includes(c.team) && age(today, c.at) <= jours).map(c => ({ ...c, id: [c.at, c.ty, c.team, c.opp, c.code].filter(Boolean).join('|') }))
    .filter(c => !(c.le && c.le < today) && !lus.includes(c.id)).sort((a, b) => b.at.localeCompare(a.at));
}
// Anciens imports sans date au format machine : « sam. 19/12 à 17:00 » → 2026-12-19 (année de l'import, ou la suivante si le mois est plus petit)
function dateDuTexte(txt, at) {
  const m = /(\d{2})\/(\d{2})/.exec(String(txt || '')); if (!m) return '';
  const an = +at.slice(0, 4) + (+m[2] < +at.slice(5, 7) ? 1 : 0);
  return `${an}-${m[2]}-${m[1]}`;
}
export function waText(CH, url) {
  if (!CH || !CH.at) return 'Le message sera prêt après le prochain import.';
  const g = ty => CH.items.filter(x => x.ty === ty), b = a => a.map(x => `• ${x.team} ${x.home ? 'contre' : 'à'} ${x.opp} : ${x.txt}`).join('\n');
  let t = `*Calendrier ASA Handball – mise à jour du ${new Date(CH.at).toLocaleDateString('fr-FR')}*`;
  if (g('conclu').length) t += '\n\n*Nouvelles conclusions*\n' + b(g('conclu'));
  if (g('modif').length) t += '\n\n*Changements*\n' + b(g('modif'));
  if (g('nouveau').length) t += '\n\n*Nouveaux matchs*\n' + b(g('nouveau'));
  if ((CH.results || []).length) t += '\n\n*Résultats*\n' + b(CH.results);
  if (!CH.items.length && !(CH.results || []).length) t += '\n\nPas de changement depuis la dernière mise à jour.';
  return t + '\n\nCalendrier complet et agendas : ' + (url || '');
}
// L'export des rencontres passées n'a pas la salle : on la garde depuis l'ancienne liste des rencontres à venir
export function keepPlaces(oldUp, oldPast, newPast) {
  const src = new Map([...oldPast, ...oldUp].filter(m => m.code && m.salle).map(m => [m.code, m]));
  return newPast.map(m => m.salle || !src.has(m.code) ? m : { ...m, salle: src.get(m.code).salle, adr: src.get(m.code).adr, cp: src.get(m.code).cp, ville: src.get(m.code).ville });
}
// Dates limites de saisie (export Gesthand « EXPORT AGENDA », sans code de match) : un match est reconnu par sa compétition
// (l'export y ajoute la saison), sa journée, le club qui reçoit et le visiteur. `lignes` : [{ comp, j, rec, vis, lim }].
const cle = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
// Rend { code: date limite } pour les matchs à domicile de `up` ; `avant` (déjà connues) est gardé pour les matchs absents du fichier
export function majLimites(avant, lignes, up) {
  const out = {};
  for (const m of up) {
    if (!m.code || !enrich(m).home) continue;
    const dates = new Set(lignes.filter(l => l.lim && cle(l.j) === cle(m.j) && cle(l.rec) === cle(m.rec) && cle(l.vis) === cle(m.vis) && cle(l.comp).startsWith(cle(m.comp))).map(l => l.lim));
    if (dates.size === 1) out[m.code] = [...dates][0];
    else if (avant && avant[m.code]) out[m.code] = avant[m.code];
  }
  return out;
}
// Date limite d'un match à conclure : celle de Gesthand, sinon estimée à 3 semaines avant le samedi de la journée
export function limiteSaisie(m, limites) {
  const lue = limites && limites[m.code];
  return lue ? { d: lue, estimee: false } : { d: add(add(monOf(m.wk), 5), -21), estimee: true };
}
