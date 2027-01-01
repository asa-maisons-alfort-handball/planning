// Réglages du club et de la saison : TOUT ce qui se met à jour d'une saison à l'autre est ici
// (voir la check-list de rentrée dans les documents du projet). Aucune logique : des données commentées.
// Aucun import : ce fichier est lu par les deux sites, les scripts de publication et les tests.

/* ---------- Adresse publique du site (liens de partage, agendas, PDF, messages) ---------- */
export const SITE = 'https://asa-maisons-alfort-handball.github.io/planning/';
// Expiration du jeton GitHub de l'admin (AAAA-MM-JJ) : à mettre à jour à chaque renouvellement, le rappel de l'admin en dépend
export const JETON_EXPIRE = '2027-12-08';

/* ---------- Réglages (Gilles, 06/12/2026) ---------- */
export const PLAGES = { 6: [9 * 60, 22 * 60 + 30], 0: [9 * 60, 18 * 60] }; // samedi 9h-22h30, dimanche 9h-18h
export const LATE = k => k === 'SEN' || k === 'N2';                       // samedi : jusqu'à 23h si un match senior commence à 21h
export const DUR = { U11: 60, U13: 75, U15: 90, U18: 120, SEN: 120, N2: 120 }; // durée de créneau : minimums incompressibles (tableau Planification)
export const DUR_CONFORT = { U11: 75, U13: 90, U15: 105, U18: 120, SEN: 120, N2: 120 }; // créneau proposé quand rien ne contraint (fiche du Comité 94, arrondie au quart d'heure ; validé par Gilles le 21/12/2026)
// Enchaînement serré (décidé le 20/12/2026), page d'équipe avec deux équipes suivies : le second match de la journée est signalé
// s'il commence avant la fin estimée du premier (coup d'envoi + durée `DUR` de la catégorie) augmentée d'une marge, en minutes ;
// la marge dépend du lieu du premier match. Même heure : toujours signalé. Valeurs confirmées par Vincent le 29/12/2026.
export const ENCHAINEMENT = { dom: 30, ext: 90 };
export const RULES = {                                                    // heures de début autorisées, en minutes
  6: { U11: [840, 1050], U13: [840, 1035], U15: [840, 1110], U18: [840, 1110], SEN: [1080, 1260], N2: [1080, 1260] },
  0: { U11: [600, 990], U13: [600, 990], U15: [600, 990], U18: [600, 990], SEN: [600, 990], N2: [840, 960] }
};
// Une teinte par catégorie, 3 nuances : équipe 1 foncée, 2 moyenne, 3 claire. [fond, texte]
// Orange, rouge et vert sont réservés à l'état des conclusions.
export const CATS = {
  U11: ['U11'], U13: ['U13'], U15: ['U15'], U18: ['U18'], SEN: ['Seniors'], N2: ['N2 (Entente)'], AUT: ['Autre']
};
export const CAT_ORDER = Object.keys(CATS);
// Ordre de service des créneaux proposés quand il n'y a pas de conflit : des plus jeunes aux plus vieux (Gilles, 19/12/2026) ; dans une catégorie, C puis B puis A
export const ORDRE_AGE = ['U11', 'U13', 'U15', 'U18', 'SEN', 'N2'];
// équipes qui jouent en entente avec Saint-Maur : « Ent. » au lieu de « ASA » sur la fiche d'un match, « Entente… » sur les affiches
export const EQUIPES_ENTENTE = ['N2 (Entente)', 'Seniors R1'];
// Couleurs des maillots (côté gauche, côté droit), pour les affiches : les rouges de PALETTE ne servent qu'à distinguer nos équipes sur le calendrier
export const MAILLOTS = { club: ['#d8140b', '#29252a'], entente: ['#d8140b', '#1c3f9e'] };
// ordre d'affichage des équipes, partout : de la N2 aux U11 (seniors : R1, D1, D3 ; puis équipes A, B, C)
export const TEAM_CAT_ORDER = ['N2', 'SEN', 'U18', 'U15', 'U13', 'U11', 'AUT'];

