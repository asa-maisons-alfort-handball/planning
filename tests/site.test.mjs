import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { enrich, withExt, esc } from '../assets/model.js';
import { calendrierN2 } from '../scripts/calendrier-n2.mjs';
import { imprimable } from '../scripts/imprimable.mjs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const json = p => JSON.parse(read(p));

/* ---------- pages : sécurité et fichiers référencés ---------- */
for (const page of ['index.html', 'admin.html']) {
  test(page + ' : politique de sécurité, pas de script en ligne', () => {
    const h = read(page);
    assert.match(h, /Content-Security-Policy/);
    assert.match(h, /script-src 'self'/);
    assert.doesNotMatch(h.match(/script-src([^;"]*)/)[1], /unsafe-inline/, 'la politique ne doit pas autoriser les scripts en ligne');
    const inline = [...h.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].filter(m => m[1].trim());
    assert.equal(inline.length, 0, 'un script en ligne est bloqué par la politique de sécurité : le mettre dans assets/');
    assert.doesNotMatch(h, /\son(click|load|error|change|submit)=/i, 'gestionnaire d\'événement en ligne');
  });
  test(page + ' : fichiers locaux référencés présents', () => {
    const h = read(page);
    for (const m of h.matchAll(/(?:src|href)="((?:assets|data)\/[^"?#]+)/g)) assert.ok(existsSync(new URL('../' + m[1], import.meta.url)), m[1] + ' est introuvable');
  });
}
test('polices référencées par la feuille de styles présentes', () => {
  for (const m of read('assets/style.css').matchAll(/url\(([^)]+\.woff2)\)/g)) {
    const f = m[1].replace(/['"]/g, '').replace(/^\.\.\//, '');
    assert.ok(existsSync(new URL('../assets/' + f.replace(/^assets\//, ''), import.meta.url)), f);
  }
});

test('textes d\'explication : aucune largeur limitée, justification générale', () => {
  const css = read('assets/style.css') + read('admin.html').match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.match(css, /main p,main ol,\.foot p\{text-align:justify\}/);
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!sel.split(',').some(s => /(^|[\s>+~])(p|ol)([.#:\[][^\s>+~]*)?$|\.how$/.test(s.trim()))) continue;
    assert.doesNotMatch(body, /max-width\s*:\s*(?!none)/, sel.trim() + ' limite la largeur d\'un texte');
  }
});

/* ---------- données ---------- */
const TEAM = /^(N2 \(Entente\)|Seniors (D1|D3|R1)|U(11|13|15|18) · équipe [123])$/;
test('données : fichiers JSON valides', () => {
  for (const f of readdirSync(new URL('../data', import.meta.url))) JSON.parse(read('data/' + f));
});
test('données : rencontres sans doublon de code', () => {
  // un match du jour peut figurer à la fois dans « à venir » et « passés » (sans score) : le doublon n'est pas permis à l'intérieur d'une même liste
  const p = withExt(json('data/planning.json'), json('data/ffhb.json'));
  for (const l of [p.up, p.past]) { const codes = l.map(m => m.code); assert.equal(new Set(codes).size, codes.length); }
});
test('données : planning des entraînements cohérent', () => {
  const E = json('data/entrainements.json'), salles = Object.keys(E.salles);
  for (const e of E.equipes) {
    assert.ok(e.team === null || TEAM.test(e.team), 'équipe inconnue : ' + e.team);
    for (const c of e.cr) {
      assert.ok(salles.includes(c.s), 'salle inconnue : ' + c.s); assert.ok(c.j >= 1 && c.j <= 6, 'jour ' + c.j);
      assert.match(c.de, /^\d\d:\d\d$/); assert.match(c.a, /^\d\d:\d\d$/); assert.ok(c.de < c.a, e.label + ' : fin avant le début');
    }
  }
  const teams = E.equipes.map(e => e.team).filter(Boolean); assert.equal(new Set(teams).size, teams.length, 'équipe en double');
  for (const e of E.equipes) for (const c of e.coachs) assert.doesNotMatch(c, /@/, 'pas d\'adresse mail dans les données publiques');
});
test('données : réglages', () => {
  const S = json('data/settings.json');
  for (const i of S.indispos || []) { assert.match(i.d, /^\d{4}-\d\d-\d\d$/); if (i.de) assert.match(i.de, /^\d\d:\d\d$/); }
  for (const i of S.prets || []) { assert.match(i.d, /^\d{4}-\d\d-\d\d$/); assert.match(i.de, /^\d\d:\d\d$/); if (i.a) assert.ok(i.a > i.de); }
});
test('données : aucune adresse mail personnelle dans le dépôt public', () => {
  const allow = /@(maisons-alfort\.fr|group\.calendar\.google\.com)$/;
  for (const f of ['assets/admin.js', 'assets/public.js', 'assets/model.js', 'assets/ui.js', 'admin.html', 'index.html', 'data/entrainements.json', 'data/settings.json', 'data/planning.json'])
    for (const m of read(f).matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) assert.match(m[0], allow, f + ' : ' + m[0]);
});

/* ---------- documents générés ---------- */
const all = () => { const p = withExt(json('data/planning.json'), json('data/ffhb.json')); return [...p.up, ...p.past].map(enrich); };
test('calendrier N2 : les matchs à domicile au Palais sont tous en évidence', () => {
  const l = all(), html = calendrierN2(l, '12/12/2026');
  const attendus = l.filter(m => m.k === 'N2' && m.home && m.pds && !/coupe/i.test(m.comp || '')).length;
  assert.ok(attendus >= 1);
  const champ = html.split('Coupe de France')[0];
  assert.equal([...champ.matchAll(/<tr class="pds">/g)].length, attendus + l.filter(m => m.k === 'N2' && m.home && !m.dated && !/coupe/i.test(m.comp || '')).length);
  assert.match(html, /<h2>Saison \d{4} - \d{4}/);
});
test('planning imprimable : se génère et n\'injecte pas de HTML', () => {
  const l = all();
  l[0].opp = '<img src=x onerror=alert(1)>';
  const html = imprimable(l, json('data/settings.json'), '12/12/2026 à 10:00', '2026-12-12');
  assert.ok(html.length > 10000);
  assert.doesNotMatch(html, /<img src=x onerror/, 'les noms venus de Gesthand doivent être échappés');
  assert.ok(esc(l[0].opp).includes('&lt;img'));
});

/* ---------- modules de l'admin : imports résolus, noms exportés ---------- */
import { readdirSync as ls, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const jsFiles = (d) => ls(d).flatMap(f => { const p = d + '/' + f; return statSync(p).isDirectory() ? (f === 'vendor' ? [] : jsFiles(p)) : p.endsWith('.js') ? [p] : []; });
test('modules JS : chaque import relatif existe et exporte les noms demandés', () => {
  for (const f of jsFiles(root + 'assets')) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/g)) {
      const target = resolve(dirname(f), m[2]);
      assert.ok(existsSync(target), f + ' importe ' + m[2] + ' (introuvable)');
      const t = readFileSync(target, 'utf8');
      for (const n of m[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0]).filter(Boolean))
        assert.match(t, new RegExp('export\\s+(?:async\\s+)?(?:const|let|function|class)\\s+' + n.replace(/\$/g, '\\$') + '(?![\\w$])|export\\s*\\{[^}]*(?<![\\w$])' + n.replace(/\$/g, '\\$') + '(?![\\w$])'), f.replace(root, '') + ' : ' + n + ' n\'est pas exporté par ' + m[2]);
    }
  }
});
test('modules admin : aucun ne réaffecte un état importé (tout passe par S)', () => {
  for (const f of jsFiles(root + 'assets/admin')) {
    const src = readFileSync(f, 'utf8');
    assert.doesNotMatch(src, /(^|[^.\w$])(TOKEN|ST|CH|HIST|IND|PRETS|RES|UP|AN|PENDING|EXT|ENT|N2S|MAIR|COA)\s*=[^=>]/m, f + ' : état partagé réaffecté hors de S');
  }
});

/* ---------- sécurité : agendas, codes de rencontre, documents imprimés ---------- */
import { ics, cleanCode } from '../assets/model.js';
import { createHash } from 'node:crypto';
test('agendas .ics : un retour à la ligne dans un nom ne crée pas de ligne', () => {
  const t = ics([{ code: 'AB\r\nX:Y', wk: '2027-10', dated: true, le: '2027-03-06', t: 840, dur: 90, team: 'U11', opp: 'a\rb\nc\r\nATTENDEE:x', home: true, salle: 'S' }], 't', '20260101T000000Z');
  assert.doesNotMatch(t, /\r\n(ATTENDEE|X:Y)/); assert.match(t, /UID:ABXY@/);
});
test('codes de rencontre : seuls lettres, chiffres et tirets', () => { assert.equal(cleanCode('WAG<b>"1-2\n'), 'WAGb1-2'); });
test('documents imprimés : aucun script autre que celui des bandeaux', () => {
  const l = all(), html = imprimable(l, json('data/settings.json'), '12/12/2026 à 10:00', '2026-12-12');
  const csp = html.match(/Content-Security-Policy" content="([^"]*)"/)[1], scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(scripts.length, 1);
  assert.ok(csp.includes("'sha256-" + createHash('sha256').update(scripts[0]).digest('base64') + "'"), 'empreinte du script à jour dans la politique');
  assert.match(calendrierN2(l, '12/12/2026'), /script-src 'none'/);
});
