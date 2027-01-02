// Accueil « lundi matin », demande groupée des Juilliottes, vacances, indisponibilités qui reviennent (assets/admin/lundi.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { demandesGroupees, mailJuilliottes, mairieDue, alertesVacances, recurrentes, saisonADemander, mailRecurrentes, prochainWeekend, etatMairie, erreurDate, estFait, noterFait } from '../assets/admin/lundi.js';
import { demEnCours, aRelancer } from '../assets/model.js';
import { mk, undated, away, t } from './helpers.mjs';

const ENT = { equipes: [{ label: 'École de hand', cr: [{ j: 6, de: '09:00', a: '11:00', s: 'PDS' }] }, { label: 'Ailleurs', cr: [{ j: 6, de: '09:00', a: '11:00', s: 'DEL' }] }] };
const indispos = [{ d: '2027-01-16', m: 'Badminton' }, { d: '2027-01-17', m: 'Badminton' }];
const prets = [{ d: '2027-01-16', de: '13:00', a: '21:30' }];
// listes d'exemple : celles de reglages.js changent chaque saison
const CONGES = [{ du: '2027-02-06', au: '2027-02-21', m: "Vacances d'hiver" }, { du: '2027-03-29', au: '2027-03-29', m: 'Lundi de Pâques' }];
const RECURRENTES = [{ nom: 'Forum des associations', quand: 'début septembre', re: /forum des asso/i }, { nom: 'Forum des seniors', quand: 'octobre', re: /forum des s[eé]niors/i }, { nom: 'Téléthon', quand: 'début décembre', re: /t[eé]l[eé]thon/i }, { nom: 'Fermeture de Noël', quand: 'fin décembre', re: /no[eë]l/i }];
const base = { indispos, prets, ENT, demandes: [], today: '2026-12-22' };

test('planning à la mairie : dû tant que rien n\'est parti depuis lundi', () => {
  assert.equal(mairieDue(null, '2026-12-22'), true);
  assert.equal(mairieDue({ le: '2026-12-20' }, '2026-12-22'), true);
  assert.equal(mairieDue({ le: '2026-12-21' }, '2026-12-22'), false);
  assert.equal(mairieDue({ le: '2026-12-21' }, '2026-12-27'), false);
});
test('demande groupée : ce que le prêt ne couvre pas, un seul mail par week-end', () => {
  const UP = [mk({ code: 'A', le: '2027-01-16', h: '14:00' }), mk({ code: 'B', le: '2027-01-16', h: '12:00' })];
  const [w, ...reste] = demandesGroupees({ ...base, UP });
  assert.equal(reste.length, 0);
  assert.deepEqual(w.jours.map(x => x.d), ['2027-01-16', '2027-01-17']);
  assert.deepEqual(w.jours[0].matchs.map(m => m.code), ['B'], 'le match de 14h est couvert par le prêt');
  assert.deepEqual(w.jours[0].entr.map(c => c.label), ['École de hand']);
  assert.deepEqual(w.jours[0].creneau, { de: t('09:00'), a: t('13:00') });
  assert.deepEqual(w.jours[1].creneau, { de: t('09:00'), a: t('18:00') }, 'dimanche sans prêt : la plage entière');
  const mail = mailJuilliottes(w);
  assert.match(mail, /Juilliottes \(sam\. 16\/01 et dim\. 17\/01\)/);
  assert.match(mail, /de 09:00 à 13:00/);
});
test('demande groupée : une heure d\'installation avant le premier match', () => {
  const [w] = demandesGroupees({ ...base, prets: [], ENT: null, UP: [mk({ le: '2027-01-16', h: '14:00' })] });
  assert.equal(w.jours[0].creneau.de, t('13:00'));
});
test('demande groupée : une démarche notée pour le jour supprime la proposition', () => {
  assert.equal(demandesGroupees({ ...base, UP: [], demandes: [{ jours: ['2027-01-16', '2027-01-17'] }] }).length, 0);
});
test('demande groupée : un entraînement annulé n\'a plus besoin des Juilliottes', () => {
  const annules = [{ le: '2027-01-16', cr: [{ label: 'École de hand', de: '09:00', a: '11:00', s: 'PDS' }] }];
  assert.deepEqual(demandesGroupees({ ...base, UP: [], annules })[0].jours.map(x => x.d), ['2027-01-17'], 'samedi : le prêt de 13h suffit');
  assert.equal(demandesGroupees({ ...base, UP: [], annules: [{ ...annules[0], le: '2027-01-23' }] })[0].jours[0].entr.length, 1, 'annulé un autre jour : toujours demandé');
});
test('vacances et ponts : matchs à domicile seulement, datés ou non', () => {
  const UP = [mk({ code: 'P', le: '2027-03-27' }), mk({ code: 'H', le: '2027-03-13' }), undated({ code: 'U', sem: '2027-06' }), away({ code: 'X', le: '2027-02-06' })];
  const l = alertesVacances(UP, CONGES, '2026-12-22');
  assert.deepEqual(l.map(g => [g.d, g.nom, g.pont, g.matchs.map(m => m.code)]), [['2027-02-13', "Vacances d'hiver", false, ['U']], ['2027-03-27', 'Lundi de Pâques', true, ['P']]]);
});
test('indisponibilités qui reviennent : saison suivante, notée ou à demander', () => {
  assert.equal(saisonADemander('2026-12-22'), '2027-2028');
  assert.equal(saisonADemander('2027-06-01'), '2027-2028');
  assert.equal(saisonADemander('2027-09-01'), '2027-2028');
  const R = recurrentes(RECURRENTES, { today: '2026-12-22', indispos: [{ d: '2027-09-05', m: 'Forum des associations' }], archive: { saisons: { '2026-2027': { indispos: [{ d: '2026-12-11', m: 'Téléthon (18h-22h)' }] } } } });
  assert.deepEqual(R.lignes.map(x => x.notee), [true, false, false, false]);
  assert.equal(R.lignes[2].dernier, '2026-12-11');
  assert.doesNotMatch(mailRecurrentes(R), /Forum des associations/);
});
test('prochain week-end de match', () => {
  const W = prochainWeekend([mk({ le: '2027-01-09' }), away({ le: '2027-01-10' }), undated({ sem: '2027-01' }), mk({ le: '2027-01-16' })], '2026-12-22');
  assert.deepEqual([W.wk, W.dom.length], ['2027-01', 1]);
});
test('démarche à envoyer : en cours, jamais à relancer', () => {
  const d = { st: 'envoyer', ty: 'juilliottes' };
  assert.equal(demEnCours(d), true);
  assert.equal(aRelancer(d, '2027-01-01'), false);
});

