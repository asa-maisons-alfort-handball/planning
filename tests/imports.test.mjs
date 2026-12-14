// Imports Gesthand : différences et message WhatsApp (assets/imports.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { raw } from './helpers.mjs';
import { diff, waText } from '../assets/model.js';

const old = (o = {}) => raw({ code: 'A1', ...o });

test('diff : nouveau match, conclusion, changement, résultat', () => {
  const o1 = old({ code: 'C1', le: '', h: '' }), o2 = old({ code: 'C2', le: '2027-01-09', h: '14:00' });
  const n1 = { ...o1, le: '2027-01-16', h: '15:00' }, n2 = { ...o2, h: '15:30' }, n3 = raw({ code: 'C3' });
  const d = diff([o1, o2], [n1, n2, n3], [], []);
  const by = ty => d.items.filter(x => x.ty === ty);
  assert.equal(by('conclu').length, 1); assert.equal(by('modif').length, 1); assert.equal(by('nouveau').length, 1);
  assert.match(by('modif')[0].txt, /avant : .*14:00/);
  const res = diff([], [], [], [raw({ code: 'P1', le: '2026-12-05', scr: '25', scv: '20' })]);
  assert.equal(res.results.length, 1); assert.equal(res.results[0].txt, '25 – 20');
  assert.equal(diff([], [], [raw({ code: 'P1' })], [raw({ code: 'P1', scr: '25', scv: '20' })]).results.length, 0, 'résultat déjà connu');
});
test('diff : un match sans date n\'est pas un « nouveau match »', () => {
  assert.equal(diff([], [raw({ code: 'N', le: '', h: '' })], [], []).items.length, 0);
});
test('diff : rien ne change', () => {
  const m = raw({ code: 'S' });
  assert.deepEqual(diff([m], [m], [], []), { items: [], results: [] });
});
test('message WhatsApp', () => {
  const CH = { at: '2026-12-12T10:00:00Z', items: [{ ty: 'nouveau', team: 'U11 · équipe 1', home: true, opp: 'X', txt: 'sam. 09/01 à 14:00' }, { ty: 'modif', team: 'Seniors D1', home: false, opp: 'Y', txt: 'sam. 16/01 à 20:00 (avant : sam. 16/01 à 19:00)' }], results: [] };
  const t = waText(CH, 'https://site/');
  assert.match(t, /\*Nouveaux matchs\*/); assert.match(t, /\*Changements\*/); assert.match(t, /U11 · équipe 1 contre X/); assert.match(t, /Seniors D1 à Y/); assert.match(t, /https:\/\/site\/$/);
  assert.match(waText({ at: CH.at, items: [], results: [] }, 'u'), /Pas de changement/);
  assert.match(waText({ at: '', items: [], results: [] }), /prêt après le prochain import/);
});
