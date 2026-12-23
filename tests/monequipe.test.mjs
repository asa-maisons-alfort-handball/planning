import test from 'node:test';
import assert from 'node:assert/strict';
import { sousTitreEquipes, prochainEq } from '../assets/ui.js';
import { mk, undated, TODAY } from './helpers.mjs';

// « match dans … jours », sous le nom de l'équipe
const sous = list => { const t = list[0].team; return sousTitreEquipes([t], { nx: prochainEq([t], list, TODAY), n: list.length, rang: 1, TODAY }); };
const flou = () => undated({ sem: '2027-02', vis: 'BOIS-COLOMBES' });
const fixe = () => mk({ le: '2027-01-23', sem: '2027-03', vis: 'NOISY' });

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
