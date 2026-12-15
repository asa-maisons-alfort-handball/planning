// Rappels techniques de l'admin
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rappelJeton, rappelConges, sauvegardeEnRetard } from '../assets/model.js';
import { JETON_EXPIRE, S } from '../assets/admin/core.js';
import { rappels, lireSauvegardes } from '../assets/admin/rappels.js';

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
  const C = [{ du: '2027-10-23', au: '2027-11-07', m: 'Toussaint' }];
  rappels('2027-11-08', '2027-12-08', C);
  assert.match(el.innerHTML, /class="rap"/);
  assert.match(el.innerHTML, /avant le 08\/12\/2027/);
  assert.match(el.innerHTML, /href="https:\/\/github\.com\/settings\/personal-access-tokens"/);
  rappels('2027-11-07', '2027-12-08', C);
  assert.equal(el.innerHTML, '');
  // vacances de la saison suivante manquantes : rappel à partir du 1er juillet
  rappels('2027-07-01', '2027-12-08', [{ du: '2026-10-17', au: '2026-11-01', m: 'Toussaint' }]);
  assert.match(el.innerHTML, /Vacances scolaires 2027-2028 à ajouter/);
  delete globalThis.document;
});
test('jeton : date bien formée, emplacement présent et rappel appelé à l\'affichage', () => {
  assert.match(JETON_EXPIRE, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(readFileSync(new URL('../admin.html', import.meta.url), 'utf8'), /id="rappelTech"/);
  assert.match(readFileSync(new URL('../assets/admin.js', import.meta.url), 'utf8'), /rappels\(\);/);
});

test('vacances du PDF : rappel dès le 1er juillet si la saison suivante manque', () => {
  const C = [{ du: '2026-10-17', au: '2026-11-01', m: 'Toussaint' }];
  assert.equal(rappelConges('2026-12-14', C), null);
  assert.equal(rappelConges('2027-05-31', C), null);
  assert.equal(rappelConges('2027-07-01', C), '2027-2028');
  assert.equal(rappelConges('2027-09-15', C), '2027-2028');
  assert.equal(rappelConges('2027-07-01', [...C, { du: '2027-10-23', au: '2027-11-07', m: 'Toussaint' }]), null);
});

test('sauvegardes : en retard après 8 jours, ou jamais signalée', () => {
  assert.equal(sauvegardeEnRetard('2026-12-22', '2026-12-14'), false);
  assert.equal(sauvegardeEnRetard('2026-12-23', '2026-12-14'), true);
  assert.equal(sauvegardeEnRetard('2026-12-23', null), true);
});
test('sauvegardes : lecture des dates, alerte pour la seule en retard, silence si GitHub ne répond pas', async () => {
  const el = { innerHTML: '' }, iso = j => new Date(Date.now() - j * 86400000).toISOString().slice(0, 10);
  globalThis.document = { querySelector: s => s === '#rappelTech' ? el : null };
  const rep = (status, t) => ({ ok: status === 200, status, text: async () => t });
  globalThis.fetch = async u => String(u).endsWith('lundi.txt') ? rep(200, iso(2) + '\n') : rep(200, iso(20));
  await lireSauvegardes();
  assert.match(el.innerHTML, /Sauvegarde du jeudi à vérifier/);
  assert.doesNotMatch(el.innerHTML, /du lundi/);
  globalThis.fetch = async u => String(u).endsWith('lundi.txt') ? rep(404, '') : rep(200, '<script>');
  await lireSauvegardes();
  assert.equal(S.SAUV.filter(x => x.date === null).length, 2);
  assert.doesNotMatch(el.innerHTML, /<script>/);
  for (const f of [async () => rep(500, ''), async () => { throw new TypeError('réseau'); }]) {
    globalThis.fetch = f; await lireSauvegardes();
    assert.equal(S.SAUV, null); assert.equal(el.innerHTML, '');
  }
  delete globalThis.document;
});
