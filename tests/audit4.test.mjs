// Défauts corrigés au quatrième audit (21/12/2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ancre, deEquipe, changementsRecents } from '../assets/model.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('lien d\'équipe abîmé : la page s\'ouvre quand même', () => {
  assert.equal(ancre('#U13A'), 'U13A'); assert.equal(ancre('#mon-%C3%A9quipe'), 'mon-équipe'); assert.equal(ancre(''), '');
  assert.equal(ancre('#U13A%'), 'U13A');
  assert.doesNotMatch(read('assets/public.js'), /decodeURIComponent/, 'passer par ancre()');
});

test('« la page de… » : accord selon l\'équipe', () => {
  assert.equal(deEquipe('U13A'), 'des U13A'); assert.equal(deEquipe('U18A'), 'des U18A'); assert.equal(deEquipe('R1'), 'de la R1'); assert.equal(deEquipe('N2'), 'de la N2');
});

test('changement masqué : un autre match contre le même adversaire reste affiché', () => {
  const c = code => ({ ty: 'conclu', team: 'U13A', opp: 'X', code, le: '2027-01-09' }), CH = { at: '2026-12-20T10:00:00Z', items: [c('ALLER'), c('RETOUR')] };
  const [a] = changementsRecents(CH, ['U13A'], '2026-12-21', 6);
  assert.deepEqual(changementsRecents(CH, ['U13A'], '2026-12-21', 6, [a.id]).map(x => x.code), ['RETOUR']);
});

test('changement d\'onglet : la liste des équipes se referme (sinon le défilement reste bloqué)', () => {
  assert.match(read('assets/public.js'), /function route\(\) \{\s*let h = [^\n]+\n\s*fermerMenu\(\);/);
});

test('fichiers préchargés : même version que dans les imports, bibliothèques comprises (sinon téléchargés deux fois)', () => {
  const m = /replace\(\/(.+?)\/g, `\$1\?v=/.exec(read('scripts/build.mjs')), re = new RegExp(m[1]);
  for (const [l] of read('index.html').matchAll(/assets\/[\w/.-]+\.(?:css|js)"/g)) assert.match(l, re, l);
});

test('style : pas de classe sans usage', () => {
  const css = (read('assets/style.css') + read('assets/admin.css')).replace(/\/\*[\s\S]*?\*\//g, ''), sel = [...css.matchAll(/([^{}]+)\{/g)].map(m => m[1]).join(' ');
  const js = d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => /\.m?js$/.test(f)).map(f => read(d + '/' + f)).join('\n');
  const code = [js('assets'), js('assets/admin'), read('index.html'), read('admin.html'), read('affiches.html')].join('\n');
  const construites = /^(s|k)-[A-Z]+$|^r-[vnd]$|^a-(verif|urgent|fait|info)$/; // s-${salle}, k-${salle}, r-${résultat}, a-${niveau} (signal, socle.js)
  const mortes = [...new Set([...sel.matchAll(/\.([a-zA-Z][\w-]*)/g)].map(m => m[1]))].filter(c => !construites.test(c) && !new RegExp('(?<![\\w-])' + c + '(?![\\w-])').test(code));
  assert.deepEqual(mortes, []);
});
