import test from 'node:test';
import assert from 'node:assert/strict';
import { diff, waText, entConflits } from '../assets/model.js';
import { raw, mk, away, TODAY } from './helpers.mjs';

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

const ENT = { salles: { PDS: 'Palais des Sports', DEL: 'Delacroix' }, equipes: [
  { team: 'U11 · équipe 1', label: 'U11 A', coachs: ['Gabriel S.'], cr: [{ j: 2, de: '18:00', a: '20:00', s: 'DEL' }] },
  { team: 'U18 · équipe 1', label: 'U18', coachs: ['Julien M.'], cr: [{ j: 2, de: '19:00', a: '20:15', s: 'PDS' }] },
  { team: 'U11 · équipe 3', label: 'U11 C', coachs: ['Vincent R.'], cr: [{ j: 1, de: '18:00', a: '19:15', s: 'PDS' }] },
  { team: 'Seniors D3', label: 'D3', coachs: ['Vincent R.'], cr: [] },
  { team: null, label: 'École', coachs: ['Christophe V.'], cr: [{ j: 6, de: '09:00', a: '11:00', s: 'PDS' }] }] };

test('entraînements : match pendant l\'entraînement de l\'équipe', () => {
  const m = away({ vis: 'ASA MAISONS ALFORT HB', le: '2027-01-12', h: '18:30' }); // mardi
  const r = entConflits([m], ENT, TODAY);
  assert.ok(r.some(([, why]) => /pendant son entraînement/.test(why)));
});

test('entraînements : Palais occupé par une autre équipe', () => {
  const m = mk({ comp: 'championnat -13 ans masculins', le: '2027-01-12', h: '19:00' }); // mardi au Palais pendant l'entraînement U18
  const r = entConflits([m], ENT, TODAY);
  assert.ok(r.some(([, why]) => /Palais occupé.*U18/.test(why)));
  const ailleurs = away({ comp: 'championnat -13 ans masculins', le: '2027-01-12', h: '19:00' });
  assert.ok(!entConflits([ailleurs], ENT, TODAY).some(([, why]) => /Palais occupé/.test(why)), 'hors Palais : pas d\'occupation');
});

test('entraînements : même entraîneur (Vincent R.)', () => {
  const d3 = mk({ comp: '+16 ans masculins departemental 3', rec: 'ASA MAISONS ALFORT HB 2', le: '2027-01-11', h: '18:30' }); // lundi, pendant l'entraînement U11 C
  assert.ok(entConflits([d3], ENT, TODAY).some(([, why]) => /même entraîneur/.test(why)));
});

test('entraînements : aucun conflit hors créneau, passé, dimanche', () => {
  assert.deepEqual(entConflits([mk({ le: '2027-01-09', h: '14:00' })], ENT, TODAY), [], 'samedi après-midi : libre');
  assert.deepEqual(entConflits([mk({ le: '2026-11-10', h: '19:00' })], ENT, TODAY), [], 'date passée');
  assert.deepEqual(entConflits([mk({ le: '2027-01-10', h: '10:00' })], ENT, TODAY), [], 'dimanche');
  assert.deepEqual(entConflits([mk({ le: '2027-01-09', h: '14:00' })], null, TODAY), [], 'sans données d\'entraînement');
});

test('entraînements : le samedi matin (école de hand) bloque le Palais', () => {
  const m = mk({ le: '2027-01-09', h: '10:00' });
  assert.ok(entConflits([m], ENT, TODAY).some(([, why]) => /Palais occupé.*École/.test(why)));
});

test('entraînements : trajet avant un match à l\'extérieur', () => {
  const m = away({ le: '2027-01-12', h: '20:15', vis: 'ASA MAISONS ALFORT HB' }); // départ 19h15 : pendant l'entraînement de l'équipe (18h-20h)
  assert.ok(entConflits([m], ENT, TODAY).some(([, why]) => /pendant son entraînement/.test(why)));
});
