// Cas relevés lors de l'audit du 14/12/2026
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { mins, fdc, JOURS_C, aScore, resultat } from '../assets/model.js';
import { score } from '../assets/ui.js';
import { stOut, S } from '../assets/admin/core.js';
import { versionImports } from '../scripts/versions.mjs';
import { mk } from './helpers.mjs';

test('match passé sans score (reporté) : ni « Nul », ni NaN', () => {
  const m = mk({ le: '2026-11-07' });
  assert.equal(aScore(m), false);
  assert.equal(score(m).r, '');
  assert.equal(resultat(m), '');
  assert.equal(score(mk({ scr: '30', scv: '30' })).r, 'n');
  assert.equal(score(mk({ scr: '31', scv: '28' })).txt, '31–28');
});
test('heures et dates : utilitaires communs', () => {
  assert.equal(mins('14:30'), 870); assert.equal(mins('9'), 540); assert.equal(mins('09:05'), 545);
  assert.equal(fdc('2027-01-16'), 'Samedi 16 janv.');
  assert.deepEqual(JOURS_C, ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.']);
});
test('réglages : contenu complet de settings.json, changement pris en compte sans toucher à S', () => {
  Object.assign(S, { IND: [{ d: '2027-01-01' }], PRETS: [], RES: [], N2S: null, MAIR: null, COA: null });
  const o = stOut({ ...S, RES: [{ k: 'x' }] });
  assert.deepEqual(Object.keys(o), ['indispos', 'prets', 'resolus']);
  assert.deepEqual(o.resolus, [{ k: 'x' }]); assert.deepEqual(S.RES, []);
  assert.deepEqual(Object.keys(stOut({ ...S, N2S: { saison: 2027 }, COA: { le: 'x' } })), ['indispos', 'prets', 'resolus', 'n2Envoye', 'coachs']);
});
test('construction : tous les imports entre modules sont versionnés', () => {
  const src = "import { a } from './model.js';\nimport { b } from '../ui.js';\nimport './admin/importer.js';\nconst t = 'import ' + x + '.js';";
  const out = versionImports(src, 'abc');
  assert.match(out, /'\.\/model\.js\?v=abc'/); assert.match(out, /'\.\.\/ui\.js\?v=abc'/); assert.match(out, /import '\.\/admin\/importer\.js\?v=abc'/);
  assert.match(out, /'import ' \+ x/);
  // aucun import relatif des modules du site ne doit échapper à la règle
  const files = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'vendor' ? [] : files(d + '/' + e.name)) : e.name.endsWith('.js') ? [d + '/' + e.name] : []);
  for (const f of files(new URL('../assets', import.meta.url).pathname)) {
    const v = versionImports(readFileSync(f, 'utf8'), 'abc');
    assert.doesNotMatch(v, /(?:from|import)\s*'\.{1,2}\/[^']+\.js'/, f + ' : import non versionné');
  }
});

/* ---------- enregistrement : rien n'écrase une modification faite ailleurs ---------- */
import { commitOnline, head } from '../assets/admin/core.js';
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

/* ---------- audit 2 : archive des bilans, constantes communes ---------- */
import { avecBilan, Q } from '../assets/admin/core.js';
import { TEAM_CAT_ORDER, CONGES, saisonDe } from '../assets/model.js';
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
test('PDF : mêmes constantes que le site (ordre des catégories, jours) et vacances de la saison en cours', () => {
  const src = readFileSync(new URL('../scripts/imprimable.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /const (ORDRE|J|CONGES) = \[/);
  assert.deepEqual(TEAM_CAT_ORDER, ['N2', 'SEN', 'U18', 'U15', 'U13', 'U11', 'AUT']);
  assert.ok(CONGES.some(c => saisonDe(c.du) === '2026-2027'));
});
