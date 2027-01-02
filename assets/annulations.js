// Entraînements annulés (settings.json, clé « annules ») et modification des créneaux (data/entrainements.json).
// Aucun accès au navigateur : testable. Une annulation garde une copie des créneaux visés : elle reste lisible si le créneau change ensuite.
//   annules : [{ le: 'AAAA-MM-JJ', motif, cr: [{ label, team, de, a, s }] }], une entrée par date
import { dow, mins } from './dates.js';
import { crPlat } from './planning.js';

const copie = c => ({ label: c.label, team: c.team, de: c.de, a: c.a, s: c.s });
export const creneauxDu = (ENT, le) => le ? crPlat(ENT).filter(c => c.j === dow(le)) : [];
export const annulationsAVenir = (liste, today) => (liste || []).filter(x => x.le >= today).sort((a, b) => a.le.localeCompare(b.le));
// Remplace l'annulation de cette date (aucun créneau : elle est retirée) ; les dates passées sont retirées au passage
export function annuler(liste, { le, motif = '', cr = [] }, today) {
  const reste = annulationsAVenir(liste, today).filter(x => x.le !== le);
  return annulationsAVenir(cr.length ? [...reste, { le, ...(motif ? { motif } : {}), cr: cr.map(copie) }] : reste, today);
}
// Les créneaux d'une annulation, avec les champs des tuiles ; teams : ceux de ces équipes seulement
export const creneauxAnnules = (a, teams = null) => a.cr.filter(c => !teams || teams.includes(c.team)).map(c => ({ ...c, j: dow(a.le), t0: mins(c.de), t1: mins(c.a), n: '' })).sort((x, y) => x.t0 - y.t0 || x.t1 - y.t1);

export const memeCreneau = (x, c) => x.label === c.label && x.de === c.de && x.s === c.s;
export const creneauAnnule = (annules, le, c) => (annules || []).some(a => a.le === le && a.cr.some(x => memeCreneau(x, c)));
// Entraînements du Palais pris dans une indisponibilité { d, de, a } (sans heure : toute la journée) et pas encore annulés
export function entrainementsTouches(ENT, { d, de, a }, annules = []) {
  return creneauxDu(ENT, d).filter(c => c.s === 'PDS' && (!de || c.t1 > mins(de)) && (!a || c.t0 < mins(a)) && !creneauAnnule(annules, d, c));
}

// Ce qui empêche d'enregistrer un créneau : [titre, explication], ou null
export function erreurCreneau({ j, de, a, s }, salles) {
  if (!(j >= 1 && j <= 6)) return ['Jour manquant.', 'Choisis un jour, du lundi au samedi.'];
  if (!/^\d\d:\d\d$/.test(de || '') || !/^\d\d:\d\d$/.test(a || '')) return ['Horaire incomplet.', 'Donne une heure de début et une heure de fin.'];
  if (mins(a) <= mins(de)) return ['Horaire impossible.', 'La fin doit venir après le début.'];
  if (!salles[s]) return ['Salle inconnue.', 'Choisis une salle dans la liste.'];
  return null;
}
// Nouvelle copie du fichier des entraînements. i : équipe ; k : créneau (null : ajout) ; cr : null pour un retrait
export function majCreneau(ENT, i, k, cr, today) {
  const E = structuredClone(ENT), l = E.equipes[i].cr;
  const propre = cr && { j: cr.j, de: cr.de, a: cr.a, s: cr.s, ...(cr.n ? { n: cr.n } : {}) };
  if (k === null) l.push(propre); else if (propre) l[k] = propre; else l.splice(k, 1);
  l.sort((x, y) => x.j - y.j || x.de.localeCompare(y.de));
  E.maj = today;
  return E;
}
