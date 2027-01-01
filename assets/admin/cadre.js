// Cadre de l'admin : pastilles du menu et de la barre du bas, titre de la page et sa phrase d'état, dernier import.
import { sauvegardeEnRetard } from '../model.js';
import { $, TODAY, S } from './core.js';
import { conflitsOuverts, conflitsN } from './alertes.js';
import { essais } from './palais.js';
import { volet } from './reports.js';
import { demMaintenant } from './demandes.js';
import { taches } from './accueil.js';
import { listeCoachs, mairieAFaire } from './communication.js';
import { vueEntr, voletEntr } from './entrainements.js';
import { phraseEntr } from './entrainements-vues.js';
import { reviennent, voletDispo } from './indispos.js';
import { contraintes } from './contraintes.js';
import { prochaineLimite, moment, quandImport } from './lundi.js';
import { jourMois } from './messages.js';
import { nb } from './changements.js';
import { etatImport } from './importer.js';
import { retourEnCours } from './historique.js';

const dernierImport = () => S.ST.importedAt ? 'Dernier import ' + quandImport(S.ST.importedAt) + '.' : 'Aucun import pour l\'instant.';
const conclure = () => {
  const L = prochaineLimite(S.AN.A.todo, S.LIM, S.DEC); if (!L) return 'Rien à conclure.';
  return nb(L.n, 'match') + ' à conclure ' + (L.d < TODAY ? 'au plus vite : la date limite était le ' : 'avant le ') + jourMois(L.d) + (L.dec ? ', ' + nb(L.dec, 'décidé') : '') + '.';
};
// Une phrase par onglet, sous le titre
const ETAT = {
  accueil: () => { const n = taches().filter(t => t.due <= TODAY).length; return n ? nb(n, 'chose') + ' à faire maintenant.' : 'Rien à faire maintenant.'; },
  'a-conclure': conclure,
  planification: () => { const n = essais(); return volet() === 'report' ? 'Trouver une date pour un match à reporter.' : conclure().replace(/\.$/, '') + (n ? ', ' + nb(n, 'horaire') + ' à l\'essai' : '') + '.'; },
  demarches: () => { const n = demMaintenant(); return n ? nb(n, 'démarche') + ' à traiter maintenant.' : 'Rien à traiter maintenant.'; },
  importer: () => etatImport() || dernierImport(),
  conflits: () => { const n = conflitsN(conflitsOuverts()); return n ? nb(n, 'conflit') + ' à régler.' : 'Aucun conflit en cours.'; },
  entrainements: () => !S.ENT ? 'Planning des entraînements indisponible.' : voletEntr() === 'annulations' ? 'Les dates sans entraînement, affichées sur le site.' : voletEntr() === 'creneaux' ? 'La semaine type, publiée sur le site.' : phraseEntr(S.ENT, vueEntr()),
  indispos: () => { if (voletDispo() === 'coachs') { const k = contraintes(S.ENT).length; return nb(k, 'contrainte') + ' d\'entraîneurs, prises en compte dans les propositions.'; } const n = [...S.IND, ...S.PRETS].filter(i => i.d >= TODAY).length, r = reviennent().lignes.filter(x => !x.notee).length; return (n ? nb(n, 'date') + (n > 1 ? ' notées' : ' notée') : 'Aucune date notée') + (r ? ', ' + r + ' à demander pour la saison prochaine' : '') + '.'; },
  communication: () => { const n = listeCoachs().filter(c => c.N.items.length).length, l = [n ? nb(n, 'coach') + ' à prévenir' : '', mairieAFaire() ? 'planning à envoyer à la mairie' : ''].filter(Boolean).join(', '); return l ? l[0].toUpperCase() + l.slice(1) + '.' : 'Tout est à jour.'; },
  bilan: () => 'Matchs à domicile de la saison, hors R1.',
  historique: () => { const r = retourEnCours(); if (r) return `Retour à l'import du ${r} : à vérifier avant de confirmer.`; const ko = S.SAUV ? S.SAUV.filter(s => sauvegardeEnRetard(TODAY, s.date)).length : 0; return dernierImport() + (S.SAUV ? ko ? ' ' + nb(ko, 'sauvegarde') + ' à vérifier.' : ' Sauvegardes à jour.' : ''); },
  plus: () => 'Les autres onglets.'
};
let VUE = 'accueil';
export function etatPage(v = VUE) { VUE = v; if (S.AN) $('#etat').textContent = ETAT[v](); }

// n = 0 : pas de pastille
export const pastille = (v, n) => document.querySelectorAll(`[data-n="${v}"]`).forEach(e => { e.textContent = n || ''; });
export function cadre() {
  const L = prochaineLimite(S.AN.A.todo, S.LIM, S.DEC);
  pastille('a-conclure', L ? L.n : 0); pastille('demarches', demMaintenant()); pastille('conflits', conflitsN(conflitsOuverts()));
  const i = S.ST.importedAt && moment(S.ST.importedAt), t = i ? 'Dernier import :\n' + i.le + ' à ' + i.h : 'Aucun import pour l\'instant';
  document.querySelectorAll('[data-import]').forEach(e => { e.textContent = t; });
  etatPage();
}
