import test from 'node:test';
import assert from 'node:assert/strict';
import { enteteHtml, prochainEq } from '../assets/ui.js';
import { mk, undated, TODAY } from './helpers.mjs';

globalThis.window = {};
// ligne « Prochain match » de l'en-tête de la page d'équipe
const tuile = list => { const t = list[0].team; return enteteHtml([t], prochainEq([t], list, TODAY), TODAY); };
const flou = () => undated({ sem: '2027-02', vis: 'BOIS-COLOMBES' });
const fixe = () => mk({ le: '2027-01-23', sem: '2027-03', vis: 'NOISY' });

test('Mon équipe : le prochain match est un match fixé, jamais un match sans date', () => {
  const h = tuile([flou(), fixe()]);
  assert.match(h, /samedi 23 janv\./);
  assert.match(h, /Noisy/);
  assert.doesNotMatch(h, /week-end 16-17 janv\.|horaire (et salle )?à venir/);
});

test('Mon équipe : un créneau provisoire n\'est jamais le prochain match', () => {
  const h = tuile([{ ...flou(), sug: { d: '2027-01-16', t: 840 } }, fixe()]);
  assert.match(h, /samedi 23 janv\./);
  assert.doesNotMatch(h, /provisoire|16 janv\./);
});

test('Mon équipe : sans match fixé, « Aucun match fixé »', () => {
  assert.match(tuile([flou()]), /Aucun match fixé/);
});
