import test from 'node:test';
import assert from 'node:assert/strict';
import { weekendsJoues, resultatsWeekend, titreVedette, texteResultats, ficheMatch, positions, invaincueDepuis } from '../assets/model.js';
import { mk, TODAY } from './helpers.mjs';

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
