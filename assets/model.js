// Point d'entrée unique de la logique partagée par le site public, l'admin, les scripts de publication et les tests.
// Aucune dépendance au navigateur. Chaque thème a son fichier ; ce fichier les réexporte tous :
// les autres fichiers continuent d'importer depuis model.js.
//   reglages.js   réglages du club et de la saison (horaires, durées, contraintes, couleurs, vacances, adresse du site)
//   pictos.js     pictogrammes Domicile / Extérieur (SVG) et émojis des agendas
//   dates.js      dates, heures, semaines, saisons
//   texte.js      échappement, codes, noms de clubs et adresses
//   rencontres.js équipes, catégories, couleurs, matchs à venir et en cours, scores
//   planning.js   règles horaires, contraintes des entraîneurs, conflits, créneaux proposés
//   imports.js    différences entre deux imports Gesthand, message WhatsApp
//   agendas.js    fichiers .ics
//   demarches.js  démarches (inversions, reports, Juilliottes, mairie)
//   saisons.js    archive des saisons, bilan, rappels
//   matchs.js     journal des changements, résultats d'un week-end, fiche et histoire d'un match
//   annulations.js entraînements annulés et modification des créneaux
export * from './reglages.js';
export * from './pictos.js';
export * from './dates.js';
export * from './texte.js';
export * from './rencontres.js';
export * from './planning.js';
export * from './imports.js';
export * from './agendas.js';
export * from './demarches.js';
export * from './saisons.js';
export * from './matchs.js';
export * from './annulations.js';
