// Imports Gesthand : différences et message WhatsApp (assets/imports.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { raw } from './helpers.mjs';
import { diff, waText, changementsRecents, cumulerChangements, majLimites, limiteSaisie } from '../assets/model.js';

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
  const CH = { at: '2026-12-12T10:00:00Z', items: [{ ty: 'nouveau', team: 'U11A', home: true, opp: 'X', txt: 'sam. 09/01 à 14:00' }, { ty: 'modif', team: 'Seniors D1', home: false, opp: 'Y', txt: 'sam. 16/01 à 20:00 (avant : sam. 16/01 à 19:00)' }], results: [] };
  const t = waText(CH, 'https://site/');
  assert.match(t, /\*Nouveaux matchs\*/); assert.match(t, /\*Changements\*/); assert.match(t, /U11A contre X/); assert.match(t, /Seniors D1 à Y/); assert.match(t, /https:\/\/site\/$/);
  assert.match(waText({ at: CH.at, items: [], results: [] }, 'u'), /Pas de changement/);
  assert.match(waText({ at: '', items: [], results: [] }), /prêt après le prochain import/);
});

test('diff : la date du match est gardée dans le changement', () => {
  assert.equal(diff([], [raw({ code: 'D1', le: '2027-01-09' })], [], []).items[0].le, '2027-01-09');
});
test('changements affichés sur Mon équipe : 6 jours, match pas passé, pas masqué', () => {
  const CH = { at: '2026-12-19T12:18:12Z', items: [
    { ty: 'nouveau', team: 'U18A', opp: 'Nogent', home: true, txt: 'sam. 19/12 à 17:00 · PALAIS' },
    { ty: 'conclu', team: 'U18A', opp: 'Stella', home: false, txt: 'sam. 09/01 à 14:30' },
    { ty: 'conclu', team: 'U11A', opp: 'Autre', home: false, le: '2027-01-16', txt: 'sam. 16/01 à 14:00' }] };
  const ids = (today, lus) => changementsRecents(CH, ['U18A'], today, 6, lus).map(c => c.opp);
  assert.deepEqual(ids('2026-12-19'), ['Nogent', 'Stella']);
  assert.deepEqual(ids('2026-12-20'), ['Stella'], 'match passé (date lue dans le texte des anciens imports)');
  assert.deepEqual(ids('2026-12-25'), ['Stella'], 'jour 6 : encore affiché');
  assert.deepEqual(ids('2026-12-26'), [], 'jour 7 : disparu');
  assert.deepEqual(ids('2026-12-20', [changementsRecents(CH, ['U18A'], '2026-12-20', 6)[0].id]), [], 'masqué par le visiteur');
  assert.deepEqual(changementsRecents(CH, ['U11A'], '2026-12-20', 6).map(c => c.opp), ['Autre'], 'autres équipes ignorées');
  assert.deepEqual(changementsRecents({}, ['U18A'], '2026-12-20', 6), []);
});

test('Mon équipe : les changements des imports successifs s\'accumulent, chacun jusqu\'à 6 jours', () => {
  const a = { ty: 'nouveau', team: 'U18A', opp: 'Nogent', home: true, le: '2027-01-30', code: 'N1', txt: 'sam. 30/01 à 17:00' };
  const b = { ty: 'conclu', team: 'U18A', opp: 'Stella', home: false, le: '2027-01-09', code: 'S1', txt: 'sam. 09/01 à 14:30' };
  const c = { ty: 'modif', team: 'U18A', opp: 'Nogent', home: true, le: '2027-01-30', code: 'N1', txt: 'sam. 30/01 à 18:00 (avant : sam. 30/01 à 17:00)' };
  let CH = { at: '2026-12-19T10:00:00Z', items: [a], results: [] }; // ancien fichier, sans cumul
  CH = { at: '2026-12-21T10:00:00Z', items: [b], cumul: cumulerChangements(CH, [b], '2026-12-21T10:00:00Z', 6) };
  assert.deepEqual(changementsRecents(CH, ['U18A'], '2026-12-21', 6).map(x => x.opp), ['Stella', 'Nogent'], 'nouveautés d\'abord, anciennes gardées');
  assert.equal(CH.items.length, 1, '`items` (message WhatsApp) reste celui du dernier import');
  CH = { at: '2026-12-22T10:00:00Z', items: [c], cumul: cumulerChangements(CH, [c], '2026-12-22T10:00:00Z', 6) };
  assert.deepEqual(changementsRecents(CH, ['U18A'], '2026-12-22', 6).map(x => x.ty), ['modif', 'conclu'], 'un match modifié remplace son ancienne information');
  assert.deepEqual(changementsRecents(CH, ['U18A'], '2026-12-28', 6).map(x => x.ty), ['modif'], 'le « date fixée » du 21/12 a 7 jours : disparu ; celui du 22/12 reste');
  assert.equal(cumulerChangements(CH, [], '2026-12-30T10:00:00Z', 6).length, 0, 'tout est périmé');
});

test('dates limites de saisie : match reconnu sans code, saison ignorée, anciennes gardées', () => {
  const m = { code: 'L1', comp: 'championnat -11 ans masculins', j: '5', rec: 'ASA MAISONS-ALFORT HB', vis: 'THIAIS HBC 2', sem: '2027-03', le: '', h: '' };
  const l = { comp: 'CHAMPIONNAT -11 ANS MASCULINS 2026-2027', j: '5', rec: 'ASA MAISONS-ALFORT HB', vis: 'THIAIS HBC 2', lim: '2027-01-02' };
  assert.deepEqual(majLimites(null, [l], [m]), { L1: '2027-01-02' });
  assert.deepEqual(majLimites(null, [{ ...l, j: '6' }, { ...l, vis: 'THIAIS HBC' }], [m]), {}, 'autre journée ou autre équipe');
  assert.deepEqual(majLimites(null, [l, { ...l, lim: '2027-01-09' }], [m]), {}, 'deux dates différentes : on ne choisit pas');
  assert.deepEqual(majLimites({ L1: '2027-01-02', X: '2027-01-02' }, [], [m]), { L1: '2027-01-02' }, 'gardée, disparus retirés');
  assert.deepEqual(majLimites(null, [{ ...l, rec: 'THIAIS HBC 2', vis: m.rec }], [{ ...m, rec: 'THIAIS HBC 2', vis: m.rec }]), {}, 'extérieur ignoré');
});
test('date limite d\'un match : celle de Gesthand, sinon 3 semaines avant', () => {
  const m = { code: 'L1', wk: '2027-03' };
  assert.deepEqual(limiteSaisie(m, { L1: '2026-12-01' }), { d: '2026-12-01', estimee: false });
  assert.deepEqual(limiteSaisie(m, null), { d: '2027-01-02', estimee: true });
});
