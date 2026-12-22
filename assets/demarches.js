import { RELANCE } from './reglages.js';
import { add, fds, hm, debutSaison } from './dates.js';

/* ---------- demandes en cours : inversions, reports, Juilliottes, mairie (settings.json, clé demandes) ----------
   Une demande : { id, ty, qui, obj, codes: [codes des matchs], was: { code: état du match à la création }, env, rel, st, fin, note }.
   Sans réponse, on relance chaque semaine (procédures, 09/12/2026). Le dépôt est public : aucun nom de personne ni adresse personnelle. */
export const DEM_TY = { inversion: 'Inversion', report: 'Report', juilliottes: 'Juilliottes', mairie: 'Mairie', autre: 'Autre' };
export const DEM_ST = { envoyer: 'À envoyer', attente: 'En attente', acceptee: 'Acceptée', refusee: 'Refusée', saisie: 'Saisie dans Gesthand' };
export const dernierContact = d => [d.env, d.rel].filter(Boolean).sort().pop() || '';
export const aRelancer = (d, TODAY) => d.st === 'attente' && !!dernierContact(d) && add(dernierContact(d), RELANCE) <= TODAY;
// une inversion ou un report accepté reste en cours : il reste à le saisir dans Gesthand
export const demEnCours = d => d.st === 'envoyer' || d.st === 'attente' || (d.st === 'acceptee' && (d.ty === 'inversion' || d.ty === 'report'));
// Change le statut d'une démarche. Dès qu'elle quitte « À envoyer », elle a une date d'envoi : sans elle, le bilan ne la compterait pas.
export function changerStatut(d, st, TODAY) {
  const n = { ...d, st };
  if (st === 'envoyer') { delete n.env; delete n.rel; } else if (!n.env) n.env = TODAY;
  if (demEnCours(n)) delete n.fin; else n.fin = TODAY;
  return n;
}
// état d'un match tel que Gesthand le décrit : date et heure (ou semaine), et qui reçoit
export const etatMatch = m => !m ? '' : (m.dated ? m.le + ' ' + hm(m.t) : 'sem. ' + m.wk) + (m.home ? ' dom.' : ' ext.');
export const etatLisible = m => !m ? 'plus dans les matchs à venir' : (m.dated ? fds(m.le) + ' ' + hm(m.t) : 'semaine ' + m.wk.slice(5) + ', non fixé') + (m.home ? ', à domicile' : ', à l\'extérieur');
// matchs de la demande modifiés dans Gesthand depuis sa création (date, heure, ou inversion) : signe que la demande a abouti
export const demChange = (d, UP) => (d.codes || []).filter(c => d.was && c in d.was).map(c => ({ c, m: UP.find(m => m.code === c) || null })).filter(x => etatMatch(x.m) !== d.was[x.c]);
// démarches terminées : gardées jusqu'à la fin de la saison (31 juillet), pour le bilan
export const demGarder = (l, TODAY) => l.filter(d => demEnCours(d) || !d.fin || d.fin >= debutSaison(TODAY));
