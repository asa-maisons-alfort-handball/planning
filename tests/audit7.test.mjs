// Septième audit (27/12/2026) : règles écrites une seule fois, README à jour
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { EQUIPES_ENTENTE, MOIS_L } from '../assets/model.js';
import { PIC } from '../assets/ui.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const js = ['assets', 'assets/admin', 'scripts'].flatMap(d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => /\.m?js$/.test(f)).map(f => d + '/' + f));

test('équipes de l\'entente : une seule liste, lue par la fiche d\'un match et par les affiches', () => {
  assert.deepEqual(EQUIPES_ENTENTE, ['N2 (Entente)', 'Seniors R1']);
  for (const f of ['assets/pages-matchs.js', 'assets/affiches.js']) assert.match(read(f), /EQUIPES_ENTENTE\.includes\(/, f);
});
test('mois en toutes lettres et jours : écrits une seule fois, dans dates.js', () => {
  assert.equal(MOIS_L.length, 12); assert.equal(MOIS_L[7], 'août');
  assert.deepEqual(js.filter(f => /'janvier',\s*'février'/.test(read(f))), ['assets/dates.js']);
  assert.deepEqual(js.filter(f => /'dimanche',\s*'lundi'/.test(read(f))), ['assets/dates.js']);
});
test('README : cite toutes les rubriques du site public', () => {
  const noms = [...read('index.html').matchAll(/class="rub"[^\n]*<span[^>]*>([^<]+)<\/span><\/a>/g)].map(x => x[1]), l = read('README.md').split('\n').find(x => x.startsWith('- **Site public**'));
  assert.equal(noms.length, 4);
  for (const n of noms) assert.ok(l.includes(`« ${n} »`), n);
});
test('plot : le même, uni, sur les tuiles d\'entraînement et dans l\'onglet', () => {
  const onglet = read('index.html').split('\n').find(x => x.includes('data-v="entrainements"'));
  for (const [, d] of PIC.plot.matchAll(/ d="([^"]+)"/g)) assert.ok(onglet.includes(`d="${d}"`), d);
  assert.equal([...PIC.plot.matchAll(/<path/g)].length, 2);
});
