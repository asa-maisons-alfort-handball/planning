// Classements de la fédération : lecture, panne, affichage (scripts/ffhb-core.js, assets/ui.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classementHtml, sourceClassement } from '../assets/ui.js';
import { ffhbClassement, lireClassements, fusionClassements, fusionMatchs } from '../scripts/ffhb-core.js';
import { FFHB_EQUIPES } from '../assets/reglages.js';

globalThis.window = {};
const json = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));

test('classement : notre ligne en évidence, lien vers la fédération, faute de données un message', () => {
  const C = { at: '2026-12-20T18:00:00Z', url: 'https://www.ffhandball.fr/x/equipe-1/', poule: 'DEPARTEMENTALE 3 POULE B', rows: [{ p: 1, e: 'AUTRE', pts: 6, j: 2, g: 2, n: 0, d: 0, diff: 10 }, { p: 2, e: 'ASA MAISONS ALFORT HB', pts: 4, j: 2, g: 1, n: 0, d: 1, diff: -2, nous: true }] };
  const h = classementHtml('U13A', 'U13', C) + sourceClassement([C]);
  assert.equal((h.match(/class="nous"/g) || []).length, 1);
  assert.match(h, /Départementale 3 poule B/); assert.match(h, /href="https:\/\/www\.ffhandball\.fr\/x\/equipe-1\/"/); assert.match(h, /\+10/);
  assert.match(h, /relevé le 20 déc\./); assert.match(classementHtml('U13A', 'U13', null), /pas encore disponible/);
  C.rows[1].e = 'ENT. MAISONS-ALFORT - ST-MAUR 1B'; assert.match(classementHtml('Seniors R1', 'SEN', C), /ENT\. MAISONS-ALFORT STELLA/);
});

test('fédération : le classement est lu dans la page « équipe », notre ligne repérée par l\'équipe de la page', async () => {
  const attr = o => `<smartfire-component attributes="${JSON.stringify(o).replace(/"/g, '&quot;')}"></smartfire-component>`;
  const html = attr({ selected_equipe: { id: '42' }, selected_poule: { libelle: 'POULE 2' } }) + attr({ classements: [
    { place: '2', equipe_libelle: 'ASA  MAISONS ALFORT HB 2', equipeId: '42', point: '4', joue: '2', gagne: '1', nul: '0', perdu: '1', butPlus: '30', butMoins: '28', diff: '2' },
    { place: '1', equipe_libelle: 'L&#039;HAY', equipeId: '7', point: '6', joue: '2', gagne: '2', nul: '0', perdu: '0', butPlus: '40', butMoins: '20', diff: '20' }] });
  const c = await ffhbClassement(async () => html, 'u');
  assert.equal(c.poule, 'POULE 2');
  assert.deepEqual(c.rows.map(r => r.p), [1, 2]);
  assert.equal(c.rows[0].e, "L'HAY");
  assert.equal(c.rows[1].e, 'ASA MAISONS ALFORT HB 2');
  assert.equal(c.rows[1].nous, true); assert.equal(c.rows[0].nous, undefined);
  assert.equal(c.rows[1].pts, 4); assert.equal(c.rows[1].diff, 2);
  await assert.rejects(ffhbClassement(async () => attr({ autre: 1 }), 'u'), /aucun classement/);
});

test('fédération : une lecture ratée garde l\'ancien classement avec son ancienne date', async () => {
  const page = `<x attributes="${JSON.stringify({ classements: [{ place: '1', equipe_libelle: 'A', equipeId: '1' }] }).replace(/"/g, '&quot;')}"></x>`;
  const lire = async u => { if (u !== 'ok') throw new Error('panne'); return page; };
  const prev = { equipes: { B: { at: '2026-12-01', url: 'ko', rows: [] }, C: { at: '2026-12-01', url: 'ancienne poule', rows: [] } } };
  const { equipes, ko } = await lireClassements(lire, { A: 'ok', B: 'ko', C: 'ko' }, prev, '2026-12-21');
  assert.equal(equipes.A.at, '2026-12-21'); assert.equal(equipes.B.at, '2026-12-01');
  assert.equal(equipes.C, undefined, 'poule changée : pas le classement d\'une autre poule');
  assert.deepEqual(ko, ['B', 'C']);
  assert.equal(equipes.B.panne, true); assert.equal(equipes.A.panne, undefined);
  const apres = await lireClassements(lire, { B: 'ok' }, { equipes }, '2026-12-22');
  assert.equal(apres.equipes.B.panne, undefined, 'fédération revenue : plus de bandeau');
});

