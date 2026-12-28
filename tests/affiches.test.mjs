// Studio d'affiches : matchs proposés, contenu de chaque modèle, PDF, page non référencée
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { choixDe, contenu, competition, weekendLong, lieuAffiche, pdfAffiche } from '../assets/affiches.js';
import { SITE, MAILLOTS } from '../assets/model.js';
import { mk, away, undated, TODAY } from './helpers.mjs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const N2 = { comp: 'nationale 2 masculine 2026-2027', rec: 'MAISONS-ALFORT / SAINT-MAUR 94 (N2)' };

test('affiche d\'un match : jamais un match sans horaire ni déjà commencé', () => {
  const a = mk(), b = undated(), c = mk({ le: TODAY, h: '10:00' }), DON = { up: [b, c, a], past: [], TODAY, now: 700 };
  assert.deepEqual(choixDe('match', DON).map(x => x.v), [a.code]);
  assert.equal(contenu('match', b.code, DON), null);
});
test('affiche d\'un match : date, horaire, club qui reçoit en premier, salle et lien du QR code', () => {
  const m = mk({ ...N2, le: '2027-02-06', h: '19:00' }), e = away({ salle: 'MUNICIPAL' }), DON = { up: [m, e], past: [], TODAY, now: 0 }, C = contenu('match', m.code, DON);
  assert.equal(C.sur, 'Nationale 2'); assert.deepEqual(C.titre, ['Samedi', '6 février']); assert.equal(C.heure, '19:00'); assert.equal(C.nous, 'Entente Maisons-Alfort Saint-Maur');
  assert.deepEqual([C.recoit, C.visite, C.lieuMot], [C.nous, 'US Autre HB', 'À domicile']); assert.match(C.alt, /Saint-Maur reçoit US Autre HB/); assert.equal(C.lieu[0], 'Palais des Sports'); assert.equal(C.qr, SITE + '#match=' + m.code);
  const X = contenu('match', e.code, DON); assert.deepEqual([X.recoit, X.visite, X.lieuMot], ['US Autre HB', 'Maisons-Alfort', 'À l\'extérieur']); assert.match(X.alt, /US Autre HB reçoit Maisons-Alfort/); assert.equal(X.lieu[0], 'Gymnase municipal'); assert.equal(X.nous, 'Maisons-Alfort'); assert.equal(X.sur, 'U11A · Départementale 1');
});
test('N2 et R1 : l\'entente avec Saint-Maur est nommée sur chaque modèle, pas pour les autres équipes', () => {
  const r1 = { comp: '+16 ans masculins regionale 1', poule: 'R1M POULE 1', rec: 'ENT. MAISONS-ALFORT - ST-MAUR 1B' }, d1 = { comp: '+16 ans masculins departemental 1' };
  const up = [mk({ ...N2, h: '19:00' }), mk({ ...r1, h: '18:30' }), mk({ ...d1, h: '20:30' })], past = [mk({ ...N2, le: '2026-12-05', sem: '2026-49', scr: '3', scv: '2' })], DON = { up, past, TODAY, now: 0 };
  assert.deepEqual(up.map(m => contenu('match', m.code, DON).nous), ['Entente Maisons-Alfort Saint-Maur', 'Entente Maisons-Alfort Saint-Maur', 'Maisons-Alfort']);
  assert.deepEqual(contenu('weekend', '2027-01', DON).groupes[0].lignes.map(l => [l.team, l.detail]), [['Seniors R1', 'Ent. Maisons-Alfort Stella'], ['N2', 'Ent. Maisons-Alfort Stella'], ['Seniors D1', '']]);
  assert.equal(contenu('resultats', '2026-49', DON).groupes[0].lignes[0].detail, 'Ent. Maisons-Alfort Stella');
  assert.deepEqual(contenu('prochains', 'Seniors R1', DON).sous, ['Entente Maisons-Alfort Saint-Maur']);
});
test('couleurs : maillot de l\'entente pour la N2 et la R1, du club pour toutes les autres équipes et les affiches du club', () => {
  const r1 = { comp: '+16 ans masculins regionale 1', poule: 'R1M POULE 1', rec: 'ENT. MAISONS-ALFORT - ST-MAUR 1B' }, d1 = { comp: '+16 ans masculins departemental 1' };
  const up = [mk({ ...N2, h: '19:00' }), mk({ ...r1, h: '18:30' }), mk({ ...d1, h: '20:30' }), mk()], DON = { up, past: [mk({ le: '2026-12-05', sem: '2026-49', scr: '3', scv: '2' })], TODAY, now: 0 }, { club, entente } = MAILLOTS;
  assert.notDeepEqual(club, entente);
  assert.deepEqual(up.map(m => contenu('match', m.code, DON).maillot), [entente, entente, club, club]);
  assert.deepEqual(up.map(m => contenu('prochains', m.team, DON).maillot), [entente, entente, club, club]);
  const W = contenu('weekend', '2027-01', DON); assert.equal(W.maillot, club); assert.equal(contenu('resultats', '2026-49', DON).maillot, club);
  for (const l of W.groupes[0].lignes) assert.equal(l.puce[0], (['N2', 'Seniors R1'].includes(l.team) ? entente : club)[1], l.team);
});
test('salle inconnue : rien d\'inventé, et le panneau le dit', () => {
  const e = away({ salle: '' }), C = contenu('match', e.code, { up: [e], past: [], TODAY, now: 0 });
  assert.equal(lieuAffiche(e), null); assert.equal(C.lieu, null); assert.equal(C.notes.length, 1);
});
test('compétition : coupes et divisions', () => {
  assert.equal(competition(mk({ comp: "coupe de france caisse d'epargne federale masculine 2026-2027" })), 'Coupe de France');
  assert.equal(competition(mk({ comp: 'coupe du val-de-marne -11 ans masculine', poule: '1/8 DE FINALES' })), 'Coupe du Val-de-Marne');
  assert.equal(competition(mk({ comp: '+16 ans masculins regionale 1', poule: 'R1M POULE 1' })), 'Régionale 1');
});
test('affiche du week-end : domicile ou tous, salle commune écrite une fois, matchs sans horaire signalés', () => {
  const j = { salle: 'LES JUILLIOTTES', adr: '51 rue victor hugo' }, a = mk(j), b = mk({ ...j, le: '2027-01-10', h: '10:00' }), e = away(), f = undated(), DON = { up: [a, b, e, f], past: [], TODAY, now: 0 };
  const C = contenu('weekend', '2027-01', DON); assert.equal(weekendLong('2027-01'), '9-10 janvier'); assert.equal(weekendLong('2027-04'), '30-31 janvier'); assert.equal(weekendLong('2026-44'), '31 octobre - 1er novembre');
  assert.deepEqual(C.groupes.map(g => [g.titre, g.lignes.length]), [['Samedi 9 janvier', 1], ['Dimanche 10 janvier', 1]]);
  assert.equal(C.sous[0], 'Gymnase des Juilliottes'); assert.match(C.notes[0], /^1 match de ce week-end n'a pas/);
  const T = contenu('weekend', '2027-01', DON, { lieu: 'tous', sans: new Set([b.code]) });
  assert.equal(T.sous, null); assert.deepEqual(T.groupes.flatMap(g => g.lignes).map(l => l.detail).sort(), ['Autre-Ville', 'Gymnase des Juilliottes']);
  assert.deepEqual(T.groupes.flatMap(g => g.lignes).map(l => l.lieuMot).sort(), ['Domicile', 'Extérieur']);
  assert.equal(T.tous.length, 3); assert.equal(T.tous.find(x => x.code === b.code).on, false);
});
test('affiche des résultats : victoires d\'abord, compte limité aux matchs affichés', () => {
  const p = { le: '2026-12-05', sem: '2026-49' }, v = mk({ ...p, scr: '20', scv: '18' }), d = away({ ...p, scr: '30', scv: '10' }), DON = { up: [], past: [d, v], TODAY, now: 0 };
  const C = contenu('resultats', '2026-49', DON); assert.deepEqual(C.groupes[0].lignes.map(l => [l.score, l.res[0]]), [['20-18', 'Victoire'], ['10-30', 'Défaite']]); assert.equal(C.sous[0], '1 victoire · 1 défaite');
  assert.equal(contenu('resultats', '2026-49', DON, { sans: new Set([d.code]) }).sous[0], '1 victoire');
});
test('prochains matchs d\'une équipe : six au plus, lien vers sa page', () => {
  const up = [2, 3, 4, 5, 6, 7, 8].map(i => mk({ le: `2027-03-0${i}`, sem: '' })), C = contenu('prochains', 'U11A', { up, past: [], TODAY, now: 0 });
  assert.equal(C.groupes[0].lignes.length, 6); assert.equal(C.groupes[0].lignes[0].date, 'Mar. 2 mars'); assert.equal(C.qr, SITE + '#U11A'); assert.deepEqual(C.qrTxt, ['La page', 'des U11A']);
});
test('PDF : chaque objet est à la position annoncée', () => {
  const t = Buffer.from(pdfAffiche(new Uint8Array([255, 216, 255, 217]), 2480, 3508)).toString('latin1');
  const x = +t.match(/startxref\n(\d+)/)[1]; assert.ok(t.startsWith('xref', x));
  [...t.matchAll(/^(\d{10}) 00000 n /gm)].forEach((m, i) => assert.ok(t.startsWith(`${i + 1} 0 obj`, +m[1]), 'objet ' + (i + 1)));
});
test('page non référencée : aucun lien depuis le calendrier, pas d\'indexation ; lien dans l\'admin à toutes les largeurs', () => {
  assert.match(read('affiches.html'), /<meta name="robots" content="noindex/);
  for (const f of ['index.html', 'assets/public.js', 'assets/ui.js', 'assets/pages-matchs.js']) assert.doesNotMatch(read(f), /affiches\.html/, f);
  assert.equal(read('admin.html').split('href="affiches.html"').length - 1, 2, 'menu de gauche (ordinateur), page Plus (tablette et téléphone)');
  assert.match(read('scripts/build.mjs'), /cpSync/); assert.match(read('scripts/build.mjs'), /'affiches\.html', 'manifest-admin\.webmanifest', 'assets'/);
});
