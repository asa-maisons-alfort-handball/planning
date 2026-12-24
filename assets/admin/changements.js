import { esc, nomCourt, nice, fd, hm, enrich } from '../model.js';
import { ligneChange } from './socle.js';

// Changements d'un import (« avant → après ») : vérification avant publication, fiche d'un import, retour arrière

// Les textes enregistrés disent « sam. 23/01 à 14:00 » : l'admin écrit « sam. 23 janv. · 14:00 ». `ref` : une date (AAAA-MM-JJ) proche, pour l'année.
export function joli(txt, ref) {
  if (!ref) return txt;
  return String(txt).replace(/[a-z]{3}\. (\d{2})\/(\d{2})/g, (t, j, m) => { const e = +m - +ref.slice(5, 7), a = +ref.slice(0, 4) + (e > 6 ? -1 : e < -6 ? 1 : 0); return fd(`${a}-${m}-${j}`); }).replace(/ à (?=\d{2}:)/g, ' · ');
}
export const etat = m => m.dated ? `${fd(m.le)} · ${hm(m.t)}` : m.le ? fd(m.le) : 'semaine ' + m.wk.slice(5);

function change(x, ancien) {
  const c = (avant, apres) => ({ x, ty: x.ty, avant, apres });
  const vieux = ancien ? etat(enrich(ancien)) : '';
  if (/^date retirée/.test(x.txt)) return c(vieux, 'sans date');
  const m = /^(.*?)(?: \(avant : (.*)\))?$/.exec(x.txt), [quand, salle] = m[1].split(' · '), ref = x.le || (ancien && ancien.le);
  const apres = joli(quand, ref) + (salle && !/palais des sports/i.test(salle) ? ', ' + nice(salle) : '');
  return c(x.ty === 'nouveau' ? 'nouveau match' : x.ty === 'conclu' ? 'sans date' : m[2] ? joli(m[2], ref) : vieux || 'fixé', apres);
}
// `avant` : matchs du planning actuel, pour écrire l'ancienne date d'un match qui la perd
export const changements = (items, results = [], avant = []) => items.map(x => change(x, avant.find(m => m.code === x.code))).concat(results.map(x => ({ x, ty: 'resultat', avant: 'résultat', apres: x.txt })));
export const perdusEn = (l, apres = 'plus dans l\'export') => l.map(x => ({ x, ty: 'perdu', avant: etat(x), apres }));
// en lignes (onglet Importer)
export const rangees = l => l.map(c => ligneChange(c.x, { avant: c.avant, apres: c.apres, niveau: c.ty === 'perdu' ? 'urgent' : '' })).join('');
// en phrases (dans une fiche)
export const phrases = l => l.length ? `<ul class="a-phr">${l.map(({ x, ty, avant, apres }) => {
  const quand = ty === 'resultat' || ty === 'conclu' ? apres : ty === 'nouveau' ? 'nouveau match, ' + apres : [avant, apres].filter(Boolean).join(' → ');
  return `<li>${esc(`${nomCourt(x.team, { seniors: false })} ${x.home ? 'contre' : 'à'} ${x.opp} : ${quand}`)}</li>`;
}).join('')}</ul>` : '';
export const nb = (n, mot, pl = mot + 's') => n + ' ' + (n > 1 ? pl : mot);
