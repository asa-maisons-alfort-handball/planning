// En-tête de la page d'équipe et règle « enchaînement serré » (décidés le 20/12/2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clashes, matchsAVenir } from '../assets/ui.js';
import { ENCHAINEMENT, DUR } from '../assets/reglages.js';
import { mk, away, t, TODAY } from './helpers.mjs';

globalThis.window = {};
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
// U11A à domicile (équipe 1), U13A (équipe 1) ; heures de début en « 14:30 »
const u11 = (h, o = {}) => mk({ le: '2027-01-09', h, comp: 'championnat -11 ans masculins', ...o });
const u13 = (h, o = {}) => mk({ le: '2027-01-09', h, comp: 'championnat -13 ans masculins', ...o });
const u13ext = (h, o = {}) => away({ le: '2027-01-09', h, comp: 'championnat -13 ans masculins', ...o });

test('enchaînement serré : marges de 30 min après un match à domicile et de 1 h 30 après un match à l\'extérieur', () => {
  assert.deepEqual(ENCHAINEMENT, { dom: 30, ext: 90 });
  const fin = DUR.U11; // 60 min : le premier match finit à 15:00
  const a = u11('14:00');
  assert.equal(clashes([a, u13('15:29')]).length, 1, 'à domicile : moins de 30 min après la fin');
  assert.equal(clashes([a, u13('15:30')]).length, 0, 'à domicile : 30 min après la fin, rien à signaler');
  assert.equal(fin, 60);
  const b = u13ext('14:00'); // 75 min : fin à 15:15
  assert.equal(clashes([b, u11('16:44', { rec: 'ASA MAISONS ALFORT HB' })]).length, 1, 'à l\'extérieur : moins de 1 h 30 après la fin');
  assert.equal(clashes([b, u11('16:45')]).length, 0, 'à l\'extérieur : 1 h 30 après la fin, rien à signaler');
});

test('enchaînement serré : même heure toujours signalé ; ni même équipe, ni autre jour, ni match sans date', () => {
  assert.equal(clashes([u11('14:00'), u13('14:00')]).length, 1);
  assert.equal(clashes([u13ext('14:00'), u11('14:00')]).length, 1);
  assert.equal(clashes([u11('14:00'), u11('14:30')]).length, 0, 'même équipe');
  assert.equal(clashes([u11('14:00'), u13('14:30', { le: '2027-01-10' })]).length, 0, 'autre jour');
  assert.equal(clashes([u11('14:00'), u13('', { le: '' })]).length, 0, 'sans date');
  const [x, y] = clashes([u13('14:30'), u11('14:00')])[0];
  assert.ok(x.t < y.t, 'le premier match est le plus tôt');
});

test('matchs à venir des équipes suivies : ni passés, ni ceux des autres équipes', () => {
  const up = [u11('14:00'), u13('14:30'), u11('14:00', { le: '2027-01-16' }), mk({ le: '2026-11-07' })];
  assert.equal(matchsAVenir(['U11A', 'U13A'], up, TODAY).length, 3); assert.equal(matchsAVenir(['U11A'], up, TODAY).length, 2);
});

test('haut de page : le même bandeau et la même bande sur toutes les pages, la bande collée en haut', () => {
  const css = read('assets/style.css'), html = read('index.html'), js = read('assets/public.js');
  assert.match(css, /\.bande\{position:sticky;top:0;/); assert.match(css, /\n \.bande\{top:54px;/, 'sous les rubriques sur ordinateur');
  for (const id of ['bandeau', 'bande', 'eqmenu', 'voile']) assert.match(html, new RegExp('id="' + id + '"'));
  for (const v of ['mon-equipe', 'calendrier', 'week-end', 'entrainements', 'match', 'saison']) assert.match(js, new RegExp(`\\n  '?${v}'?(\\(\\) \\{|: \\(\\) =>)`), v + ' : haut de page');
  assert.ok(t('14:00') === 840);
});
test('bandeau à la couleur de l\'équipe : texte lisible sur le bandeau, la bande et l\'onglet actif', async () => {
  const { couleursBandeau, contraste, BANDEAU_DUO, BANDEAU_CLUB } = await import('../assets/model.js');
  const eq = [['N2', 'N2 (Entente)'], ['SEN', 'Seniors R1'], ['SEN', 'Seniors D1'], ['SEN', 'Seniors D3'], ...['U18', 'U15', 'U13', 'U11'].flatMap(k => ['A', 'B', 'C'].map(l => [k, k + l]))];
  for (const [k, n] of eq) { const c = couleursBandeau(k, n); for (const x of ['fond', 'bande', 'actif']) assert.ok(contraste(c[x], c.encre === '#230508' ? c.encre : '#ffffff') >= 4.5, `${n} ${x} : ${contraste(c[x], c.encre)}`); }
  for (const c of [BANDEAU_DUO, BANDEAU_CLUB]) for (const x of ['fond', 'bande', 'actif']) assert.ok(contraste(c[x], c.encre) >= 4.5);
});
