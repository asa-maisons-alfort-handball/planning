// Page « Mon équipe » : en-tête, prochain match, tuiles, résultats, enchaînement serré (assets/ui.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { sousTitreEquipes, prochainEq, titreEquipes, resultatsEq, teamHtml, sansMatch, tuileMatch, clashes, matchsAVenir } from '../assets/ui.js';
import { ENCHAINEMENT, DUR } from '../assets/reglages.js';
import { mk, away, undated, TODAY } from './helpers.mjs';

globalThis.window = {};
// « match dans … jours », sous le nom de l'équipe
const sous = list => { const t = list[0].team; return sousTitreEquipes([t], { nx: prochainEq([t], list, TODAY), n: list.length, rang: 1, TODAY }); };
const flou = () => undated({ sem: '2027-02', vis: 'BOIS-COLOMBES' });
const fixe = () => mk({ le: '2027-01-23', sem: '2027-03', vis: 'NOISY' });
// U11A à domicile (équipe 1), U13A (équipe 1) ; heures de début en « 14:30 »
const u11 = (h, o = {}) => mk({ le: '2027-01-09', h, comp: 'championnat -11 ans masculins', ...o });
const u13 = (h, o = {}) => mk({ le: '2027-01-09', h, comp: 'championnat -13 ans masculins', ...o });
const u13ext = (h, o = {}) => away({ le: '2027-01-09', h, comp: 'championnat -13 ans masculins', ...o });

test('Mon équipe : le prochain match est un match fixé, jamais un match sans date ni un créneau provisoire', () => {
  const j = Math.round((new Date('2027-01-23') - new Date(TODAY)) / 864e5);
  assert.equal(sous([flou(), fixe()]), `1re de sa poule · match dans ${j} jours`);
  assert.equal(sous([{ ...flou(), sug: { d: '2027-01-16', t: 840 } }, fixe()]), `1re de sa poule · match dans ${j} jours`);
});

test('Mon équipe : sans match fixé, « aucun match fixé » ; le jour même et la veille en toutes lettres', () => {
  assert.equal(sous([flou()]), '1re de sa poule · aucun match fixé');
  const le = d => sousTitreEquipes(['U13A'], { nx: { le: d }, n: 1, rang: 3, TODAY });
  assert.equal(le(TODAY), '3e de sa poule · match aujourd\'hui');
});

test('Mes équipes : nombre de matchs à venir et prochain match, sans rang', () => {
  assert.equal(sousTitreEquipes(['Seniors R1', 'U13A'], { nx: null, n: 12, rang: 1, TODAY }), '12 matchs à venir');
  assert.match(sousTitreEquipes(['Seniors R1', 'U13A'], { nx: fixe(), n: 12, TODAY }), /^12 matchs à venir · prochain dans \d+ jours$/);
});

test('haut de page : le nom ouvre le choix des équipes, une pastille par équipe quand il y en a deux', () => {
  assert.match(titreEquipes(['U13A'], { cats: { U13A: 'U13' } }), /data-menu.*>U13A<svg/);
  const h = titreEquipes(['Seniors R1', 'U13A'], { cats: { 'Seniors R1': 'SEN', U13A: 'U13' } });
  assert.equal(h.match(/<i style="background:/g).length, 2); assert.match(h, /R1<em>\+<\/em>.*U13A/);
});

test('Mes équipes : un titre par week-end, « même jour », week-ends sans match sur une ligne', () => {
  const m = (team, le, o = {}) => mk({ le, sem: '', comp: `championnat ${team} ans masculins`, ...o });
  const up = [m('-13', '2027-01-09', { h: '15:00' }), m('-11', '2027-01-09', { h: '20:00' }), m('-13', '2027-02-06')];
  const h = teamHtml(['U13A', 'U11A'], up, [], TODAY);
  assert.match(h, /9-10 janv\..*class="fort">2 matchs · même jour/s); assert.match(h, /Pas de match les 16-17, 23-24 et 30-31 janv\./); assert.doesNotMatch(h, /Enchaînement serré/);
  assert.match(teamHtml(['U13A', 'U11A'], [m('-13', '2027-01-09', { h: '15:00' }), m('-11', '2027-01-09', { h: '16:00' })], [], TODAY), /Enchaînement serré sam\. 9 janv\./);
  assert.equal(sansMatch(['2027-05', '2027-09']), 'Pas de match les 6-7 févr. et 6-7 mars'); assert.equal(sansMatch(['2027-05']), 'Pas de match les 6-7 févr.');
});

test('derniers résultats : cinq tuiles, les autres matchs joués repliés dessous avec le bilan', () => {
  const l = [21, 14, 7].map((d, i) => mk({ code: 'C' + i, le: `2026-11-${String(d).padStart(2, '0')}`, scr: i ? '20' : '8', scv: '12' }));
  const h = resultatsEq(l); assert.equal(h.split('class="tuile joue"').length, 4); assert.doesNotMatch(h, /<details/);
  const six = resultatsEq([...l, ...l]); assert.match(six, /6 matchs, 4 victoires, 0 nul, 2 défaites/); assert.equal(six.split('<details')[0].split('class="tuile joue"').length, 6);
  assert.equal(resultatsEq([]), '');
});

test('tuile de match : heure, provisoire, sans date, score', () => {
  const f = tuileMatch(mk({ code: 'A1', le: '2027-01-09', h: '15:15' })); assert.match(f, /href="#match=A1"/); assert.match(f, /sam\. 9<.*<b>15:15<\/b>/); assert.doesNotMatch(f, /prov/); assert.match(f, /tuile-b dom/);
  const p = tuileMatch({ ...undated({ sem: '2027-04' }), sug: { d: '2027-01-31', t: 600 } }); assert.match(p, /class="tuile prov"/); assert.match(p, /dim\. 31<.*<b>10:00/); assert.match(p, /date et heure provisoires/);
  const s = tuileMatch(undated({ sem: '2027-04' })); assert.match(s, /prov flou/); assert.match(s, /w\.-e\. 30-31/); assert.match(s, /<b>sans date<\/b>/);
  const r = tuileMatch(mk({ le: '2026-12-12', scr: '37', scv: '10' }), { past: true }); assert.match(r, /<b>37-10<\/b>/); assert.match(r, /r-v">victoire/);
});

test('match joué : date avec le mois et carré clair ; « U18A » affiché « U18 »', () => {
  const j = tuileMatch({ ...mk({ code: 'J1', le: '2026-12-19', h: '15:15', scr: '21', scv: '50' }), team: 'U18A', k: 'U18' }, { past: true });
  assert.match(j, /class="tuile joue"/); assert.match(j, /"tuile-h">19 déc\./); assert.match(j, />U18</);
});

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
