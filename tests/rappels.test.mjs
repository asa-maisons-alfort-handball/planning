// Rappels techniques de l'admin
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rappelJeton } from '../assets/model.js';
import { JETON_EXPIRE } from '../assets/admin/core.js';
import { rappels } from '../assets/admin/rappels.js';

test('jeton : rappel à partir d\'un mois avant l\'expiration', () => {
  assert.equal(rappelJeton('2027-11-07', '2027-12-08'), null);
  assert.deepEqual(rappelJeton('2027-11-08', '2027-12-08'), { debut: '2027-11-08', expire: false });
  assert.equal(rappelJeton('2027-12-08', '2027-12-08').expire, false);
  assert.equal(rappelJeton('2027-12-09', '2027-12-08').expire, true);
});
test('jeton : fins de mois et passage d\'année', () => {
  assert.equal(rappelJeton('2028-12-01', '2028-12-31').debut, '2028-11-30');
  assert.equal(rappelJeton('2029-03-01', '2029-03-31').debut, '2029-02-28');
  assert.equal(rappelJeton('2028-12-20', '2029-01-15').debut, '2028-12-15');
});
test('jeton : bandeau avec la date et le lien, vide avant', () => {
  const el = { innerHTML: '' };
  globalThis.document = { querySelector: s => s === '#rappelTech' ? el : null };
  rappels('2027-11-08', '2027-12-08');
  assert.match(el.innerHTML, /class="rap"/);
  assert.match(el.innerHTML, /avant le 08\/12\/2027/);
  assert.match(el.innerHTML, /href="https:\/\/github\.com\/settings\/personal-access-tokens"/);
  rappels('2027-11-07', '2027-12-08');
  assert.equal(el.innerHTML, '');
  delete globalThis.document;
});
test('jeton : date bien formée, emplacement présent et rappel appelé à l\'affichage', () => {
  assert.match(JETON_EXPIRE, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(readFileSync(new URL('../admin.html', import.meta.url), 'utf8'), /id="rappelTech"/);
  assert.match(readFileSync(new URL('../assets/admin.js', import.meta.url), 'utf8'), /rappels\(\);/);
});
