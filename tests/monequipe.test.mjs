import test from 'node:test';
import assert from 'node:assert/strict';
import { enteteHtml, prochainEq } from '../assets/ui.js';
import { mk, undated, TODAY } from './helpers.mjs';

globalThis.window = {};
// ligne « Prochain match » de l'en-tête de la page d'équipe
const tuile = list => { const t = list[0].team; return enteteHtml([t], prochainEq([t], list, TODAY), TODAY); };
const flou = () => undated({ sem: '2027-02', vis: 'BOIS-COLOMBES' });
const fixe = () => mk({ le: '2027-01-23', sem: '2027-03', vis: 'NOISY' });

test('Mon équipe : le prochain match est le plus proche, même sans date fixée', () => {
  const h = tuile([flou(), fixe()]);
  assert.match(h, /week-end 16-17 janv\./);
  assert.match(h, /horaire (et salle )?à venir/);
  assert.doesNotMatch(h, /NOISY|Noisy/);
});

test('Mon équipe : un créneau provisoire est annoncé comme tel', () => {
  const h = tuile([{ ...flou(), sug: { d: '2027-01-16', t: 840 } }, fixe()]);
  assert.match(h, /samedi 16 janv\./);
  assert.match(h, /14:00/);
  assert.match(h, /· provisoire/);
});
