import { CONTRAINTES, ENCHAINEMENT, REPORT_DELAI, add, dow, monOf, wkOf, wkLabel, fds, hm, nomCourt, ecartHabituel } from '../model.js';
import { congeDe } from './lundi.js';
import { coachsDe, dateLongue, jourMois } from './messages.js';
// Trouver une date de report : calculs et texte, sans accès à la page (testés dans tests/planifier.test.mjs).

const POIDS = { equipe: 1000, palais: 500, coach: 100, conge: 50 };
const nom = team => nomCourt(team, { seniors: false });
const quand = o => o.dated ? fds(o.le) + ' ' + hm(o.t) : 'pas encore fixé';
const lieu = o => nom(o.team) + (o.home ? ' contre ' : ' à ') + o.opp;

/* Week-ends possibles pour rejouer `m`, du meilleur au moins bon. AN : résultat d'analyse (planning.js).
   Une ligne : { wk, sat, big, meme (même semaine officielle), equipe, coach, conge, palais ('ok' | 'sv' | 'non' ; palais : null à l'extérieur), creneau, notes, rang }.
   Le calendrier et la salle du club adverse ne sont pas connus : c'est à lui de confirmer. */
export function datesReport(m, { UP, AN, ENT, conges, today, delai = REPORT_DELAI }) {
  const noms = coachsDe(ENT, m.team), joue = CONTRAINTES.filter(c => c.team === m.team && c.type === 'eviter').map(c => c.avec);
  const entraine = ((ENT && ENT.equipes) || []).filter(e => e.team && e.team !== m.team && (e.coachs || []).some(n => noms.includes(n))).map(e => e.team);
  const des = add(today, delai), fin = UP.map(o => o.wk).filter(Boolean).sort().pop() || m.wk, out = [];
  for (let sat = add(monOf(wkOf(des)), 5); sat <= add(monOf(fin), 5); sat = add(sat, 7)) {
    const wk = wkOf(sat), meme = wk === m.wk;
    if (meme && !(m.home && m.dated)) continue; // sa semaine d'origine : seulement l'autre jour, pour un match à domicile déjà fixé
    const jours = [sat, add(sat, 1)].filter(d => d >= des && d !== m.le); if (!jours.length) continue;
    const L = UP.filter(o => o.code !== m.code && (o.dated ? o.le === sat || o.le === add(sat, 1) : o.wk === wk)), notes = [];
    const x = { wk, sat, big: wkLabel(wk).big, meme, equipe: 'ok', coach: 'ok', conge: 'ok', palais: null, creneau: null, notes };
    const siens = L.filter(o => o.team === m.team);
    if (siens.length) { x.equipe = 'non'; notes.push(nom(m.team) + ' joue déjà : ' + siens.map(o => (o.home ? 'contre ' : 'à ') + o.opp + ', ' + quand(o)).join(' ; ')); }
    const coach = L.filter(o => joue.includes(o.team) || entraine.includes(o.team)), flous = coach.filter(o => !o.dated), fixes = coach.filter(o => o.dated);
    const dit = l => l.map(o => (joue.includes(o.team) ? 'l\'entraîneur joue avec ' : 'l\'entraîneur est avec ') + lieu(o) + ', ' + quand(o)).join(' ; ');
    if (m.home) {
      const tous = AN.libres(m, jours);
      const compatibles = tous.filter(c => !fixes.some(o => { if (!entraine.includes(o.team) || o.le !== c.d) return false; const mg = o.home ? ENCHAINEMENT.dom : ENCHAINEMENT.ext; return c.t < o.t + o.dur + mg && c.t + c.dur > o.t - mg; }));
      x.palais = tous.length ? 'ok' : 'non';
      x.creneau = [...compatibles].sort((a, b) => a.sv.length - b.sv.length || (a.d === b.d ? ecartHabituel(m.k, a.d, a.t) - ecartHabituel(m.k, b.d, b.t) : 0))[0] || null;
      if (!tous.length) notes.push('aucun créneau libre au Palais des Sports');
      else if (!compatibles.length) x.coach = 'non';
      if (x.creneau) notes.push(...x.creneau.sv);
    } else {
      const pris = new Set(fixes.map(o => o.le));
      if (jours.every(d => pris.has(d))) x.coach = 'non'; else if (pris.size) { x.coach = 'sv'; notes.push('possible le ' + (dow(jours.find(d => !pris.has(d))) ? 'samedi' : 'dimanche')); }
    }
    if (x.coach === 'ok' && flous.length) x.coach = 'sv';
    if (x.coach !== 'ok') notes.push(dit(x.coach === 'sv' && m.home ? flous : coach));
    const c = congeDe(jours, conges);
    if (c) { x.conge = c.pont ? 'sv' : 'non'; notes.push((c.pont ? 'pont : ' : '') + c.c.m); }
    x.rang = Object.entries(POIDS).reduce((n, [k, p]) => n + (x[k] === 'non' ? p : x[k] === 'sv' ? p / 5 : 0), 0);
    x.ecart = Math.abs(Date.parse(sat) - Date.parse(add(monOf(m.wk), 5)));
    out.push(x);
  }
  return out.sort((a, b) => a.rang - b.rang || a.ecart - b.ecart || a.sat.localeCompare(b.sat));
}
// Rien ne s'y oppose de notre côté (« à vérifier » accepté)
export const possible = x => [x.equipe, x.coach, x.conge, x.palais].every(v => v !== 'non');

/* ---------- Mail au club adverse ---------- */
// « des 27 et 28 février », « des 31 janvier et 1er février »
function weekendLong(sat) {
  const [a, b] = [sat, add(sat, 1)].map(jourMois), [ja, ma] = a.split(' '), mb = b.split(' ')[1];
  return 'des ' + (ma === mb ? ja : a) + ' et ' + b;
}
export function mailReport(m, lignes) {
  const prevu = m.dated ? 'le ' + dateLongue(m.le) + ' à ' + hm(m.t) : 'le week-end ' + weekendLong(add(monOf(m.wk), 5));
  const l = [...lignes].sort((a, b) => a.sat.localeCompare(b.sat)).map(x => '• ' + (x.creneau ? dateLongue(x.creneau.d) + ' à ' + hm(x.creneau.t) : 'week-end ' + weekendLong(x.sat)));
  return `Objet : Report de match : ${m.comp}, ${m.poule} - Rencontre ${m.home ? 'ASA / ' + m.opp : m.opp + ' / ASA'} (N° rencontre Gesthand ${m.code})\n\nBonjour,\n\n`
    + `${m.home ? 'Nous devons vous recevoir' : 'Nous devons jouer chez vous'} ${prevu}. Cette rencontre étant à reporter, voici les dates possibles de notre côté${m.home ? ', au Palais des Sports de Maisons-Alfort' : ''} :\n\n${l.join('\n')}\n\n`
    + `Laquelle vous conviendrait ? Si aucune n'est possible, merci de nous proposer d'autres dates. `
    + (m.home ? 'Une fois la date convenue, nous la saisirons dans Gesthand.' : 'Une fois la date convenue, il vous restera à la saisir dans Gesthand.')
    + '\n\nCordialement\nASA MAISONS-ALFORT HANDBALL';
}