// Code couleur Domicile / Extérieur (décidé le 17/12/2026), le même partout : pastilles DOM / EXT du site et de l'admin,
// lignes des PDF. Domicile = or du blason de la ville (fond jaune doré, pastille or foncé) ; extérieur = gris-bleu discret.
// Doublé en variables CSS (`:root` de style.css) : un test vérifie que les deux listes sont identiques.
export const LIEU = {
  dom: { fond: '#fce094', encre: '#3d2f00', pastille: '#b8860b' },
  ext: { fond: '#e3e8ef', encre: '#2b3d55', trait: '#9aa6b6' }
};

// Palette du club, validée le 14/12/2026 : un type de rouge par catégorie (corail → lie-de-vin),
// plus clair pour l'équipe 3, plus foncé pour l'équipe 1. Seniors : D3, D1 puis R1.
export const PALETTE = {
  U11: ['#feb4a1', '#f4a490', '#e69783'], U13: ['#f36e53', '#e76348', '#db583e'], U15: ['#e42b21', '#d91b14', '#ce0002'],
  U18: ['#be0e29', '#ab0221', '#97001b'], SEN: ['#82082c', '#710023', '#5e001b'], N2: ['#470c20', '#470c20', '#470c20']
};

// Nom affiché d'une équipe seule dans sa catégorie (le nom complet reste la clé des données et des adresses)
export const NOM_SEUL = { U18A: 'U18' };

/* ---------- Horaires habituels d'une catégorie (validés par Vincent le 24/12/2026) ----------
   Jour, et plage d'heures de début (en minutes) ; le début de la plage est essayé d'abord. La catégorie est placée avant les autres
   pour garder ce créneau ; si c'est impossible, un autre créneau autorisé est proposé, au plus près de la plage le même jour. */
export const HABITUEL = { U18: { jour: 6, de: 990, a: 1050 } }; // samedi, début entre 16h30 et 17h30
// Heures de début essayées d'abord, dans l'ordre ; les autres horaires autorisés restent possibles en secours.
// Seniors le samedi : 18h30 puis 20h30, comme le club conclut en général (décidé par Vincent le 29/12/2026).
export const PRIORITAIRES = { SEN: { 6: [18 * 60 + 30, 20 * 60 + 30] } };

/* ---------- Contraintes des entraîneurs ----------
   eviter  : ne pas programmer l'équipe à domicile en même temps que les matchs d'une autre équipe
             (avant/apres : marge en minutes ; un déplacement de l'autre équipe bloque toute la journée)
   prefere : jour et plage d'heures de début préférés pour les matchs à domicile de l'équipe */
export const CONTRAINTES = [
  { team: 'U11A', type: 'eviter', avec: 'N2 (Entente)', avant: 90, apres: 0, raison: "l'entraîneur des U11A joue en N2" },
  // avantExt / apresExt : marge autour d'un déplacement de l'autre équipe (trajet compris) ; sans elles, le déplacement bloque toute la journée
  { team: 'U13A', type: 'eviter', avec: 'Seniors R1', avant: 90, apres: 0, avantExt: 120, apresExt: 0, raison: "l'entraîneur des U13A joue en R1" },
  { team: 'U11C', type: 'prefere', jour: 0, de: 600, a: 660, libelle: 'dimanche matin', raison: "l'entraîneur des U11C préfère le dimanche matin" }
];
// Équipes dont l'entraîneur peut jouer en senior : à consulter par WhatsApp avant de conclure (conseil de Gilles, 10/12/2026).
// Les U18 le sont aussi (contraintes des joueurs, règle dans aContacter, planning.js), mais seulement quand le créneau est à surveiller (24/12/2026).
export const COACHS_JOUEURS = ['U11A', 'U11C', 'U13A'];
// Démarches : délai de relance sans réponse, en jours (procédures, 09/12/2026)
export const RELANCE = 7;
// Date de report (admin, Planification) : premier week-end proposé, en jours à partir d'aujourd'hui (le temps d'un accord et de la saisie)
export const REPORT_DELAI = 14;
// Encadrés « nouveau match », « date fixée », « changement » de Mon équipe : durée d'affichage après l'import, en jours (21/12/2026) ; ils disparaissent aussi dès que la date du match est passée
export const JOURS_CHANGEMENTS = 6;
// Volet « Ce qui a changé » du site public (derrière la date de mise à jour) : durée couverte, en jours
export const JOURS_JOURNAL = 14;
// Garde-fou d'import (22/12/2026) : au-delà de ce nombre de matchs disparus d'un coup, l'import s'arrête et demande confirmation.
// Du 07/12 au 22/12/2026, un import normal en faisait disparaître 3 au plus (brassages terminés, match de coupe recréé sous un autre code).
export const DISPARUS_MAX = 5;

