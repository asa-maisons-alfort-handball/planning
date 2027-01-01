// Rencontres : catégories, équipes, couleurs, ordre, matchs à venir, scores (assets/rencontres.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mk, away, t, undated } from './helpers.mjs';
import { aScore, resultat, cat, DUR, esc, slug, nice, nomCourt, notStarted, shade, catEquipe, nomActuel, prochains, prochainsFixes, deEquipe, nomLong, ics, evTitle } from '../assets/model.js';
import { score } from '../assets/ui.js';
import { mailJuilliottes } from '../assets/admin/lundi.js';
import { readFileSync, readdirSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('match passé sans score (reporté) : ni « Nul », ni NaN', () => {
  const m = mk({ le: '2026-11-07' });
  assert.equal(aScore(m), false);
  assert.equal(score(m).r, '');
  assert.equal(resultat(m), '');
  assert.equal(score(mk({ scr: '30', scv: '30' })).r, 'n');
  assert.equal(score(mk({ scr: '31', scv: '28' })).txt, '31–28');
});
test('catégories', () => {
  assert.equal(cat('championnat -11 ans masculins'), 'U11');
  assert.equal(cat('championnat -13 ans masculins'), 'U13');
  assert.equal(cat('championnat -18 ans masculins'), 'U18');
  assert.equal(cat('+16 ans masculins departemental 1'), 'SEN');
  assert.equal(cat('championnat nationale 2 masculine'), 'N2');
  assert.equal(cat("coupe de france caisse d'epargne federale masculine"), 'N2');
});
test('noms d\'équipe', () => {
  assert.equal(mk({ rec: 'ASA MAISONS ALFORT HB' }).team, 'U11A');
  assert.equal(mk({ rec: 'ASA MAISONS ALFORT HB 2' }).team, 'U11B');
  assert.equal(mk({ rec: 'ASA MAISONS ALFORT HB 3' }).team, 'U11C');
  assert.equal(away({ vis: 'ASA MAISONS ALFORT HB 2' }).team, 'U11B');
  assert.equal(mk({ comp: '+16 ans masculins departemental 3', rec: 'ASA MAISONS ALFORT HB 2' }).team, 'Seniors D3');
  assert.equal(mk({ comp: '+16 ans masculins departemental 1', rec: 'ASA MAISONS ALFORT HB 2' }).team, 'Seniors D1');
  assert.equal(mk({ comp: '+16 ans masculins regionale 1' }).team, 'Seniors R1');
  assert.equal(mk({ comp: 'championnat nationale 2', rec: 'MAISONS-ALFORT / SAINT-MAUR 94 (N2)' }).team, 'N2 (Entente)');
});
test('domicile, Palais et durée', () => {
  const m = mk();
  assert.equal(m.home, true); assert.equal(m.pds, true); assert.equal(m.dur, DUR.U11); assert.equal(m.t, t('14:00')); assert.equal(m.dated, true);
  assert.equal(away().home, false); assert.equal(away().pds, false);
  assert.equal(mk({ salle: 'LES JUILLIOTTES' }).pds, false);
  assert.equal(undated().dated, false);
});
test('esc, slug, nice', () => {
  assert.equal(esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(esc(null), ''); assert.equal(esc(undefined), '');
  assert.equal(slug('U11A'), 'moins-11-ans-equipe-1');
  assert.equal(slug('U13B'), 'moins-13-ans-equipe-2');
  assert.equal(slug('Seniors D3'), 'seniors-d3');
  assert.equal(nice('HBC CHOISY-LE-ROI'), 'HBC Choisy-le-Roi');
});
test('notStarted : le prochain match passe au suivant au coup d\'envoi', () => {
  const m = { le: '2026-12-12', t: 14 * 60 };
  assert.equal(notStarted(m, '2026-12-12', 13 * 60 + 59), true);
  assert.equal(notStarted(m, '2026-12-12', 14 * 60), false);
  assert.equal(notStarted(m, '2026-12-12', 17 * 60 + 17), false);
  assert.equal(notStarted({ le: '2026-12-13', t: 9 * 60 }, '2026-12-12', 23 * 60), true);
});
test('couleurs : un rouge par catégorie, de U11C (le plus clair) à N2 (le plus foncé)', () => {
  const ordre = [...['U11', 'U13', 'U15', 'U18'].flatMap(k => [3, 2, 1].map(n => [k, k + String.fromCharCode(64 + n)])), ['SEN', 'Seniors D3'], ['SEN', 'Seniors D1'], ['SEN', 'Seniors R1'], ['N2', 'N2 (Entente)']];
  const c = ordre.map(([k, team]) => shade(k, team));
  const lum = c.map(([f]) => [1, 3, 5].reduce((s, i, n) => s + [.2126, .7152, .0722][n] * (parseInt(f.slice(i, i + 2), 16) / 255) ** 2.2, 0));
  assert.ok(lum.every((l, i) => !i || l < lum[i - 1]), 'chaque équipe plus foncée que la précédente');
  assert.deepEqual(c.map(x => x[1] === '#fff'), ordre.map(([k]) => k !== 'U11'), 'texte blanc à partir des U13');
});
test('ordre des équipes : de la N2 aux U11, puis lettres croissantes', async () => {
  const { sortTeams } = await import('../assets/model.js');
  const list = [['U11B', 'U11'], ['Seniors D3', 'SEN'], ['U13A', 'U13'], ['N2 (Entente)', 'N2'], ['Seniors R1', 'SEN'], ['U11A', 'U11'], ['U18A', 'U18'], ['Seniors D1', 'SEN']].map(([team, k]) => ({ team, k }));
  assert.deepEqual(sortTeams(list).map(t => t.team), ['N2 (Entente)', 'Seniors R1', 'Seniors D1', 'Seniors D3', 'U18A', 'U13A', 'U11A', 'U11B']);
});

test('nomCourt : « (Entente) » et « Seniors » retirés, les équipes de jeunes inchangées', () => {
  assert.equal(nomCourt('U11A'), 'U11A');
  assert.equal(nomCourt('N2 (Entente)'), 'N2');
  assert.equal(nomCourt('Seniors R1'), 'Seniors R1');
  assert.equal(nomCourt('Seniors D3', { seniors: false }), 'D3');
  assert.equal(nomCourt('U13B', { seniors: false }), 'U13B');
});


test('catEquipe : catégorie d\'après le seul nom d\'équipe (entraînements, Planification)', () => {
  assert.equal(catEquipe('U18A'), 'U18');
  assert.equal(catEquipe('U18'), 'U18');
  assert.equal(catEquipe('U11C'), 'U11');
  assert.equal(catEquipe('Seniors R1'), 'SEN');
  assert.equal(catEquipe('N2 (Entente)'), 'N2');
  assert.equal(catEquipe(''), 'AUT');
  assert.equal(catEquipe(undefined), 'AUT');
});

test('nomActuel : équipes retenues sur un téléphone avant le 16/12/2026 (« U13 · équipe 1 ») reprises sous leur nom actuel', () => {
  assert.equal(nomActuel('U13 · équipe 1'), 'U13A');
  assert.equal(nomActuel('U11 · équipe 3'), 'U11C');
  assert.equal(nomActuel('U13A'), 'U13A');
  assert.equal(nomActuel('Seniors R1'), 'Seniors R1');
  assert.equal(nomActuel('N2 (Entente)'), 'N2 (Entente)');
  // l'ancien nom et le nouveau donnent le même agenda
  assert.equal(slug(nomActuel('U11 · équipe 2')), 'moins-11-ans-equipe-2');
});
test('tuile « Prochain match » : jamais un match provisoire ou sans horaire', () => {
  const fixe = away({ le: '2027-01-16', h: '16:00' }), tot = undated({ sem: '2027-01', wk: '2027-W01' });
  const prov = undated(); prov.sug = { d: '2027-01-09', t: t('15:00') };
  const liste = [prov, tot, fixe];
  assert.equal(prochainsFixes(liste, '2026-12-21')[0], fixe);
  assert.deepEqual(prochainsFixes([prov, tot], '2026-12-21'), []);
  assert.ok(!prochainsFixes(liste, '2026-12-21').some(m => !m.dated));
  // un match fixé déjà commencé est écarté
  assert.deepEqual(prochainsFixes([mk({ le: '2026-12-21', h: '10:00' })], '2026-12-21', t('11:00')), []);
  assert.ok(prochains(liste, '2026-12-21').length >= 1);
});

test('équipe seule de sa catégorie : « U18 » aussi dans les mails, documents et agendas', () => {
  assert.equal(nomLong('U18A'), 'U18'); assert.equal(nomLong('U13A'), 'U13A'); assert.equal(nomLong('N2 (Entente)'), 'N2 (Entente)');
  assert.match(ics([], 'U18A', 'x'), /X-WR-CALNAME:ASA Handball – U18\r/);
  assert.match(evTitle({ team: 'U18A', home: true, opp: 'Ivry' }), / U18 contre Ivry/);
  const w = { jours: [{ d: '2027-01-16', creneau: { de: 840, a: 1080 }, matchs: [{ t: 900, team: 'U18A', opp: 'Ivry' }], entr: [] }], motifs: [] };
  assert.match(mailJuilliottes(w), /15:00 U18 contre Ivry/);
  // la clé ne doit pas être écrite telle quelle dans un texte
  for (const f of readdirSync(new URL('../assets/admin', import.meta.url))) assert.doesNotMatch(read('assets/admin/' + f), /esc\((m|o|e|x)\.team\)|\$\{(m|x|b)\.team\} (contre|\$\{)/, f);
});
test('« la page de… » : accord selon l\'équipe', () => {
  assert.equal(deEquipe('U13A'), 'des U13A'); assert.equal(deEquipe('U18A'), 'des U18A'); assert.equal(deEquipe('R1'), 'de la R1'); assert.equal(deEquipe('N2'), 'de la N2');
});
test('bandeau à la couleur de l\'équipe : texte lisible sur le bandeau, la bande et l\'onglet actif', async () => {
  const { couleursBandeau, contraste, BANDEAU_DUO, BANDEAU_CLUB } = await import('../assets/model.js');
  const eq = [['N2', 'N2 (Entente)'], ['SEN', 'Seniors R1'], ['SEN', 'Seniors D1'], ['SEN', 'Seniors D3'], ...['U18', 'U15', 'U13', 'U11'].flatMap(k => ['A', 'B', 'C'].map(l => [k, k + l]))];
  for (const [k, n] of eq) { const c = couleursBandeau(k, n); for (const x of ['fond', 'bande', 'actif']) assert.ok(contraste(c[x], c.encre === '#230508' ? c.encre : '#ffffff') >= 4.5, `${n} ${x} : ${contraste(c[x], c.encre)}`); }
  for (const c of [BANDEAU_DUO, BANDEAU_CLUB]) for (const x of ['fond', 'bande', 'actif']) assert.ok(contraste(c[x], c.encre) >= 4.5);
});

test('recherche du calendrier : club adverse ou gymnase, sans accents ni tirets ; Palais pour une salle pas encore saisie', async () => {
  const { cherche } = await import('../assets/model.js');
  const m = { opp: 'HBC Choisy-le-Roi', salleN: 'Gymnase René Rousseau', villeN: 'Choisy le Roi', pds: false };
  for (const q of ['choisy', 'CHOISY LE ROI', 'rene rousseau', 'rousseau choisy']) assert.ok(cherche(q, m), q);
  assert.ok(!cherche('creteil', m)); assert.ok(!cherche('palais', m));
  assert.ok(cherche('palais', { opp: 'US Autre', salleN: '', pds: true }));
});
