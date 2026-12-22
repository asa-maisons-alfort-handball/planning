import test from 'node:test';
import assert from 'node:assert/strict';
import { evenements, ajouterJournal, journalEnLigne, histoireMatch, weekendsJoues, resultatsWeekend, titreVedette, texteResultats, ficheMatch, positions, invaincueDepuis } from '../assets/model.js';
import { raw, mk, TODAY } from './helpers.mjs';

const joue = (code, scr, scv, o = {}) => mk({ code, le: '2026-12-05', sem: 49, scr, scv, ...o });
test('résultats : victoires d\'abord, match du week-end = victoire serrée, scores manquants signalés', () => {
  const past = [joue('A', 20, 30), joue('B', 40, 20), joue('C', 30, 29), joue('D', 22, 22)];
  const sans = mk({ code: 'E', le: '2026-12-05', sem: 49 });
  const R = resultatsWeekend(past[0].wk, past, [sans], TODAY);
  assert.deepEqual(R.joues.map(x => x.r), ['v', 'v', 'n', 'd']);
  assert.equal(R.vedette.m.code, 'C');
  assert.match(titreVedette(R.vedette), /victoire d'un but/);
  assert.deepEqual(R.sans.map(m => m.code), ['E']);
  assert.deepEqual(R.n, { v: 2, n: 1, d: 1 });
  assert.deepEqual(weekendsJoues(past), [past[0].wk]);
  assert.match(texteResultats('5 déc.', R, 'https://exemple/'), /30-29/);
});
test('fiche : derniers matchs de la même équipe, matchs du même jour, classement seulement si les deux équipes y sont', () => {
  const up = [mk({ code: 'F', le: '2027-01-09' }), mk({ code: 'G', le: '2027-01-09', h: '16:30' })];
  const past = [joue('A', 30, 20), joue('B', 30, 20, { le: '2026-12-06' }), joue('C', 30, 20, { le: '2026-12-07' })];
  const F = ficheMatch('F', up, past);
  assert.equal(F.derniers.length, 3);
  assert.deepEqual(F.memeJour.map(m => m.code), ['G']);
  assert.equal(invaincueDepuis(F.m, past), '2026-12-05');
  assert.equal(ficheMatch('?', up, past), null);
  const m = F.m, adv = m.home ? m.vis : m.rec;
  assert.ok(positions(m, { rows: [{ e: 'NOUS', nous: true }, { e: adv }] }));
  assert.equal(positions(m, { rows: [{ e: 'NOUS', nous: true }, { e: 'AUTRE' }] }), null);
});
test('match du week-end : sans victoire d\'un ou deux buts, le plus grand écart', () => {
  const past = [joue('A', 30, 25), joue('B', 40, 20), joue('C', 20, 30)];
  assert.equal(resultatsWeekend(past[0].wk, past, [], TODAY).vedette.m.code, 'B');
});
test('journal : nouveau, date fixée, déplacé, date retirée', () => {
  const a = raw({ code: 'A', le: '', h: '' }), b = raw({ code: 'B' }), c = raw({ code: 'C' });
  const E = evenements({ up: [a, b, c], past: [] }, { up: [{ ...a, le: '2027-01-09', h: '18:30' }, { ...b, h: '20:45' }, { ...c, le: '', h: '' }, raw({ code: 'D' })], past: [] }, '2026-12-20T10:00:00.000Z');
  assert.deepEqual(E.map(e => e.ty), ['conclu', 'modif', 'retrait', 'nouveau']);
  assert.equal(E[1].avant.h, b.h);
});
test('journal : rien à noter quand un match passe de « à venir » à « joué »', () => {
  const m = raw({ code: 'A' });
  assert.deepEqual(evenements({ up: [m], past: [] }, { up: [], past: [{ ...m, scr: 30, scv: 20 }] }, 'x'), []);
});
test('journal : après un retour en arrière, les imports annulés disparaissent', () => {
  const J = { evts: [{ at: '2026-12-01' }, { at: '2026-12-10' }] };
  assert.deepEqual(journalEnLigne(J, '2026-12-05').map(e => e.at), ['2026-12-01']);
  assert.deepEqual(ajouterJournal(J, [{ at: '2026-12-20' }], '2026-12-05').evts.map(e => e.at), ['2026-12-01', '2026-12-20']);
});
test('histoire d\'un match : imports, démarches et créneau décidé dans l\'ordre', () => {
  const H = histoireMatch('A', { evts: [{ at: '2026-12-07T10:00:00Z', ty: 'nouveau', code: 'A', le: '2026-12-19', h: '15:45', home: false }],
    demandes: [{ codes: ['A'], ty: 'report', st: 'acceptee', env: '2026-12-14', fin: '2026-12-19', qui: 'Club de Nogent', obj: 'Report' }], decides: [{ code: 'A', le: '2027-01-13', h: '19:30', at: '2026-12-16T09:00:00Z' }] });
  assert.deepEqual(H.map(x => x.titre), ['Match ajouté', 'Report : demande envoyée', 'Créneau noté « Décidé »', 'Report : acceptée']);
});
test('fiche : les derniers matchs vont du plus récent au plus ancien, cinq au plus', () => {
  const past = [1, 2, 3, 4, 5, 6].map(n => joue('P' + n, 30, 20, { le: '2026-11-0' + n }));
  assert.deepEqual(ficheMatch('F', [mk({ code: 'F', le: '2027-01-09' })], past).derniers.map(x => x.m.code), ['P6', 'P5', 'P4', 'P3', 'P2']);
});
