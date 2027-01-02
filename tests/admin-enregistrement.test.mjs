// Admin : enregistrement des réglages, garde-fou contre l'écrasement, archive des bilans (assets/admin/core.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, CLES, stOut, lireReglages, reglages, head, commitOnline, avecBilan, Q } from '../assets/admin/core.js';
import { recoder } from '../assets/model.js';
import { readFileSync } from 'node:fs';
import { mk } from './helpers.mjs';

const simule = (refSha, changed) => {
  const calls = [];
  globalThis.fetch = async (url, o = {}) => {
    const u = String(url).replace('https://api.github.com/repos/asa-maisons-alfort-handball/planning', ''), m = o.method || 'GET';
    calls.push(m + ' ' + u);
    const body = u.startsWith('/git/ref/') ? { object: { sha: refSha } } : u.startsWith('/compare/') ? { files: changed.map(filename => ({ filename })) }
      : u.startsWith('/git/commits/') ? { tree: { sha: 't' } } : u === '/git/trees' ? { sha: 't2' } : u === '/git/commits' ? { sha: 'nouveau' } : {};
    return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
  };
  return calls;
};
const F = { 'data/settings.json': { indispos: [] } };

test('réglages : contenu complet de settings.json, changement pris en compte sans toucher à S', () => {
  Object.assign(S, { IND: [{ d: '2027-01-01' }], PRETS: [], RES: [], N2S: null, MAIR: null, COA: null, DEM: [] });
  const o = stOut({ ...S, RES: [{ k: 'x' }] });
  assert.deepEqual(Object.keys(o), ['indispos', 'prets', 'resolus']);
  assert.deepEqual(o.resolus, [{ k: 'x' }]); assert.deepEqual(S.RES, []);
  assert.deepEqual(Object.keys(stOut({ ...S, N2S: { saison: 2027 }, COA: { le: 'x' } })), ['indispos', 'prets', 'resolus', 'n2Envoye', 'coachs']);
  const faits = [{ k: 't:reviennent', sig: '2027-2028', le: '2027-05-03' }];
  assert.deepEqual(stOut({ ...S, FAITS: faits }).faits, faits, 'lignes faites de l\'Accueil gardées à chaque enregistrement');
  assert.deepEqual(stOut({ ...S, DEM: [{ qui: 'HBC Choisy-le-Roi' }] }).demandes, [{ qui: 'HBC Choisy-le-Roi' }], 'démarches écrites seulement s\'il y en a');
});
test('réglages : tout ce qui est lu est réécrit, rien ne se perd d\'un enregistrement à l\'autre', () => {
  const plein = Object.fromEntries(Object.values(CLES).map(c => [c, [c]]));
  assert.deepEqual(stOut({ ...S, ...lireReglages(plein) }), plein);
  assert.deepEqual(stOut({ ...S, ...lireReglages({}) }), { indispos: [], prets: [], resolus: [] });
});
test('import : un match recréé sous un nouveau code est suivi dans tous les réglages, mairie et « Fait » compris', () => {
  const v = { ...S, ...lireReglages({ mairie: { le: '2027-01-04', m: { VIEUX: { k: '2027-01-16|840|Palais des Sports' } } }, faits: [{ k: 't:dem-a', sig: 'change VIEUX 2027-03-13 20:00 dom. ; AUTRE ', le: '2027-01-04' }] }) };
  const R = recoder(reglages(v), [{ de: 'VIEUX', vers: 'NEUF' }]);
  assert.deepEqual(Object.keys(R.MAIR.m), ['NEUF'], 'sinon le match serait « retiré » puis « ajouté » en rouge sur le planning de la mairie');
  assert.equal(R.FAITS[0].sig, 'change NEUF 2027-03-13 20:00 dom. ; AUTRE ', 'sinon la ligne faite reviendrait');
  assert.match(readFileSync(new URL('../assets/admin/importer.js', import.meta.url), 'utf8'), /recoder\(\{ \.\.\.reglages\(\)/, 'l\'import passe par la liste complète des réglages');
});
test('enregistrement : main inchangée depuis la lecture → commit, et la version suivie avance', async () => {
  head.sha = 'lu'; const c = simule('lu', []);
  await commitOnline(F, 'm');
  assert.ok(c.includes('PATCH /git/refs/heads/main')); assert.ok(!c.some(x => x.includes('/compare/'))); assert.equal(head.sha, 'nouveau');
});
test('enregistrement : données modifiées ailleurs depuis la lecture → refus (409), rien d\'écrit', async () => {
  for (const autre of ['data/settings.json', 'data/planning.json']) {
    head.sha = 'lu'; const c = simule('ailleurs', ['assets/style.css', autre]);
    await assert.rejects(commitOnline(F, 'm'), e => e.status === 409);
    assert.ok(!c.some(x => x.startsWith('POST') || x.startsWith('PATCH')), autre); assert.equal(head.sha, 'lu');
  }
});
test('enregistrement : seul le code a changé depuis la lecture → commit accepté', async () => {
  head.sha = 'lu'; const c = simule('ailleurs', ['assets/style.css', 'README.md']);
  await commitOnline(F, 'm'); assert.ok(c.includes('PATCH /git/refs/heads/main'));
});
test('enregistrement : envoi hors ligne (force) ou version inconnue → pas de contrôle', async () => {
  head.sha = 'lu'; let c = simule('ailleurs', ['data/settings.json']); await commitOnline(F, 'm', true); assert.ok(c.includes('PATCH /git/refs/heads/main'));
  head.sha = null; c = simule('ailleurs', ['data/settings.json']); await commitOnline(F, 'm'); assert.ok(c.includes('PATCH /git/refs/heads/main'));
});
test('archive : hors ligne sans copie sur cet appareil, rien n\'est écrit (les saisons précédentes seraient effacées)', () => {
  const v = { ...S, ST: { up: [], past: [mk({ le: '2026-11-07', scr: '30', scv: '20' })] }, IND: [], PRETS: [], DEM: [], BIL: { saisons: { '2025-2026': { matchs: [{ code: 'X' }] } } } };
  Object.assign(S, v);
  const sans = avecBilan(v);
  if (!Q.has('data/bilans.json')) { assert.deepEqual(sans.fichiers, {}); assert.equal(sans.BIL, S.BIL); }
  Q.remember('data/bilans.json', JSON.stringify(S.BIL));
  const avec = avecBilan(v);
  assert.ok(avec.fichiers['data/bilans.json'], 'archive écrite une fois la copie présente');
  assert.ok(avec.BIL.saisons['2025-2026'], 'saison précédente conservée');
});