test('sous-onglet Mairie : « à envoyer » toute la semaine tant que rien n\'est parti depuis lundi, comme l\'Accueil', () => {
  const v = { le: '2026-12-15' }; // envoi de la semaine précédente
  assert.equal(etatMairie(v, '2026-12-21', 0, 5), 'à envoyer');              // lundi
  assert.equal(etatMairie(v, '2026-12-24', 0, 5), 'à envoyer');              // jeudi : disait « à jour »
  assert.equal(etatMairie({ le: '2026-12-21' }, '2026-12-24', 0, 5), 'à jour');
  assert.equal(etatMairie({ le: '2026-12-21' }, '2026-12-24', 2, 5), '2 changements');
  assert.equal(etatMairie(null, '2026-12-24', 0, 5), 'jamais envoyé');
  assert.equal(etatMairie(v, '2027-07-15', 0, 0), 'à jour');                 // plus aucun match à domicile
});
test('disponibilités : date ou heures incohérentes refusées, rien n\'est perdu sans le dire', () => {
  const D = '2026-08-01', e = o => erreurDate({ de: '', a: '', ...o }, D);
  assert.equal(e({ d: '2027-02-06' }), null);
  assert.equal(e({ d: '2027-02-06', de: '13:00' }), null);
  assert.equal(e({ d: '2027-02-06', de: '13:00', a: '18:00' }), null);
  assert.match(e({ d: '2027-02-06', a: '13:00' })[0], /heure de début/);     // enregistrait la journée entière
  assert.match(e({ d: '2027-02-06', de: '18:00', a: '13:00' })[0], /heure de fin/);
  assert.match(e({ d: '2026-02-06' })[0], /saison passée/);                  // disait « Enregistré » sans rien garder
});

test('« Fait » : la marque vaut pour une ligne et une échéance, et se remplace', () => {
  const F = noterFait([], 't:reviennent', '2027-2028', '2027-05-03');
  assert.equal(estFait(F, 't:reviennent', '2027-2028'), true);
  assert.equal(estFait(F, 't:reviennent', '2028-2029'), false, 'la saison suivante, la ligne revient');
  assert.equal(estFait(F, 't:mairie', ''), false, 'une ligne sans échéance n\'est jamais cachée');
  assert.deepEqual(noterFait(F, 't:reviennent', '2028-2029', '2028-05-01'), [{ k: 't:reviennent', sig: '2028-2029', le: '2028-05-01' }]);
});

test('Accueil : une date de R1 signale les U13A à conclure le même week-end', async () => {
  const { datesAutresClubs } = await import('../assets/admin/lundi.js');
  const UP = [{ code: 'R', team: 'Seniors R1', wk: '2027-04' }], todo = [{ code: 'a', team: 'U13A', wk: '2027-04' }, { code: 'b', team: 'U13B', wk: '2027-04' }, { code: 'c', team: 'U13A', wk: '2027-05' }];
  const [l] = datesAutresClubs([{ code: 'R', le: '2027-01-30', h: '20:30', avantLe: '', vu: '2026-12-29' }], UP, todo, '2026-12-29');
  assert.match(l.titre, /^R1 fixée le .*30.* à 20:30$/);
  assert.deepEqual(l.lies.map(x => x.code), ['a']);
  assert.deepEqual(datesAutresClubs([{ code: 'R', le: '2027-01-30', h: '20:30' }], UP, todo, '2027-02-01'), []);
});
