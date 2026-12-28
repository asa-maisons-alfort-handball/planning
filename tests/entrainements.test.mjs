// Vues des entraînements, site public et admin (assets/entrainements-public.js, assets/admin/entrainements-vues.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { entrainementsHtml, VUES } from '../assets/entrainements-public.js';
import { VUES_ENTR, parCoach } from '../assets/entrainements-vues.js';
import { vuesEntr, phraseEntr } from '../assets/admin/entrainements-vues.js';
import { ENTR } from './helpers.mjs';
import { contraintes } from '../assets/admin/contraintes.js';

globalThis.window = {};

test('entraînements publics : noms des entraîneurs dans la seule vue Par entraîneur, équipes non suivies en gris', () => {
  const E = ENTR, noms = E.equipes.flatMap(e => e.coachs), mine = new Set(['U13A']), vue = (v, o) => entrainementsHtml(E, { vue: v, jour: 1, salle: '' }, { mine, ...o });
  assert.deepEqual(VUES.map(v => v[0]), VUES_ENTR, 'mêmes vues et même ordre que dans l\'admin');
  for (const v of ['equipe', 'jour', 'salle', 'globale']) for (const n of noms) assert.ok(!vue(v).includes(n), v + ' : ' + n);
  const pub = vue('coach'); for (const n of noms) assert.ok(pub.includes(n), 'coach : ' + n);
  assert.doesNotMatch(pub, /joue en|préfère|enchaîne/, 'ni contrainte ni enchaînement côté public');
  for (const v of ['jour', 'salle', 'coach']) { assert.match(vue(v), /#e1e4e9/, v); assert.doesNotMatch(vue(v, { vif: false }), /#e1e4e9/, v + ' : interrupteur coupé'); }
  assert.match(vue('globale'), /#dde1e7/); assert.match(vue('equipe'), /Votre équipe.*Toutes les équipes/s); assert.doesNotMatch(vue('equipe'), /data-vif|NaN/);
  assert.doesNotMatch(entrainementsHtml(E, { vue: 'jour', jour: 1 }, { mine: new Set() }), /data-vif|#e1e4e9/, 'aucune équipe suivie');
  assert.match(vuesEntr(E, { vue: 'equipe', jour: 1, salle: '' }, { coachs: true }), /Entraîneurs/);
});

test('entraînements : vue Par entraîneur entre Par salle et Vue globale, créneau partagé en une tuile, enchaînement signalé', () => {
  assert.deepEqual(VUES_ENTR, ['equipe', 'jour', 'salle', 'coach', 'globale']);
  assert.deepEqual([...readFileSync(new URL('../admin.html', import.meta.url), 'utf8').matchAll(/<button type="button" data-vue="(\w+)"/g)].map(m => m[1]), VUES_ENTR);
  const c = (team, j, t0, t1, coachs = ['A']) => ({ team, label: team, coachs, j, t0, t1, s: 'PDS', n: '' });
  const [a] = parCoach([c('U11C', 1, 1080, 1155), c('Seniors D3', 1, 1200, 1320), c('X', 6, 540, 660), c('Y', 6, 540, 660)]);
  assert.equal(a.cr.length, 3); assert.equal(a.cr[2].groupes.length, 2); assert.equal(a.enchaine.length, 1);
  assert.equal(parCoach([c('U11C', 1, 600, 660), c('U13A', 1, 900, 960)])[0].enchaine.length, 0, 'plus d\'une heure d\'écart');
  const E = ENTR;
  assert.match(phraseEntr(E, 'coach'), /Paul Z\. enchaîne deux groupes le lundi au Palais\./); assert.doesNotMatch(vuesEntr(E, 'coach'), /joue en|préfère/, 'pas de contrainte sur la page des entraînements');
});

test('contraintes des coachs (Disponibilités) : équipe, entraîneur et phrase', () => {
  const [a, b] = contraintes(ENTR, [{ team: 'U13A', type: 'eviter', avec: 'Seniors R1', avant: 90, apres: 0 }, { team: 'U11C', type: 'prefere', libelle: 'dimanche matin' }]);
  assert.equal(a.court, 'joue en R1'); assert.match(a.phrase, /marge de 1 h 30 avant\. Un déplacement de la R1 bloque toute la journée/);
  assert.equal(b.court, 'préfère le dimanche matin'); assert.equal(b.consulter, true);
});

test('entraînements de l\'admin : « Muscu », six jours à la suite, « Libre », note des créneaux selon disponibilité', () => {
  const E = ENTR;
  for (const v of VUES_ENTR) { const h = vuesEntr(E, v); assert.doesNotMatch(h, />Musculation<|undefined|NaN/, v); if (v !== 'coach') assert.match(h, /Muscu/, v); assert.match(h, /\* selon disponibilité/, v); }
  assert.equal(vuesEntr(E, 'jour').match(/class="a-sec"/g).length, 6);
  assert.match(vuesEntr(E, 'globale'), /Libre : Delacroix/);
  assert.equal(phraseEntr(E, 'salle'), '10 créneaux par semaine, dans 3 salles.');
});
