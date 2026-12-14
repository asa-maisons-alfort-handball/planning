// Démarches : inversions, reports, Juilliottes, mairie (assets/demarches.js, assets/admin/demandes.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { aRelancer, dernierContact, demEnCours, etatMatch, demChange, demGarder } from '../assets/model.js';
import { undated, mk, away } from './helpers.mjs';
import { S, stOut } from '../assets/admin/core.js';

const dem = (o = {}) => ({ id: 'a', ty: 'report', qui: 'HBC Choisy-le-Roi', obj: 'Report', codes: [], was: {}, env: '2026-12-07', st: 'attente', ...o });

test('demandes : à relancer sept jours après l\'envoi ou la dernière relance, tant qu\'elles sont en attente', () => {
  assert.equal(aRelancer(dem(), '2026-12-13'), false);
  assert.equal(aRelancer(dem(), '2026-12-14'), true);
  assert.equal(aRelancer(dem({ rel: '2026-12-14' }), '2026-12-20'), false);
  assert.equal(aRelancer(dem({ rel: '2026-12-14' }), '2026-12-21'), true);
  assert.equal(dernierContact(dem({ rel: '2026-12-14' })), '2026-12-14');
  for (const st of ['acceptee', 'refusee', 'saisie']) assert.equal(aRelancer(dem({ st }), '2027-03-01'), false, st);
});
test('demandes : une inversion ou un report accepté reste en cours jusqu\'à la saisie dans Gesthand', () => {
  assert.equal(demEnCours(dem({ st: 'acceptee' })), true);
  assert.equal(demEnCours(dem({ ty: 'inversion', st: 'acceptee' })), true);
  assert.equal(demEnCours(dem({ ty: 'juilliottes', st: 'acceptee' })), false);
  assert.equal(demEnCours(dem({ st: 'saisie' })), false);
  assert.equal(demEnCours(dem({ st: 'refusee' })), false);
});
test('demandes : match modifié dans Gesthand (report fixé, inversion, match disparu)', () => {
  const m0 = undated({ code: 'R1', rec: 'HBC CHOISY-LE-ROI 2', vis: 'ASA MAISONS ALFORT HB 2', sem: '2027-01' });
  const d = dem({ codes: ['R1', 'I1', 'X1'], was: { R1: etatMatch(m0), I1: etatMatch(mk({ code: 'I1' })), X1: etatMatch(mk({ code: 'X1' })) } });
  assert.equal(d.was.R1, 'sem. 2027-01 ext.');
  // rien n'a changé
  let UP = [m0, mk({ code: 'I1' }), mk({ code: 'X1' })];
  assert.deepEqual(demChange(d, UP), []);
  // report fixé à une nouvelle date ; inversion (on se déplace) ; match retiré des matchs à venir
  UP = [away({ code: 'R1', rec: 'HBC CHOISY-LE-ROI 2', le: '2027-03-13', h: '20:00' }), away({ code: 'I1' })];
  assert.deepEqual(demChange(d, UP).map(x => [x.c, !!x.m]), [['R1', true], ['I1', true], ['X1', false]]);
  // code ajouté après coup sans état connu : rien à signaler
  assert.deepEqual(demChange(dem({ codes: ['R1'] }), UP), []);
});
test('demandes : les terminées sont gardées jusqu\'à la fin de la saison', () => {
  const l = [dem({ id: '1' }), dem({ id: '2', st: 'refusee', fin: '2026-07-31' }), dem({ id: '3', st: 'saisie', fin: '2026-08-01' }), dem({ id: '4', st: 'acceptee', fin: '2026-01-01' })];
  assert.deepEqual(demGarder(l, '2026-12-14').map(d => d.id), ['1', '3', '4']);
});
test('demandes : enregistrées dans settings.json seulement s\'il y en a', () => {
  Object.assign(S, { IND: [], PRETS: [], RES: [], DEM: [], N2S: null, MAIR: null, COA: null });
  assert.deepEqual(Object.keys(stOut(S)), ['indispos', 'prets', 'resolus']);
  const o = stOut({ ...S, DEM: [dem()] });
  assert.deepEqual(Object.keys(o), ['indispos', 'prets', 'resolus', 'demandes']);
  assert.equal(o.demandes[0].qui, 'HBC Choisy-le-Roi'); assert.deepEqual(S.DEM, []);
});
