import { RELANCE } from './reglages.js';
import { add, fds, hm, debutSaison } from './dates.js';

/* ---------- demandes en cours : inversions, reports, Juilliottes, mairie (settings.json, clé demandes) ----------
   Une demande : { id, ty, qui, obj, codes: [codes des matchs], was: { code: état du match à la création }, sens, env, rep, rev, rel, st, fin, note }.
   sens « recue » : la demande vient d'eux (absent : envoyée par nous) ; env est alors sa date de réception, rep celle de notre réponse, rev le jour où la revoir.
   Sans réponse, on relance chaque semaine (procédures, 09/12/2026). Le dépôt est public : aucun nom de personne ni adresse personnelle. */
export const DEM_TY = { inversion: 'Inversion', report: 'Report', juilliottes: 'Juilliottes', mairie: 'Mairie', autre: 'Autre' };
export const DEM_ST = { envoyer: 'À envoyer', repondre: 'À répondre', attente: 'En attente', acceptee: 'Acceptée', refusee: 'Refusée', saisie: 'Saisie dans Gesthand', annulee: 'Annulée' };
export const dernierContact = d => [d.env, d.rel].filter(Boolean).sort().pop() || '';
export const recue = d => d.sens === 'recue';
// statuts possibles selon le sens
export const statutsDe = d => Object.keys(DEM_ST).filter(k => k !== (recue(d) ? 'envoyer' : 'repondre'));
// demande reçue, en attente d'eux : on la revoit au jour choisi
export const aRevoir = (d, TODAY) => d.st === 'attente' && recue(d) && !!d.rev && d.rev <= TODAY;
// relance chaque semaine : ce qu'on a envoyé, ou une demande reçue qu'on a nous-mêmes relancée
export const aRelancer = (d, TODAY) => d.st === 'attente' && (!recue(d) || !!d.rel) && !!dernierContact(d) && add(dernierContact(d), RELANCE) <= TODAY;
// une inversion ou un report accepté reste en cours : il reste à le saisir dans Gesthand
export const demEnCours = d => d.st === 'envoyer' || d.st === 'repondre' || d.st === 'attente' || (d.st === 'acceptee' && (d.ty === 'inversion' || d.ty === 'report'));
// Change le statut d'une démarche. Dès qu'elle quitte « À envoyer », elle a une date d'envoi : sans elle, le bilan ne la compterait pas.
export function changerStatut(d, st, TODAY) {
  const n = { ...d, st };
  delete n.avant; // un autre changement de statut : la dernière relance ou réponse ne s'annule plus
  if (st === 'envoyer') { delete n.env; delete n.rel; } else if (!n.env && st !== 'annulee') n.env = TODAY; // annulée avant tout envoi : pas de date d'envoi
  if (st === 'repondre') { delete n.rep; delete n.rel; } else if (d.st === 'repondre' && st !== 'annulee') n.rep = TODAY;
  if (st === 'annulee') delete n.rev;
  if (demEnCours(n)) delete n.fin; else n.fin = TODAY;
  return n;
}
// Relance (act « relance ») ou réponse (« reponse ») notée en un clic : l'état d'avant est gardé dans `avant`, pour annuler une erreur
const AVANT = ['st', 'env', 'rel', 'rep', 'rev', 'fin'];
export function noterContact(d, act, TODAY) {
  let n;
  if (act === 'reponse') n = changerStatut(d, 'attente', TODAY); else { n = { ...d, rel: TODAY }; delete n.rev; }
  // second clic le même jour : on garde l'état d'avant le premier
  const meme = d.avant && d.avant.act === act && d.avant.le === TODAY;
  n.avant = meme ? d.avant : { act, le: TODAY, champs: Object.fromEntries(AVANT.filter(k => k in d).map(k => [k, d[k]])) };
  return n;
}
// pendant sept jours (jusqu'à la relance suivante)
export const annulable = (d, TODAY) => !!d.avant && d.st === 'attente' && add(d.avant.le, RELANCE) > TODAY;
export function annulerContact(d) {
  if (!d.avant) return d;
  const n = { ...d };
  for (const k of [...AVANT, 'avant']) delete n[k];
  return { ...n, ...d.avant.champs };
}
// état d'un match tel que Gesthand le décrit : date et heure (ou semaine), et qui reçoit
export const etatMatch = m => !m ? '' : (m.dated ? m.le + ' ' + hm(m.t) : 'sem. ' + m.wk) + (m.home ? ' dom.' : ' ext.');
export const etatLisible = m => !m ? 'plus dans les matchs à venir' : (m.dated ? fds(m.le) + ' ' + hm(m.t) : 'semaine ' + m.wk.slice(5) + ', non fixé') + (m.home ? ', à domicile' : ', à l\'extérieur');
// matchs de la demande modifiés dans Gesthand depuis sa création (date, heure, ou inversion) : signe que la demande a abouti
export const demChange = (d, UP) => (d.codes || []).filter(c => d.was && c in d.was).map(c => ({ c, m: UP.find(m => m.code === c) || null })).filter(x => etatMatch(x.m) !== d.was[x.c]);
// démarches terminées : gardées jusqu'à la fin de la saison (31 juillet), pour le bilan
export const demGarder = (l, TODAY) => l.filter(d => demEnCours(d) || !d.fin || d.fin >= debutSaison(TODAY));
// Échéance d'une démarche qui peut être notée « Fait » sur l'Accueil : une demande reçue à revoir, ou un match modifié dans Gesthand
// (le site ne voit ni l'appel ni la vérification). Vide : la démarche a son propre bouton (envoyer, répondre, relancer).
export function sigDemarche(d, UP, TODAY) {
  if (d.st === 'envoyer' || d.st === 'repondre' || aRelancer(d, TODAY)) return '';
  if (aRevoir(d, TODAY)) return 'revoir ' + d.rev;
  const ch = demChange(d, UP);
  return ch.length ? 'change ' + ch.map(x => x.c + ' ' + etatMatch(x.m)).join(' ; ') : '';
}
