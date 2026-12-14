import test from 'node:test';
import assert from 'node:assert/strict';
import { cat, enrich, ruleOk, plageOk, analyse, wkOf, monOf, add, dow, esc, slug, nice, DUR, shade } from '../assets/model.js';
import { raw, mk, away, undated, TODAY, t } from './helpers.mjs';

test('catégories', () => {
  assert.equal(cat('championnat -11 ans masculins'), 'U11');
  assert.equal(cat('championnat -13 ans masculins'), 'U13');
  assert.equal(cat('championnat -18 ans masculins'), 'U18');
  assert.equal(cat('+16 ans masculins departemental 1'), 'SEN');
  assert.equal(cat('championnat nationale 2 masculine'), 'N2');
  assert.equal(cat("coupe de france caisse d'epargne federale masculine"), 'N2');
});

test('noms d\'équipe', () => {
  assert.equal(mk({ rec: 'ASA MAISONS ALFORT HB' }).team, 'U11 · équipe 1');
  assert.equal(mk({ rec: 'ASA MAISONS ALFORT HB 2' }).team, 'U11 · équipe 2');
  assert.equal(mk({ rec: 'ASA MAISONS ALFORT HB 3' }).team, 'U11 · équipe 3');
  assert.equal(away({ vis: 'ASA MAISONS ALFORT HB 2' }).team, 'U11 · équipe 2');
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

test('dates : semaines, lundis, jours', () => {
  assert.equal(add('2026-12-31', 1), '2027-01-01');
  assert.equal(dow('2027-01-09'), 6); assert.equal(dow('2027-01-10'), 0);
  for (const d of ['2026-09-05', '2026-12-19', '2027-01-09', '2027-06-12']) assert.equal(add(monOf(wkOf(d)), 5), d, 'le samedi de sa semaine');
  assert.equal(wkOf('2027-01-09'), '2027-01'); assert.equal(dow(add(monOf('2027-01'), 5)), 6);
});

test('règlement des horaires de début', () => {
  assert.equal(ruleOk(mk({ h: '14:00' })), true);
  assert.equal(ruleOk(mk({ h: '11:00' })), false, 'U11 le samedi pas avant 14h');
  assert.equal(ruleOk(mk({ h: '17:30' })), true);
  assert.equal(ruleOk(mk({ h: '13:45' })), false, 'U11 le samedi pas avant 14h (limite)');
  assert.equal(ruleOk(mk({ h: '17:45' })), false, 'U11 le samedi pas après 17h30 (limite)');
  assert.equal(ruleOk(mk({ h: '18:00' })), false, 'U11 le samedi pas après 17h30');
  assert.equal(ruleOk(mk({ comp: '+16 ans masculins departemental 1', h: '17:00' })), false, 'seniors le samedi pas avant 18h');
  assert.equal(ruleOk(mk({ comp: '+16 ans masculins departemental 1', h: '21:00' })), true);
  assert.equal(ruleOk(mk({ le: '2027-01-10', h: '10:00' })), true, 'dimanche matin');
  assert.equal(ruleOk(mk({ le: '2027-01-10', h: '09:00' })), false);
});

test('plages du Palais', () => {
  assert.equal(plageOk(mk({ h: '14:00' })), true);
  assert.equal(plageOk(mk({ le: '2027-01-10', h: '17:30' })), false, 'dimanche : fin après 18h');
  assert.equal(plageOk(mk({ le: '2027-01-10', h: '16:30' })), true);
  assert.equal(plageOk(mk({ comp: '+16 ans masculins departemental 1', h: '21:00' })), true, 'senior à 21h : jusqu\'à 23h');
  assert.equal(plageOk(mk({ h: '22:00' })), false, 'U11 à 22h : trop tard');
});

test('chevauchement au Palais', () => {
  const a = mk({ h: '14:00' }), b = mk({ h: '14:30' }), c = mk({ h: '15:00' });
  const { A } = analyse([a, b, c], [], TODAY);
  assert.equal(A.clash.length, 2, '14h-15h chevauche 14h30 ; 14h30 chevauche 15h ; 14h et 15h sont jointifs');
  assert.deepEqual(analyse([a, c], [], TODAY).A.clash, []);
  assert.deepEqual(analyse([a, away({ h: '14:00' })], [], TODAY).A.clash, [], 'un match à l\'extérieur n\'occupe pas le Palais');
});

test('indisponibilités du Palais', () => {
  const m = mk({ h: '14:00' });
  assert.equal(analyse([m], [{ d: '2027-01-09', m: 'Tournoi' }], TODAY).A.ind.length, 1, 'journée entière');
  assert.equal(analyse([m], [{ d: '2027-01-09', m: 'x', de: '13:00', a: '15:00' }], TODAY).A.ind.length, 1, 'créneau qui chevauche');
  assert.equal(analyse([m], [{ d: '2027-01-09', m: 'x', de: '16:00', a: '18:00' }], TODAY).A.ind.length, 0, 'créneau après le match');
  assert.equal(analyse([m], [{ d: '2027-01-09', m: 'x', de: '15:00' }], TODAY).A.ind.length, 0, 'jusqu\'au soir mais après le match');
  assert.equal(analyse([m], [{ d: '2027-01-16', m: 'autre jour' }], TODAY).A.ind.length, 0);
});

test('classement des matchs sans date, matchs passés ignorés', () => {
  const todo = undated(), wait = undated({ rec: 'US AUTRE HB', vis: 'ASA MAISONS ALFORT HB' }), ext = undated({ ext: true });
  const { A } = analyse([todo, wait, ext], [], TODAY);
  assert.deepEqual(A.todo.map(m => m.code), [todo.code]);
  assert.deepEqual(A.wait.map(m => m.code), [wait.code]);
  const past = mk({ le: '2026-11-07', h: '11:00' });
  const r = analyse([past], [], TODAY).A;
  assert.equal(r.rule.length + r.plage.length + r.ind.length, 0, 'les dates passées ne sont pas contrôlées');
});

test('horaires hors règlement et hors plages', () => {
  const bad = mk({ h: '11:00' }), ok = mk({ h: '14:00', le: '2027-01-16' });
  const { A } = analyse([bad, ok], [], TODAY);
  assert.deepEqual(A.rule.map(m => m.code), [bad.code]);
  assert.equal(analyse([mk({ le: '2027-01-10', h: '17:30' })], [], TODAY).A.plage.length, 1);
});

test('propositions de créneau', () => {
  const m = undated({ wk: undefined, sem: '2027-02' });
  const { sug } = analyse([m], [], TODAY), s = sug[m.code];
  assert.ok(s, 'un créneau est proposé');
  assert.ok(s.d >= TODAY && [6, 0].includes(dow(s.d)), 'samedi ou dimanche');
  assert.equal(wkOf(s.d), m.wk, 'dans la semaine du match');
  const ok = mk({ le: s.d, h: String(Math.floor(s.t / 60)).padStart(2, '0') + ':' + String(s.t % 60).padStart(2, '0'), rec: 'US X', vis: 'ASA MAISONS ALFORT HB', salle: 'Y' });
  assert.equal(ruleOk({ ...ok, k: m.k }), true, 'respecte le règlement');
});

test('une proposition évite les matchs déjà fixés et les indisponibilités', () => {
  const m = undated({ sem: '2027-02' });
  const sat = add(monOf(m.wk), 5), sun = add(sat, 1);
  const busy = [];
  for (let h = 14; h <= 17; h++) busy.push(mk({ le: sat, h: h + ':00', sem: '2027-02' })); // le Palais est plein le samedi de 14h à 18h
  const s1 = analyse([m, ...busy], [], TODAY).sug[m.code];
  assert.ok(s1); if (s1.d === sat) assert.ok(s1.t >= t('18:00') || s1.t + 60 <= t('14:00'), 'pas de chevauchement'); else assert.equal(s1.d, sun);
  const s2 = analyse([m], [{ d: sat, m: 'indispo' }], TODAY).sug[m.code];
  assert.equal(s2.d, sun, 'samedi indisponible : dimanche');
  const s3 = analyse([m], [{ d: sat, m: 'x' }, { d: sun, m: 'x' }], TODAY).sug[m.code];
  assert.equal(s3, null, 'rien de possible');
});

test('contraintes des entraîneurs', () => {
  // U11 équipe 1 : pas en même temps qu'un match N2 (l'entraîneur joue en N2)
  const n2 = mk({ comp: 'championnat nationale 2', rec: 'MAISONS-ALFORT / SAINT-MAUR 94 (N2)', vis: 'RUEIL', le: '2027-01-09', h: '18:30' });
  const u11 = mk({ rec: 'ASA MAISONS ALFORT HB', h: '17:30' });
  assert.equal(analyse([n2, u11], [], TODAY).A.coach.length, 1, 'U11 à 17h30-18h30 juste avant le N2 de 18h30 (marge 90 min)');
  assert.equal(analyse([n2, mk({ h: '14:00' })], [], TODAY).A.coach.length, 0);
  // U11 équipe 3 : préfère le dimanche matin
  const e3 = h => mk({ rec: 'ASA MAISONS ALFORT HB 3', le: '2027-01-10', h });
  assert.equal(analyse([e3('10:00')], [], TODAY).A.coach.length, 0);
  assert.equal(analyse([mk({ rec: 'ASA MAISONS ALFORT HB 3', h: '14:00' })], [], TODAY).A.coach.length, 1, 'samedi 14h : contre la préférence');
});

test('esc, slug, nice', () => {
  assert.equal(esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(esc(null), ''); assert.equal(esc(undefined), '');
  assert.equal(slug('U11 · équipe 1'), 'moins-11-ans-equipe-1');
  assert.equal(slug('Seniors D3'), 'seniors-d3');
  assert.equal(nice('HBC CHOISY-LE-ROI'), 'HBC Choisy-le-Roi');
});

import { notStarted } from '../assets/model.js';
test('notStarted : le prochain match passe au suivant au coup d\'envoi', () => {
  const m = { le: '2026-12-12', t: 14 * 60 };
  assert.equal(notStarted(m, '2026-12-12', 13 * 60 + 59), true);
  assert.equal(notStarted(m, '2026-12-12', 14 * 60), false);
  assert.equal(notStarted(m, '2026-12-12', 17 * 60 + 17), false);
  assert.equal(notStarted({ le: '2026-12-13', t: 9 * 60 }, '2026-12-12', 23 * 60), true);
});

test('couleurs : un rouge par catégorie, de U11 éq. 3 (le plus clair) à N2 (le plus foncé)', () => {
  const ordre = [...['U11', 'U13', 'U15', 'U18'].flatMap(k => [3, 2, 1].map(n => [k, k + ' · équipe ' + n])), ['SEN', 'Seniors D3'], ['SEN', 'Seniors D1'], ['SEN', 'Seniors R1'], ['N2', 'N2 (Entente)']];
  const c = ordre.map(([k, team]) => shade(k, team));
  const lum = c.map(([f]) => [1, 3, 5].reduce((s, i, n) => s + [.2126, .7152, .0722][n] * (parseInt(f.slice(i, i + 2), 16) / 255) ** 2.2, 0));
  assert.ok(lum.every((l, i) => !i || l < lum[i - 1]), 'chaque équipe plus foncée que la précédente');
  assert.deepEqual(c.map(x => x[1] === '#fff'), ordre.map(([k]) => k !== 'U11'), 'texte blanc à partir des U13');
});

test('ordre des équipes : de la N2 aux U11, puis numéros croissants', async () => {
  const { sortTeams } = await import('../assets/model.js');
  const list = [['U11 · équipe 2', 'U11'], ['Seniors D3', 'SEN'], ['U13 · équipe 1', 'U13'], ['N2 (Entente)', 'N2'], ['Seniors R1', 'SEN'], ['U11 · équipe 1', 'U11'], ['U18 · équipe 1', 'U18'], ['Seniors D1', 'SEN']].map(([team, k]) => ({ team, k }));
  assert.deepEqual(sortTeams(list).map(t => t.team), ['N2 (Entente)', 'Seniors R1', 'Seniors D1', 'Seniors D3', 'U18 · équipe 1', 'U13 · équipe 1', 'U11 · équipe 1', 'U11 · équipe 2']);
});
