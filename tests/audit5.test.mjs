// Défauts corrigés au cinquième audit (22/12/2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changerStatut, majArchive, bilan, analyse, avecCreneaux } from '../assets/model.js';
import { DATA } from '../assets/admin/core.js';
import { undated, away, TODAY } from './helpers.mjs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('démarche passée directement de « À envoyer » à « Acceptée » : comptée dans le bilan', () => {
  const d = changerStatut({ ty: 'juilliottes', st: 'envoyer', codes: [] }, 'acceptee', '2026-12-22');
  assert.deepEqual([d.env, d.fin], ['2026-12-22', '2026-12-22']);
  assert.equal(bilan(majArchive({}, { demandes: [d] }, '2026-12-22').saisons['2026-2027']).demandes[0].ok, 1);
  // la date d'envoi déjà connue ne change pas ; un retour à « À envoyer » l'efface
  assert.equal(changerStatut({ ty: 'report', st: 'attente', env: '2026-12-01' }, 'acceptee', '2026-12-22').env, '2026-12-01');
  const r = changerStatut({ ty: 'report', st: 'refusee', env: '2026-12-01', rel: '2026-12-08', fin: '2026-12-10' }, 'envoyer', '2026-12-22');
  assert.ok(!('env' in r) && !('rel' in r) && !('fin' in r));
});

test('site public : un créneau décidé un autre week-end range le match à sa vraie semaine', () => {
  const m = undated(), UP = [m, away({ code: 'EXT', le: '', h: '' })], voir = le => avecCreneaux(UP, analyse(UP, [], TODAY, null, [{ code: m.code, le, h: '16:00' }]).sug, TODAY);
  const [a, b] = voir('2027-04-24');
  assert.deepEqual([a.wk, a.sug.d], ['2027-16', '2027-04-24']); assert.equal(b.sug, undefined, 'extérieur : jamais de créneau');
  assert.equal(m.wk === '2027-16', false); assert.equal(m.sug, undefined, 'la liste de départ ne change pas');
  // décidé, jamais saisi, date passée : plus rien d'annoncé, le match reste à sa semaine de Gesthand
  const [p] = voir('2026-01-03'); assert.equal(p.sug, undefined); assert.equal(p.wk, m.wk);
});

test('hors ligne : chaque fichier de données a un nom lisible dans le message de conflit', () => {
  const src = read('assets/admin/hors-ligne.js'); for (const f of DATA) assert.ok(src.includes(`'${f}': `), f);
});

test('site public : l\'historique du navigateur garde la profondeur (bouton Retour des fiches)', () => {
  assert.doesNotMatch(read('assets/public.js'), /replaceState\(null/, 'passer par adresse() : sinon « Retour » quitte le site');
});
