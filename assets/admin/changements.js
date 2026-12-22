import { esc, nomCourt, nice, fds, hm, enrich } from '../model.js';
import { chip } from '../ui.js';

// Lignes « avant → après » des changements d'un import : vérification avant publication, détail d'un import, retour arrière
const TY = { nouveau: ['ixn', 'Nouveau'], conclu: ['ixf', 'Date fixée'], modif: ['ixm', 'Changement'], perdu: ['ixp', 'Disparu'], resultat: ['ixr', 'Résultat'] };
const FL = '<svg viewBox="0 0 16 16" width="13" height="13" role="img" aria-label="devient"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ligne = (ty, x, avant, apres) => `<li><span class="ixt ${TY[ty][0]}">${TY[ty][1]}</span>${chip(x.k, x.team, nomCourt(x.team))}<span class="ixo">${x.home ? 'contre' : 'à'} <b>${esc(x.opp)}</b></span><span class="ixq">${avant ? `<span>${esc(avant)}</span>${FL}` : ''}<b>${esc(apres)}</b></span></li>`;
// « sam. 23/01 à 14:00 · PALAIS DES SPORTS (avant : dim. 24/01 à 10:00) » : ce qu'il y avait, ce qu'il y a
function change(x, ancien) {
  const m = /^(.*?)(?: \(avant : (.*)\))?$/.exec(x.txt), [quand, salle] = m[1].split(' · ');
  return ligne(x.ty, x, x.ty === 'nouveau' ? 'absent' : x.ty === 'conclu' ? 'à fixer' : m[2] || (ancien ? etat(enrich(ancien)) : 'fixé'), quand + (salle && !/palais des sports/i.test(salle) ? ', ' + nice(salle) : ''));
}
export const etat = m => m.dated ? `${fds(m.le)} à ${hm(m.t)}` : m.le ? fds(m.le) : 'semaine ' + m.wk.slice(5);
export const lignesPerdus = l => l.map(m => ligne('perdu', m, etat(m), 'plus dans l\'export')).join('');
// `avant` : matchs du planning actuel, pour écrire l'ancienne date d'un match qui la perd
export const lignes = (items, results = [], avant = []) => items.map(x => change(x, avant.find(m => m.code === x.code))).join('') + results.map(r => ligne('resultat', r, '', r.txt)).join('');
export const nb = (n, mot, pl = mot + 's') => n + ' ' + (n > 1 ? pl : mot);
