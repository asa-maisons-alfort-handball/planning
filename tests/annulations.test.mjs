import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creneauxDu, annuler, annulationsAVenir, creneauxAnnules, erreurCreneau, majCreneau, entrainementsTouches } from '../assets/model.js';
import { entrainementsHtml, annulationsHtml } from '../assets/entrainements-public.js';

const ENT = { maj: '2026-09-01', salles: { PDS: 'Palais des Sports', DEL: 'Gymnase Delacroix' }, equipes: [
  { team: 'U13A', label: 'U13A', coachs: ['A. B.'], cr: [{ j: 6, de: '09:00', a: '11:00', s: 'PDS' }] },
  { team: null, label: 'Loisir', coachs: [], cr: [{ j: 4, de: '20:30', a: '22:00', s: 'DEL' }, { j: 6, de: '11:00', a: '12:30', s: 'PDS' }] }
] };
const SAM = '2027-01-16';

test('les créneaux d\'une date sont ceux de son jour de semaine', () => {
  assert.deepEqual(creneauxDu(ENT, SAM).map(c => c.label), ['U13A', 'Loisir']);
  assert.deepEqual(creneauxDu(ENT, ''), []);
});
test('annuler remplace la date, retire le passé, et une liste vide rétablit', () => {
  let l = annuler([{ le: '2026-12-01', cr: [] }], { le: SAM, motif: 'Gymnase réservé aux matchs', cr: creneauxDu(ENT, SAM) }, '2027-01-01');
  assert.deepEqual(l.map(x => x.le), [SAM]);
  assert.deepEqual(Object.keys(l[0].cr[0]), ['label', 'team', 'de', 'a', 's']);
  l = annuler(l, { le: SAM, cr: creneauxDu(ENT, SAM).slice(0, 1) }, '2027-01-01');
  assert.equal(l[0].cr.length, 1);
  assert.equal('motif' in l[0], false);
  assert.deepEqual(annuler(l, { le: SAM }, '2027-01-01'), []);
  assert.deepEqual(annulationsAVenir(l, '2027-01-17'), []);
  assert.deepEqual(creneauxAnnules(l[0], ['U18A']), []);
});
test('un créneau incomplet ou à l\'envers est refusé', () => {
  const ok = { j: 2, de: '18:00', a: '19:00', s: 'PDS' };
  assert.equal(erreurCreneau(ok, ENT.salles), null);
  for (const ko of [{ j: 7 }, { de: '' }, { a: '17:00' }, { a: '18:00' }, { s: 'XXX' }]) assert.ok(erreurCreneau({ ...ok, ...ko }, ENT.salles), JSON.stringify(ko));
});
test('modifier, ajouter et retirer un créneau sans toucher à l\'original', () => {
  const avant = JSON.stringify(ENT), neuf = { j: 2, de: '18:00', a: '19:00', s: 'DEL', n: '' };
  assert.deepEqual(majCreneau(ENT, 1, null, neuf, SAM).equipes[1].cr.map(c => c.j), [2, 4, 6]);
  assert.deepEqual(majCreneau(ENT, 0, 0, neuf, SAM).equipes[0].cr, [{ j: 2, de: '18:00', a: '19:00', s: 'DEL' }]);
  assert.deepEqual(majCreneau(ENT, 1, 0, null, SAM).equipes[1].cr.map(c => c.j), [6]);
  assert.equal(majCreneau(ENT, 1, 0, null, SAM).maj, SAM);
  assert.equal(JSON.stringify(ENT), avant);
});
test('site public : les annulations sont en tête, avec le motif, et disparaissent une fois passées', () => {
  const annules = annuler([], { le: SAM, motif: 'Gymnase <réservé>', cr: creneauxDu(ENT, SAM) }, '2027-01-01');
  const st = { vue: 'equipe', jour: 1, salle: '', vif: true };
  const html = entrainementsHtml(ENT, st, { annules, today: '2027-01-02' });
  assert.ok(html.indexOf('Annulations à venir') >= 0 && html.indexOf('Annulations à venir') < html.indexOf('Toutes les équipes'));
  assert.match(html, /Gymnase &lt;réservé&gt;/);
  assert.match(html, /class="tuile[^"]*annule/);
  assert.doesNotMatch(entrainementsHtml(ENT, st, { annules, today: '2027-01-17' }), /Annulations/);
  assert.equal(annulationsHtml(annules, ENT.salles, '2027-01-02', ['U18A']), '');
  assert.match(annulationsHtml(annules, ENT.salles, '2027-01-02', ['U13A']), /U13A/);
});
test('indisponibilité du Palais : les entraînements pris, selon les heures, sauf ceux déjà annulés', () => {
  const noms = (ind, ann) => entrainementsTouches(ENT, { d: SAM, ...ind }, ann).map(c => c.label);
  assert.deepEqual(noms({}), ['U13A', 'Loisir']);
  assert.deepEqual(noms({ de: '11:00' }), ['Loisir']);
  assert.deepEqual(noms({ de: '08:00', a: '11:00' }), ['U13A']);
  assert.deepEqual(noms({}, annuler([], { le: SAM, cr: creneauxDu(ENT, SAM).slice(0, 1) }, '2027-01-01')), ['Loisir']);
  assert.deepEqual(entrainementsTouches(ENT, { d: '2027-01-14' }), []); // jeudi : Loisir à Delacroix
});
test('tuile annulée : le motif remplace la salle, qui ne reste que sans motif', () => {
  const html = motif => annulationsHtml(annuler([], { le: SAM, motif, cr: creneauxDu(ENT, SAM) }, '2027-01-01'), ENT.salles, '2027-01-02');
  assert.match(html('Tournoi'), />Annulé · Tournoi</);
  assert.match(html(''), />Annulé · PDS</);
});