/* ---------- Classements : page « équipe » de chaque équipe sur ffhandball.fr ----------
   Lue à chaque publication et chaque nuit par scripts/ffhb.mjs (classement de la poule de l'équipe, data/classements.json),
   affichée dans Mon équipe → Classement. À mettre à jour à chaque saison et à chaque changement de poule (seconde phase) :
   ffhandball.fr → Compétitions → la compétition → la poule → l'équipe, copier l'adresse (…/equipe-NNNNNNN/).
   Une équipe absente de la liste n'a pas de classement sur le site. Relevé le 20/12/2026. */
const FFHB_SAISON = 'https://www.ffhandball.fr/competitions/saison-2026-2027-22/';
export const FFHB_EQUIPES = {
  'N2 (Entente)': FFHB_SAISON + 'national/nationale-2-masculine-2026-2027-32501/equipe-2121578/',
  'Seniors R1': FFHB_SAISON + 'regional/regionale-1-masculine-32373/equipe-2119555/',
  'Seniors D1': FFHB_SAISON + 'departemental/16-ans-masculins-departemental-1-32390/equipe-2119520/',
  'Seniors D3': FFHB_SAISON + 'departemental/16-ans-masculins-departemental-3-32751/equipe-2142729/',
  U18A: FFHB_SAISON + 'departemental/championnat-18-ans-masculins-33849/equipe-2240530/',
  U13A: FFHB_SAISON + 'departemental/championnat-13-ans-masculins-33856/equipe-2240656/',
  U13B: FFHB_SAISON + 'departemental/championnat-13-ans-masculins-33856/equipe-2240662/',
  U11A: FFHB_SAISON + 'departemental/championnat-11-ans-masculins-33860/equipe-2240695/',
  U11B: FFHB_SAISON + 'departemental/championnat-11-ans-masculins-33860/equipe-2240756/',
  U11C: FFHB_SAISON + 'departemental/championnat-11-ans-masculins-33860/equipe-2240762/'
};

/* ---------- Contact public (« Écrire au responsable planning ») : boîte générique du club, jamais une adresse personnelle (dépôt public) ---------- */
export const CONTACT = 'asa.maisonsalfort.handball@gmail.com';

/* ---------- Indisponibilités du Palais qui reviennent chaque année (lecture de la boîte générique, 15/12/2026) ----------
   re : reconnaît le motif saisi dans Disponibilités. L'admin les rappelle pour la saison suivante. */
export const RECURRENTES = [
  { nom: 'Forum des associations', quand: 'début septembre, une semaine', re: /forum des asso/i },
  { nom: 'Forum des seniors', quand: 'octobre', re: /forum des s[eé]niors/i },
  { nom: 'Téléthon', quand: 'début décembre, entraînements compris', re: /t[eé]l[eé]thon/i },
  { nom: 'Fermeture de Noël', quand: 'fin décembre à début janvier', re: /no[eë]l/i }
];

/* ---------- Vacances scolaires (zone C) et jours fériés, affichés sur le PDF du calendrier (repris du PDF de Gilles) ----------
   À compléter chaque saison : l'admin le rappelle à partir du 1er juillet (rappelConges). */
export const CONGES = [
  { du: '2026-10-17', au: '2026-11-01', m: 'Vacances de la Toussaint' },
  { du: '2026-12-19', au: '2027-01-03', m: 'Vacances de Noël' },
  { du: '2027-02-06', au: '2027-02-21', m: "Vacances d'hiver" },
  { du: '2027-04-03', au: '2027-04-18', m: 'Vacances de printemps' },
  { du: '2027-03-29', au: '2027-03-29', m: 'Lundi de Pâques' },
  { du: '2027-05-01', au: '2027-05-01', m: 'Fête du travail' },
  { du: '2027-05-06', au: '2027-05-06', m: 'Ascension' },
  { du: '2027-05-08', au: '2027-05-08', m: 'Victoire 1945' },
  { du: '2027-05-17', au: '2027-05-17', m: 'Pentecôte' }
];