test('panne de la fédération : on repart du dernier classement et des derniers matchs publiés, pas de ceux du dépôt', () => {
  const c = (at, n = 1) => ({ at, rows: Array(n).fill({}) }), d = { equipes: { A: c('2026-12-20'), B: c('2026-12-20') } };
  const r = fusionClassements(d, { equipes: { A: c('2026-12-25'), B: c('2026-12-10') } }).equipes;
  assert.equal(r.A.at, '2026-12-25'); assert.equal(r.B.at, '2026-12-20', 'dépôt plus récent : gardé');
  assert.deepEqual(fusionClassements(d, null).equipes, d.equipes, 'site en ligne injoignable');
  assert.equal(fusionClassements(d, { equipes: { A: c('2026-12-25', 0) } }).equipes.A.at, '2026-12-20', 'classement vide ignoré');
  const m = (at, s = 'R1') => ({ at, sources: [s], up: [], past: [] });
  assert.equal(fusionMatchs(m('2026-12-09'), m('2026-12-25')).at, '2026-12-25');
  assert.equal(fusionMatchs(m('2026-12-09'), m('2026-12-25', 'D1')).at, '2026-12-09', 'équipes suivies changées');
  assert.equal(fusionMatchs(m('2026-12-09'), null).at, '2026-12-09');
});

test('panne de la fédération : bandeau d\'explication au-dessus du classement figé, seulement dans ce cas', () => {
  const C = { at: '2026-12-20T18:00:00Z', url: 'u', rows: [{ p: 1, e: 'A', pts: 1, j: 1, g: 0, n: 0, d: 1, diff: 0 }] };
  assert.doesNotMatch(classementHtml('U13A', 'U13', C), /figé/);
  assert.match(classementHtml('U13A', 'U13', { ...C, panne: true }), /class="info">[^<]*figé au 20 décembre et se mettra à jour/);
});

test('fédération : adresses des équipes et classements publiés cohérents', () => {
  for (const [t, u] of Object.entries(FFHB_EQUIPES)) assert.match(u, /^https:\/\/www\.ffhandball\.fr\/competitions\/saison-[\w-]+\/(national|regional|departemental)\/[\w-]+\/equipe-\d+\/$/, t);
  const C = json('data/classements.json');
  for (const [t, c] of Object.entries(C.equipes)) {
    assert.ok(FFHB_EQUIPES[t], t + ' : équipe absente de FFHB_EQUIPES');
    // relu chaque nuit sur la fédération avant les tests : on ne vérifie que la forme (pénalités et forfaits changent les points)
    assert.ok(c.rows.filter(r => r.nous).length <= 1, t + ' : une seule ligne « nous » au plus');
    for (const r of c.rows) for (const k of ['p', 'pts', 'j', 'g', 'n', 'd', 'diff']) assert.equal(typeof r[k], 'number', t + ' : ' + k);
  }
});

test('R1 : une date fixée, déplacée ou retirée est notée avec le jour de la lecture, puis gardée', async () => {
  const { suivreDates } = await import('../scripts/ffhb-core.js');
  const m = (code, le = '', h = '', comp = 'r1') => ({ code, le, h, comp });
  const un = suivreDates([m('A'), m('B', '2027-01-23', '20:30')], [m('A', '2027-01-30', '20:30'), m('B', '2027-01-23', '20:30'), m('C', '2027-02-06', '18:00', 'coupe')], [], '2026-12-29T12:00:00Z');
  assert.deepEqual(un, [{ code: 'A', le: '2027-01-30', h: '20:30', avantLe: '', avantH: '', vu: '2026-12-29' }]);
  // lecture suivante sans changement : le jour de la découverte est conservé
  assert.deepEqual(suivreDates([m('A', '2027-01-30', '20:30')], [m('A', '2027-01-30', '20:30')], un, '2027-01-02T04:00:00Z'), un);
  assert.equal(suivreDates([m('A', '2027-01-30', '20:30')], [m('A')], un, '2027-01-02T04:00:00Z')[0].le, '');
  assert.deepEqual(suivreDates([], [], un, '2027-02-01T04:00:00Z'), []);
});
