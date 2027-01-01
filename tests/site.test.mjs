import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { enrich, withExt, esc, ancre, EQUIPES_ENTENTE, MOIS_L } from '../assets/model.js';
import { PIC } from '../assets/ui.js';
import { CONTACT } from '../assets/reglages.js';
import { SAISON, REGL } from './helpers.mjs';
import { calendrierN2 } from '../scripts/calendrier-n2.mjs';
import { imprimable } from '../scripts/imprimable.mjs';

globalThis.window = {};

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const json = p => JSON.parse(read(p));

/* ---------- pages : sécurité et fichiers référencés ---------- */
for (const page of ['index.html', 'admin.html', 'affiches.html']) {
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
  const css = read('assets/style.css');
  assert.match(css, /main p,main ol\{text-align:justify\}/);
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!sel.split(',').some(s => /(^|[\s>+~])(p|ol)([.#:\[][^\s>+~]*)?$|\.how$/.test(s.trim()))) continue;
    assert.doesNotMatch(body, /max-width\s*:\s*(?!none)/, sel.trim() + ' limite la largeur d\'un texte');
  }
});

/* ---------- données ---------- */
const TEAM = /^(N2 \(Entente\)|Seniors (D1|D3|R1)|U(11|13|15|18)[ABC])$/;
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
// saison d'exemple (helpers.mjs) : les vraies données n'ont pas toujours de match de N2 ; la construction du site, elle, tire les PDF des vraies données
const all = () => SAISON().map(enrich);
test('calendrier N2 : les matchs à domicile au Palais sont tous en évidence', () => {
  const l = all(), html = calendrierN2(l, '12/12/2026');
  const champ = html.split('Coupe de France')[0];
  assert.equal([...champ.matchAll(/<tr class="pds">/g)].length, 3, 'deux matchs fixés au Palais et un à domicile sans date'); assert.equal([...champ.matchAll(/<tr class="ext">/g)].length, 1);
  assert.match(html, /<h2>Saison 2026 - 2027/); assert.match(html, /<b>3 matchs à domicile au Palais/);
});
test('planning imprimable : se génère et n\'injecte pas de HTML', () => {
  const l = all();
  l[0].opp = '<img src=x onerror=alert(1)>';
  const html = imprimable(l, REGL, '12/12/2026 à 10:00', '2026-12-12');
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
// texte d'un module et des modules qu'il réexporte (« export * from './x.js' », comme model.js)
const sourceExports = f => { const t = readFileSync(f, 'utf8'); return t + [...t.matchAll(/export\s*\*\s*from\s*'(\.[^']+)'/g)].map(m => sourceExports(resolve(dirname(f), m[1]))).join('\n'); };
test('modules JS : chaque import relatif existe et exporte les noms demandés', () => {
  for (const f of jsFiles(root + 'assets')) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/g)) {
      const target = resolve(dirname(f), m[2]);
      assert.ok(existsSync(target), f + ' importe ' + m[2] + ' (introuvable)');
      const t = sourceExports(target);
      for (const n of m[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0]).filter(Boolean))
        assert.match(t, new RegExp('export\\s+(?:async\\s+)?(?:const|let|function|class)\\s+' + n.replace(/\$/g, '\\$') + '(?![\\w$])|export\\s*\\{[^}]*(?<![\\w$])' + n.replace(/\$/g, '\\$') + '(?![\\w$])'), f.replace(root, '') + ' : ' + n + ' n\'est pas exporté par ' + m[2]);
    }
  }
});
test('modules admin : aucun ne réaffecte un état importé (tout passe par S)', () => {
  for (const f of jsFiles(root + 'assets/admin')) {
    const src = readFileSync(f, 'utf8');
    assert.doesNotMatch(src, /(^|[^.\w$])(TOKEN|ST|CH|HIST|IND|PRETS|RES|UP|AN|PENDING|EXT|ENT|N2S|MAIR|COA|LIM|DEC)\s*=[^=>]/m, f + ' : état partagé réaffecté hors de S');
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
  const l = all(), html = imprimable(l, REGL, '12/12/2026 à 10:00', '2026-12-12');
  const csp = html.match(/Content-Security-Policy" content="([^"]*)"/)[1], scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(scripts.length, 1);
  assert.ok(csp.includes("'sha256-" + createHash('sha256').update(scripts[0]).digest('base64') + "'"), 'empreinte du script à jour dans la politique');
  assert.match(calendrierN2(l, '12/12/2026'), /script-src 'none'/);
});
test('site public : chaque module de model.js est préchargé (sinon chargement en cascade sur téléphone)', () => {
  const html = read('index.html');
  for (const [, f] of read('assets/model.js').matchAll(/export\s*\*\s*from\s*'\.\/([\w-]+\.js)'/g))
    assert.match(html, new RegExp('<link rel="modulepreload" href="assets/' + f.replace('.', '\\.') + '">'), f + ' non préchargé dans index.html');
});

test('design : style.css pour les deux sites, admin.css pour l\'admin seulement, aucun style écrit dans les pages', () => {
  for (const page of ['index.html', 'admin.html']) {
    const html = read(page);
    assert.doesNotMatch(html, /<style[\s>]/, page + ' contient un bloc <style> : le mettre dans assets/style.css');
    assert.doesNotMatch(html, /\sstyle="/, page + ' contient un attribut style : utiliser une classe de assets/style.css');
  }
  const feuilles = page => [...read(page).matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(feuilles('index.html'), ['assets/style.css']); assert.deepEqual(feuilles('affiches.html'), ['assets/style.css']);
  assert.deepEqual(feuilles('admin.html'), ['assets/style.css', 'assets/admin.css'], 'admin.css passe après style.css');
});

/* ---------- construction et documents imprimés (venus de audit.test.mjs) ---------- */
import { versionImports } from '../scripts/versions.mjs';
import { TEAM_CAT_ORDER, CONGES } from '../assets/model.js';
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
test('PDF : mêmes constantes que le site (ordre des catégories, jours), vacances bien écrites', () => {
  const src = readFileSync(new URL('../scripts/imprimable.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /const (ORDRE|J|CONGES) = \[/);
  assert.deepEqual(TEAM_CAT_ORDER, ['N2', 'SEN', 'U18', 'U15', 'U13', 'U11', 'AUT']);
  for (const c of CONGES) { for (const d of [c.du, c.au]) assert.match(d, /^\d{4}-\d\d-\d\d$/, c.m); assert.ok(c.du <= c.au && c.m, c.m + ' : fin avant le début'); }
});
test('réglages de saison : adresse du site, jeton et vacances écrits seulement dans assets/reglages.js', () => {
  const files = [...jsFiles(root + 'assets'), ...jsFiles(root + 'scripts').filter(f => f.endsWith('.js'))].concat(readdirSync(root + 'scripts').filter(f => f.endsWith('.mjs')).map(f => root + 'scripts/' + f));
  for (const f of files) {
    // gesthand-extraction.js est collé tel quel dans un onglet de Gesthand : il ne peut rien importer (adresse à changer aussi là)
    if (f.endsWith('/reglages.js') || f.endsWith('/gesthand-extraction.js')) continue;
    const src = readFileSync(f, 'utf8');
    assert.doesNotMatch(src, /github\.io\/planning/, f.replace(root, '') + ' : adresse du site écrite en dur (utiliser SITE)');
    assert.doesNotMatch(src, /JETON_EXPIRE\s*=|CONGES\s*=\s*\[/, f.replace(root, '') + ' : réglage de saison hors de reglages.js');
  }
});

test('code couleur domicile / extérieur : LIEU (reglages.js) identique aux variables de style.css, PDF sans couleur en dur', async () => {
  const { LIEU } = await import('../assets/model.js');
  const css = read('assets/style.css');
  const v = n => (css.match(new RegExp('--' + n + ':(#[0-9a-f]{6})', 'i')) || [])[1];
  assert.equal(v('dom-fond'), LIEU.dom.fond); assert.equal(v('dom-encre'), LIEU.dom.encre); assert.equal(v('dom-pastille'), LIEU.dom.pastille);
  assert.equal(v('ext-fond'), LIEU.ext.fond); assert.equal(v('ext-encre'), LIEU.ext.encre); assert.equal(v('ext-trait'), LIEU.ext.trait);
  for (const f of ['scripts/imprimable.mjs', 'scripts/calendrier-n2.mjs']) for (const c of ['#fdebdc', '#ececea', '#f4f4f4']) assert.ok(!read(f).includes(c), f + ' : ' + c + ' en dur');
});

/* ---------- pictogrammes Domicile / Extérieur : une seule source (pictos.js), partout ---------- */
test('pictogrammes : maison et van définis une fois (pictos.js), repris par le site, les PDF et les agendas', async () => {
  const { PICTO, EMOJI, pictoSvg, evTitle } = await import('../assets/model.js');
  assert.match(pictoSvg(true), /^<svg [^>]*viewBox="0 0 24 24"[^>]*fill="currentColor"/); assert.ok(pictoSvg(true).includes(PICTO.dom)); assert.ok(pictoSvg(false).includes(PICTO.ext));
  assert.notEqual(PICTO.dom, PICTO.ext);
  assert.deepEqual(EMOJI, { dom: '🏠', ext: '🚐' }, 'agendas : un émoji, jamais un dessin');
  // site public et admin : plus de pastille de texte DOM / EXT
  for (const f of ['assets/ui.js', 'assets/public.js', 'assets/admin/palais.js', 'assets/admin/alertes.js']) assert.doesNotMatch(read(f), />(DOM|EXT)<\//, f + ' : pastille de texte DOM / EXT');
  // PDF : le dessin figure dans chaque cellule et dans la légende
  const l = all(), pdf = imprimable(l, REGL, '12/12/2026 à 10:00', '2026-12-12'), n2 = calendrierN2(l, '12/12/2026');
  assert.ok(pdf.includes(PICTO.dom) && pdf.includes(PICTO.ext), 'calendrier imprimable : pictogrammes absents');
  assert.ok(n2.includes(PICTO.ext) && n2.includes(PICTO.dom), 'calendrier N2 : pictogrammes absents');
  // agendas : émoji en tête du titre
  const m = { team: 'U11', opp: 'X', dated: true };
  assert.ok(evTitle({ ...m, home: true }).startsWith(EMOJI.dom + ' U11 contre')); assert.ok(evTitle({ ...m, home: false }).startsWith(EMOJI.ext + ' U11 à'));
});

/* ---------- tuiles de match : même hauteur partout ---------- */
test('tuile unique : les pages publiques n\'ont pas d\'autre présentation d\'un match (règle n° 1, homogénéité)', () => {
  const css = read('assets/style.css');
  assert.match(css, /\.tuile\{display:flex;min-height:72px/); assert.match(css, /\.tuile-c\{flex:none;width:72px/); assert.match(css, /\.grand \.tuile-c\{width:150px/);
  for (const f of ['ui.js', 'pages-matchs.js', 'entrainements-public.js', 'public.js']) for (const m of read('assets/' + f).matchAll(/class="tuile-h"/g)) assert.equal(f, 'ui.js', f + ' : passer par tuile() (ui.js) ' + m.index);
});

test('documentation : une constante citée avec son fichier (« CONGES dans assets/reglages.js ») y est bien définie', () => {
  const fichiers = ['README.md', 'CLAUDE.md', ...readdirSync(new URL('../assets', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'assets/' + f),
    ...readdirSync(new URL('../assets/admin', import.meta.url)).map(f => 'assets/admin/' + f), ...readdirSync(new URL('../scripts', import.meta.url)).map(f => 'scripts/' + f)];
  const vus = [];
  for (const f of fichiers) {
    const t = read(f);
    for (const m of t.matchAll(/\b([A-Z][A-Z_]{2,})`? (?:dans|de) `?(assets\/[\w\/.-]+\.js)|\(([A-Z][A-Z_]{2,}), (assets\/[\w\/.-]+\.js)\)/g)) {
      const nom = m[1] || m[3], cible = m[2] || m[4];
      vus.push(nom);
      assert.ok(existsSync(new URL('../' + cible, import.meta.url)), `${f} : ${cible} n'existe pas`);
      assert.match(read(cible), new RegExp('export const ' + nom + '\\b'), `${f} : ${nom} n'est pas défini dans ${cible}`);
    }
  }
  assert.ok(vus.includes('CONGES') && vus.includes('JETON_EXPIRE'));
});


test('style.css et admin.css : un seul arrondi pour tous les cadres (--coin), hors ronds, interrupteurs, traits et bulle WhatsApp', () => {
  const css = (read('assets/style.css') + read('assets/admin.css')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /:root\{--coin:\d+px;/);
  const permis = /grab::before|\.frise::before|\.upbox \.wn [bi]$|\.tgl$/;
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const [, v] of body.matchAll(/border-radius:([^;]+)/g))
    if (/\d*[1-9]\d*px/.test(v)) assert.match(sel.trim(), permis, sel.trim() + ' : border-radius:' + v + ', utiliser var(--coin)');
});

test('week-end : programme par jour, domicile et déplacements, provisoire signalé', async () => {
  const { weekendHtml, weekendResteHtml, palaisHtml } = await import('../assets/ui.js');
  const b = { k: 'U13', team: 'U13A', opp: 'Club B', dated: true, pds: true, home: true, le: '2027-01-09', t: 900, code: 'A', wk: '2027-01' }, J = 'GYMNASE DES JUILLIOTTES';
  const h = weekendHtml([{ ...b, le: '', t: null, dated: false, sug: { d: '2027-01-09', t: 960 }, code: 'C' }, b, { ...b, home: false, pds: false, ville: 'CRETEIL', code: 'D' }], '2027-01-09');
  assert.match(h, /3 matchs/); assert.ok(h.indexOf('#match=A') < h.indexOf('#match=C'), 'tri par heure'); assert.ok(h.indexOf('#match=C') < h.indexOf('#match=D'), 'domicile d\'abord');
  assert.equal(h.split('date et heure provisoires').length, 2); assert.match(h, /Créteil/);
  assert.match(weekendHtml([b], '2027-01-09'), /cote vide.*En déplacement.*Aucun match/s); assert.match(weekendHtml([], '2027-01-10'), /Dimanche 10 janv\..*aucun match/s); assert.equal(weekendResteHtml([]), '');
  const ind = new Map([['2027-01-09', 'tournoi']]);
  assert.match(palaisHtml('2027-01', [{ ...b, pds: false, salle: J }], ind), /class="info".*gymnase des Juilliottes/); assert.match(palaisHtml('2027-01', [b], ind), /class="warn"/); assert.equal(palaisHtml('2027-02', [b], ind), '');
});

test('un onglet ou un bouton actif ne change pas de largeur (ni gras ni bordure plus épaisse)', () => {
  const css = (read('assets/style.css') + read('assets/admin.css')).replace(/\/\*[\s\S]*?\*\//g, '');
  const fautifs = [...css.matchAll(/([^{}]*(?:aria-(?:current|selected|pressed)|button\.on\b|\.liste\.on\b|\.bande>\.actif)[^{}]*)\{([^}]*)\}/g)]
    .filter(([, , r]) => /font-weight|(^|;)\s*border(-width)?:\s*\d/.test(r)).map(([, s]) => s.trim());
  assert.deepEqual(fautifs, []);
});

test('communication : les deux adresses de la mairie restent, et aucune autre adresse dans la page', () => {
  const code = read('assets/admin/communication.js');
  assert.deepEqual(code.match(/[\w.+-]+@[\w-]+\.\w+/g), ['marc.deniel@maisons-alfort.fr', 'frederique.molle@maisons-alfort.fr']);
});

/* ---------- site public : textes, adresses, haut de page ---------- */
test('lien d\'équipe abîmé : la page s\'ouvre quand même', () => {
  assert.equal(ancre('#U13A'), 'U13A'); assert.equal(ancre('#mon-%C3%A9quipe'), 'mon-équipe'); assert.equal(ancre(''), '');
  assert.equal(ancre('#U13A%'), 'U13A');
  assert.doesNotMatch(read('assets/public.js'), /decodeURIComponent/, 'passer par ancre()');
});
test('changement d\'onglet : la liste des équipes se referme (sinon le défilement reste bloqué)', () => {
  assert.match(read('assets/public.js'), /function route\(\) \{\s*let h = [^\n]+\n\s*fermerMenu\(\);/);
});
test('site public : l\'historique du navigateur garde la profondeur (bouton Retour des fiches)', () => {
  assert.doesNotMatch(read('assets/public.js'), /replaceState\(null/, 'passer par adresse() : sinon « Retour » quitte le site');
});
test('site public : vouvoiement partout', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(html, /(?<![\p{L}-])(tu|ton|ta|tes|toi|touche|clique|colle|active|confirme)(?![\p{L}])|Ouvre cette|: ouvre cette/u);
  for (const f of ['public.js', 'ui.js', 'entrainements-public.js', 'pages-matchs.js']) assert.doesNotMatch(readFileSync(new URL('../assets/' + f, import.meta.url), 'utf8'), /Réessaie |Recharge |(?<![\p{L}-])(tu peux|ton équipe|ton téléphone)/u, f);
});
test('site public : quatre onglets (Mon équipe en tête), contact = boîte générique du club', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), js = readFileSync(new URL('../assets/public.js', import.meta.url), 'utf8');
  const tabs = [...html.matchAll(/class="rub" href="#([\w-]+)" data-v="\1"/g)].map(m => m[1]);
  assert.deepEqual(tabs, ['mon-equipe', 'calendrier', 'week-end', 'entrainements']);
  assert.match(js, /const VIEWS = \['mon-equipe', 'calendrier', 'week-end', 'entrainements'\]/);
  for (const v of tabs) assert.match(html, new RegExp(`<section id="v-${v}"`));
  assert.equal(CONTACT, 'asa.maisonsalfort.handball@gmail.com');
  assert.doesNotMatch(html, /mailto:/, 'adresse mise par le script depuis CONTACT (reglages.js)');
});
test('sous-onglets : un panneau masqué par hidden ne garde pas un display fixe', () => {
  const css = readFileSync(new URL('../assets/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.pub \[hidden\]\{display:none!important\}/);
});
test('haut de page : le même bandeau et la même bande sur toutes les pages, la bande collée en haut', () => {
  const css = read('assets/style.css'), html = read('index.html'), js = read('assets/public.js');
  assert.match(css, /\.bande\{position:sticky;top:0;/); assert.match(css, /\n \.bande\{top:54px;/, 'sous les rubriques sur ordinateur');
  for (const id of ['bandeau', 'bande', 'eqmenu', 'voile']) assert.match(html, new RegExp('id="' + id + '"'));
  for (const v of ['mon-equipe', 'calendrier', 'week-end', 'entrainements', 'match', 'saison']) assert.match(js, new RegExp(`\\n  '?${v}'?(\\(\\) \\{|: \\(\\) =>)`), v + ' : haut de page');
});

/* ---------- une seule source pour chaque règle, fichiers, documentation ---------- */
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
test('dépôt public : la source du planning des entraînements ne nomme personne', () => {
  assert.doesNotMatch(JSON.parse(read('data/entrainements.json')).source, /[A-ZÉ][a-zé]+ [A-ZÉ][a-zé]+,/);
});
test('équipes de l\'entente : une seule liste, lue par la fiche d\'un match et par les affiches', () => {
  assert.deepEqual(EQUIPES_ENTENTE, ['N2 (Entente)', 'Seniors R1']);
  for (const f of ['assets/pages-matchs.js', 'assets/affiches.js']) assert.match(read(f), /EQUIPES_ENTENTE\.includes\(/, f);
});
const modules = ['assets', 'assets/admin', 'scripts'].flatMap(d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => /\.m?js$/.test(f)).map(f => d + '/' + f));
test('mois en toutes lettres et jours : écrits une seule fois, dans dates.js', () => {
  assert.equal(MOIS_L.length, 12); assert.equal(MOIS_L[7], 'août');
  assert.deepEqual(modules.filter(f => /'janvier',\s*'février'/.test(read(f))), ['assets/dates.js']);
  assert.deepEqual(modules.filter(f => /'dimanche',\s*'lundi'/.test(read(f))), ['assets/dates.js']);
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

test('aperçu des liens partagés : chaque équipe a sa page, qui ouvre le site sur elle', async () => {
  const { pageEquipe, carteEquipe } = await import('../scripts/partage.mjs');
  const html = pageEquipe({ team: 'Seniors R1', k: 'SEN' }, 'abc');
  assert.match(html, /og:title" content="Seniors R1 · ASA Handball"/); assert.match(html, /og:image" content="https:[^"]+\/partage\/R1\.png\?v=abc"/);
  assert.match(html, /data-vers="\.\.\/#R1"/); assert.doesNotMatch(html, /\sstyle="|<script>/);
  assert.match(carteEquipe({ team: 'Seniors R1', k: 'SEN' }), /Entente Maisons-Alfort Saint-Maur/);
});
