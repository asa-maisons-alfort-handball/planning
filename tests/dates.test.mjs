// Dates, heures, semaines (assets/dates.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mins, fdc, JOURS_C, add, dow, monOf, wkOf } from '../assets/model.js';

test('heures et dates : utilitaires communs', () => {
  assert.equal(mins('14:30'), 870); assert.equal(mins('9'), 540); assert.equal(mins('09:05'), 545);
  assert.equal(fdc('2027-01-16'), 'Samedi 16 janv.');
  assert.deepEqual(JOURS_C, ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.']);
});
test('dates : semaines, lundis, jours', () => {
  assert.equal(add('2026-12-31', 1), '2027-01-01');
  assert.equal(dow('2027-01-09'), 6); assert.equal(dow('2027-01-10'), 0);
  for (const d of ['2026-09-05', '2026-12-19', '2027-01-09', '2027-06-12']) assert.equal(add(monOf(wkOf(d)), 5), d, 'le samedi de sa semaine');
  assert.equal(wkOf('2027-01-09'), '2027-01'); assert.equal(dow(add(monOf('2027-01'), 5)), 6);
});
