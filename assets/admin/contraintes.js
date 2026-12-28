// Disponibilités, volet « Coachs » : les contraintes des entraîneurs (reglages.js) mises en phrases. Sans accès à la page.
import { CONTRAINTES, COACHS_JOUEURS, nomCourt, deEquipe } from '../model.js';
import { coachsDe } from './messages.js';

const duree = m => Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 : '');
const marge = (avant, apres) => [avant ? duree(avant) + ' avant' : '', apres ? duree(apres) + ' après' : ''].filter(Boolean).join(' et ');

export const contraintes = (ENT, L = CONTRAINTES) => L.map(c => {
  const equipe = nomCourt(c.team, { seniors: false }), de = deEquipe(equipe);
  const base = { equipe, coachs: coachsDe(ENT, c.team).join(', '), consulter: COACHS_JOUEURS.includes(c.team) };
  if (c.type !== 'eviter') return { ...base, court: 'préfère le ' + c.libelle, phrase: `Les matchs à domicile ${de} sont proposés de préférence le ${c.libelle}.` };
  const autre = nomCourt(c.avec, { seniors: false }), dom = marge(c.avant, c.apres), ext = marge(c.avantExt, c.apresExt);
  return { ...base, court: 'joue en ' + autre, phrase: `Pas de match à domicile ${de} en même temps qu'un match ${deEquipe(autre)}${dom ? ', avec une marge de ' + dom : ''}. `
    + (ext ? `Pour un déplacement ${deEquipe(autre)}, la marge est de ${ext}.` : `Un déplacement ${deEquipe(autre)} bloque toute la journée.`) };
});
