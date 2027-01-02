import { fds, hm, add, monOf, mn } from './dates.js';
import { enrich, aScore, us, sortTeams } from './rencontres.js';
import { nomCourt, nomLong } from './texte.js';
// Imports Gesthand : différences entre deux imports, message WhatsApp, salles reprises des anciennes listes

/* ---------- Match recréé par Gesthand sous un nouveau code ---------- */
// Même match = même compétition, poule, journée, club qui reçoit et visiteur. Reconnu seulement s'il n'y a qu'un candidat de chaque côté :
// l'ancien code absent du nouvel import, le nouveau absent du planning en ligne. Sinon le match reste compté comme disparu.
// Rend [{ de, vers, m }] (m : le match sous son nouveau code).
export function recodes(avant, apres) {
  const id = m => [m.comp, m.poule, m.j, m.rec, m.vis].every(x => cle(x)) ? [m.comp, m.poule, m.j, m.rec, m.vis].map(cle).join('|') : '';
  const seuls = (l, autre) => {
    const la = new Set([...autre.up, ...autre.past].map(m => m.code)), par = new Map();
    for (const m of [...l.up, ...l.past]) if (m.code && !la.has(m.code) && id(m)) par.set(id(m), (par.get(id(m)) || new Map()).set(m.code, m));
    return par;
  };
  const vieux = seuls(avant, apres), neufs = seuls(apres, avant), out = [];
  for (const [k, l] of neufs) {
    const o = vieux.get(k);
    if (l.size === 1 && o && o.size === 1) out.push({ de: [...o.keys()][0], vers: [...l.keys()][0], m: [...l.values()][0] });
  }
  return out;
}
// Reporte les nouveaux codes partout où l'ancien est gardé (planning, réglages, journal, changements) : valeurs, listes et clés, y compris au milieu d'un texte (« change WAGTVXV … »)
export function recoder(donnees, paires) {
  if (!paires.length) return donnees;
  const M = new Map(paires.map(p => [p.de, p.vers])), neuf = s => s.replace(/[A-Za-z0-9-]+/g, x => M.get(x) || x);
  const passe = v => typeof v === 'string' ? neuf(v) : Array.isArray(v) ? v.map(passe)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [neuf(k), passe(x)])) : v;
  return passe(donnees);
}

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
  const g = ty => CH.items.filter(x => x.ty === ty), b = a => a.map(x => `• ${nomLong(x.team)} ${x.home ? 'contre' : 'à'} ${x.opp} : ${x.txt}`).join('\n');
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

/* ---------- Contrôle d'un import ---------- */
// Matchs du planning en ligne (`avant`) absents de celui qu'on s'apprête à publier (`apres`), à venir comme passés.
// `joues` : sans le fichier « Rencontres passées » (sansPasses), un match déjà joué quitte « à venir » sans arriver nulle part ; ce n'est pas une anomalie de l'export.
export function disparus(avant, apres, TODAY, sansPasses = false) {
  const la = new Set([...apres.up, ...apres.past].map(m => m.code)), vus = new Set(), perdus = [], joues = [];
  for (const [l, aVenir] of [[avant.up, true], [avant.past, false]]) for (const m of l) {
    if (!m.code || la.has(m.code) || vus.has(m.code)) continue;
    vus.add(m.code); (aVenir && sansPasses && m.le && m.le <= TODAY ? joues : perdus).push(enrich(m));
  }
  return { perdus, joues };
}
// Équipes qui perdent des matchs et n'en ont plus aucun à venir dans l'import : signe d'un export filtré
export function equipesVidees(perdus, apres) {
  const la = new Set(apres.up.map(m => enrich(m).team));
  return sortTeams(perdus).map(x => x.team).filter(x => !la.has(x));
}
// Matchs dont le site ne sait pas reconnaître l'équipe : compétition inconnue, ou aucun des deux clubs n'est le nôtre
export const nonReconnus = l => l.map(enrich).filter(m => m.k === 'AUT' || !(us(m.rec) || us(m.vis)));
// Une ligne pour le fil des imports : « Dates fixées : U11B, D1 · Nouveau : U18A »
export function resumeImport(items, results = []) {
  const par = l => { const n = new Map(); for (const { team } of sortTeams(l)) n.set(team, l.filter(x => x.team === team).length); return [...n].map(([e, x]) => nomCourt(e, { seniors: false }) + (x > 1 ? ' (' + x + ')' : '')).join(', '); };
  const bouts = [['conclu', 'Dates fixées'], ['modif', 'Changements'], ['nouveau', 'Nouveaux matchs']].map(([ty, nom]) => [nom, items.filter(x => x.ty === ty)]).concat([['Résultats', results]]);
  return bouts.filter(([, l]) => l.length).map(([nom, l]) => nom + ' : ' + par(l)).join(' · ');
}
// Version du site enregistrée par un import : un des premiers commits qui suivent son heure (marge de deux minutes entre les horloges).
// `commits` : [{ sha, date }] ; à confirmer en lisant le fichier (imports rapprochés, envoi hors ligne qui en regroupe plusieurs).
export function commitsDeImport(commits, at) {
  const t0 = Date.parse(at) - 12e4;
  return commits.filter(c => Date.parse(c.date) >= t0).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 4);
}

/* ---------- Contrôle après saisie : créneau décidé dans l'admin, comparé à ce que Gesthand renvoie ----------
   Un créneau décidé (settings.json, clé `decides`) : { code, le, h, at }. */
export function controleSaisie(decides, { up, past }) {
  const M = new Map([...past, ...up].map(m => [m.code, m]));
  return (decides || []).map(d => {
    const brut = M.get(d.code), m = brut ? enrich(brut) : null;
    const st = !m ? 'absent' : !m.le ? 'attente' : m.le === d.le && mn(m.h) === mn(d.h) ? 'conforme' : 'ecart';
    return { ...d, m, st };
  }).sort((a, b) => (a.le + a.h).localeCompare(b.le + b.h));
}
// Après un import : on oublie les créneaux déjà conformes avant lui (vus une fois) et ceux dont la date est passée
export const decidesAGarder = (decides, avant, TODAY) => controleSaisie(decides, avant).filter(d => d.st !== 'conforme' && d.le >= TODAY).map(({ m, st, ...d }) => d);
