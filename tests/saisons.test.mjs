// Saisons : archive, bilan (assets/saisons.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { saisonDe, majArchive, bilan, demGarder } from '../assets/model.js';

const m = (code, le, extra = {}) => ({ code, le, h: '14:00', comp: 'championnat -11 ans masculins', rec: 'ASA MAISONS ALFORT HB', vis: 'X', salle: '', ...extra });

test('la saison change le 1er août', () => {
  assert.equal(saisonDe('2027-07-31'), '2026-2027');
  assert.equal(saisonDe('2027-08-01'), '2027-2028');
});
test('archive : seuls les matchs joués à domicile et programmés par le club', () => {
  const A = majArchive(null, { past: [m('DOM', '2026-12-05'), m('EXT', '2026-12-05', { rec: 'X', vis: 'ASA MAISONS ALFORT HB' }), m('R1', '2026-12-05', { ext: 'ffhb' }), m('VIEUX', '2026-05-05')] }, '2026-12-14');
  assert.deepEqual(A.saisons['2026-2027'].matchs.map(x => x.code), ['DOM']);
});
test('archive : un match ou une salle connus ne sont jamais perdus', () => {
  const A = majArchive(null, { past: [m('A', '2026-12-05', { salle: 'LES JUILLIOTTES' }), m('B', '2026-12-06')] }, '2026-12-14');
  const B = majArchive(A, { past: [m('A', '2026-12-05')] }, '2026-12-20').saisons['2026-2027'].matchs;
  assert.deepEqual(B.map(x => [x.code, x.salle]), [['A', 'LES JUILLIOTTES'], ['B', '']]);
});
test('archive : la saison précédente n\'est plus modifiée', () => {
  const A = majArchive(null, { past: [m('A', '2027-06-05')], indispos: [{ d: '2027-06-12', m: 'Gala' }] }, '2027-07-31');
  const B = majArchive(A, { past: [], indispos: [] }, '2027-08-02');
  assert.deepEqual(B.saisons['2026-2027'], A.saisons['2026-2027']);
  assert.equal(B.saisons['2027-2028'], undefined);
});
test('bilan : salles, créneaux, week-ends d\'indisponibilité et démarches', () => {
  const s = majArchive(null, {
    past: [m('A', '2026-12-05'), m('B', '2026-12-05', { salle: 'PALAIS DES SPORTS' }), m('C', '2026-12-06', { salle: 'LES JUILLIOTTES' })],
    indispos: [{ d: '2027-01-16', m: 'Badminton' }, { d: '2027-01-17', m: 'Badminton' }, { d: '2026-12-11', m: 'Téléthon' }],
    demandes: [{ ty: 'report', st: 'saisie', env: '2026-12-01', codes: ['A'] }, { ty: 'report', st: 'refusee', env: '2026-12-01' }]
  }, '2026-12-14').saisons['2026-2027'];
  const B = bilan(s);
  assert.deepEqual(B.lieux, { pds: 2, jui: 1 });
  assert.equal(B.sansSalle, 1);
  assert.deepEqual(B.creneaux.map(c => [c.j, c.h, c.n]), [[6, '14:00', 2], [0, '14:00', 1]]);
  assert.equal(B.weekends.length, 1);
  assert.equal(B.semaine.length, 1);
  assert.deepEqual(B.demandes, [{ ty: 'report', total: 2, ok: 1, non: 1, attente: 0 }]);
});
test('démarches terminées : gardées jusqu\'au 31 juillet', () => {
  const d = [{ st: 'refusee', fin: '2026-09-01' }];
  assert.equal(demGarder(d, '2027-07-31').length, 1);
  assert.equal(demGarder(d, '2027-08-01').length, 0);
});
