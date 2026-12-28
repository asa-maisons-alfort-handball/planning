// Imports Gesthand : différences et message WhatsApp (assets/imports.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { raw } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import { diff, waText, changementsRecents, cumulerChangements, majLimites, limiteSaisie, disparus, equipesVidees, nonReconnus, resumeImport, commitsDeImport, controleSaisie, decidesAGarder, recodes, recoder } from '../assets/model.js';

const old = (o = {}) => raw({ code: 'A1', ...o });

test('diff : nouveau match, conclusion, changement, résultat', () => {
  const o1 = old({ code: 'C1', le: '', h: '' }), o2 = old({ code: 'C2', le: '2027-01-09', h: '14:00' });
  const n1 = { ...o1, le: '2027-01-16', h: '15:00' }, n2 = { ...o2, h: '15:30' }, n3 = raw({ code: 'C3' });
  const d = diff([o1, o2], [n1, n2, n3], [], []);
  const by = ty => d.items.filter(x => x.ty === ty);
  assert.equal(by('conclu').length, 1); assert.equal(by('modif').length, 1); assert.equal(by('nouveau').length, 1);
  assert.match(by('modif')[0].txt, /avant : .*14:00/);
  const res = diff([], [], [], [raw({ code: 'P1', le: '2026-12-05', scr: '25', scv: '20' })]);
  assert.equal(res.results.length, 1); assert.equal(res.results[0].txt, '25 – 20');
  assert.equal(diff([], [], [raw({ code: 'P1' })], [raw({ code: 'P1', scr: '25', scv: '20' })]).results.length, 0, 'résultat déjà connu');
});
test('diff : un match sans date n\'est pas un « nouveau match »', () => {
  assert.equal(diff([], [raw({ code: 'N', le: '', h: '' })], [], []).items.length, 0);
});
test('diff : rien ne change', () => {
  const m = raw({ code: 'S' });
  assert.deepEqual(diff([m], [m], [], []), { items: [], results: [] });
});
test('message WhatsApp', () => {
  const CH = { at: '2026-12-12T10:00:00Z', items: [{ ty: 'nouveau', team: 'U11A', home: true, opp: 'X', txt: 'sam. 09/01 à 14:00' }, { ty: 'modif', team: 'Seniors D1', home: false, opp: 'Y', txt: 'sam. 16/01 à 20:00 (avant : sam. 16/01 à 19:00)' }], results: [] };
  const t = waText(CH, 'https://site/');
  assert.match(t, /\*Nouveaux matchs\*/); assert.match(t, /\*Changements\*/); assert.match(t, /U11A contre X/); assert.match(t, /Seniors D1 à Y/); assert.match(t, /https:\/\/site\/$/);
  assert.match(waText({ at: CH.at, items: [], results: [] }, 'u'), /Pas de changement/);
  assert.match(waText({ at: '', items: [], results: [] }), /prêt après le prochain import/);
});

test('diff : la date du match est gardée dans le changement', () => {
  assert.equal(diff([], [raw({ code: 'D1', le: '2027-01-09' })], [], []).items[0].le, '2027-01-09');
});
test('changements affichés sur Mon équipe : 6 jours, match pas passé, pas masqué', () => {
  const CH = { at: '2026-12-19T12:18:12Z', items: [
    { ty: 'nouveau', team: 'U18A', opp: 'Nogent', home: true, txt: 'sam. 19/12 à 17:00 · PALAIS' },
    { ty: 'conclu', team: 'U18A', opp: 'Stella', home: false, txt: 'sam. 09/01 à 14:30' },
    { ty: 'conclu', team: 'U11A', opp: 'Autre', home: false, le: '2027-01-16', txt: 'sam. 16/01 à 14:00' }] };
  const ids = (today, lus) => changementsRecents(CH, ['U18A'], today, 6, lus).map(c => c.opp);
  assert.deepEqual(ids('2026-12-19'), ['Nogent', 'Stella']);
  assert.deepEqual(ids('2026-12-20'), ['Stella'], 'match passé (date lue dans le texte des anciens imports)');
  assert.deepEqual(ids('2026-12-25'), ['Stella'], 'jour 6 : encore affiché');
  assert.deepEqual(ids('2026-12-26'), [], 'jour 7 : disparu');
  assert.deepEqual(ids('2026-12-20', [changementsRecents(CH, ['U18A'], '2026-12-20', 6)[0].id]), [], 'masqué par le visiteur');
  assert.deepEqual(changementsRecents(CH, ['U11A'], '2026-12-20', 6).map(c => c.opp), ['Autre'], 'autres équipes ignorées');
  assert.deepEqual(changementsRecents({}, ['U18A'], '2026-12-20', 6), []);
});

test('Mon équipe : les changements des imports successifs s\'accumulent, chacun jusqu\'à 6 jours', () => {
  const a = { ty: 'nouveau', team: 'U18A', opp: 'Nogent', home: true, le: '2027-01-30', code: 'N1', txt: 'sam. 30/01 à 17:00' };
  const b = { ty: 'conclu', team: 'U18A', opp: 'Stella', home: false, le: '2027-01-09', code: 'S1', txt: 'sam. 09/01 à 14:30' };
  const c = { ty: 'modif', team: 'U18A', opp: 'Nogent', home: true, le: '2027-01-30', code: 'N1', txt: 'sam. 30/01 à 18:00 (avant : sam. 30/01 à 17:00)' };
  let CH = { at: '2026-12-19T10:00:00Z', items: [a], results: [] }; // ancien fichier, sans cumul
  CH = { at: '2026-12-21T10:00:00Z', items: [b], cumul: cumulerChangements(CH, [b], '2026-12-21T10:00:00Z', 6) };
  assert.deepEqual(changementsRecents(CH, ['U18A'], '2026-12-21', 6).map(x => x.opp), ['Stella', 'Nogent'], 'nouveautés d\'abord, anciennes gardées');
  assert.equal(CH.items.length, 1, '`items` (message WhatsApp) reste celui du dernier import');
  CH = { at: '2026-12-22T10:00:00Z', items: [c], cumul: cumulerChangements(CH, [c], '2026-12-22T10:00:00Z', 6) };
  assert.deepEqual(changementsRecents(CH, ['U18A'], '2026-12-22', 6).map(x => x.ty), ['modif', 'conclu'], 'un match modifié remplace son ancienne information');
  assert.deepEqual(changementsRecents(CH, ['U18A'], '2026-12-28', 6).map(x => x.ty), ['modif'], 'le « date fixée » du 21/12 a 7 jours : disparu ; celui du 22/12 reste');
  assert.equal(cumulerChangements(CH, [], '2026-12-30T10:00:00Z', 6).length, 0, 'tout est périmé');
});

test('dates limites de saisie : match reconnu sans code, saison ignorée, anciennes gardées', () => {
  const m = { code: 'L1', comp: 'championnat -11 ans masculins', j: '5', rec: 'ASA MAISONS-ALFORT HB', vis: 'THIAIS HBC 2', sem: '2027-03', le: '', h: '' };
  const l = { comp: 'CHAMPIONNAT -11 ANS MASCULINS 2026-2027', j: '5', rec: 'ASA MAISONS-ALFORT HB', vis: 'THIAIS HBC 2', lim: '2027-01-02' };
  assert.deepEqual(majLimites(null, [l], [m]), { L1: '2027-01-02' });
  assert.deepEqual(majLimites(null, [{ ...l, j: '6' }, { ...l, vis: 'THIAIS HBC' }], [m]), {}, 'autre journée ou autre équipe');
  assert.deepEqual(majLimites(null, [l, { ...l, lim: '2027-01-09' }], [m]), {}, 'deux dates différentes : on ne choisit pas');
  assert.deepEqual(majLimites({ L1: '2027-01-02', X: '2027-01-02' }, [], [m]), { L1: '2027-01-02' }, 'gardée, disparus retirés');
  assert.deepEqual(majLimites(null, [{ ...l, rec: 'THIAIS HBC 2', vis: m.rec }], [{ ...m, rec: 'THIAIS HBC 2', vis: m.rec }]), {}, 'extérieur ignoré');
});
test('date limite d\'un match : celle de Gesthand, sinon 3 semaines avant', () => {
  const m = { code: 'L1', wk: '2027-03' };
  assert.deepEqual(limiteSaisie(m, { L1: '2026-12-01' }), { d: '2026-12-01', estimee: false });
  assert.deepEqual(limiteSaisie(m, null), { d: '2027-01-02', estimee: true });
});

/* ---------- contrôle d'un import, contrôle après saisie, retour en arrière (22/12/2026) ---------- */
const pl = (up, past = []) => ({ up, past });
test('garde-fou : un match passé de « à venir » à « passés » n\'a pas disparu ; un match absent des deux, oui', () => {
  const a = raw({ code: 'G1', le: '2026-12-19' }), b = raw({ code: 'G2' }), c = raw({ code: 'G3', le: '2026-12-05' });
  assert.deepEqual(disparus(pl([a, b], [c]), pl([b], [a, c]), '2026-12-22'), { perdus: [], joues: [] });
  assert.deepEqual(disparus(pl([a, b], [c]), pl([a]), '2026-12-22').perdus.map(m => m.code), ['G2', 'G3'], 'à venir et passés');
  assert.equal(disparus(pl([a], [a]), pl([]), '2026-12-22').perdus.length, 1, 'présent dans les deux listes : compté une fois');
});
test('garde-fou : sans « Rencontres passées », un match déjà joué n\'est pas compté comme disparu', () => {
  const j = raw({ code: 'J1', le: '2026-12-19' }), f = raw({ code: 'J2', le: '2027-01-09' }), d = disparus(pl([j, f]), pl([]), '2026-12-22', true);
  assert.deepEqual([d.perdus.map(m => m.code), d.joues.map(m => m.code)], [['J2'], ['J1']]);
});
test('garde-fou : équipes vidées par un export filtré', () => {
  const u13 = raw({ code: 'E1', comp: 'championnat -13 ans masculins' }), u11 = raw({ code: 'E2' }), u11b = raw({ code: 'E3' });
  assert.deepEqual(equipesVidees(disparus(pl([u13, u11, u11b]), pl([u11]), '2026-12-22').perdus, pl([u11], [{ ...u13, code: 'E0' }])), ['U13A'], 'des matchs passés ne suffisent pas');
});
test('import : équipe non reconnue (compétition inconnue, ou match sans notre club)', () => {
  assert.deepEqual(nonReconnus([raw({ code: 'R1' }), raw({ code: 'R2', comp: 'tournoi inconnu' }), raw({ code: 'R3', rec: 'X', vis: 'Y' })]).map(m => m.code), ['R2', 'R3']);
});
test('fil des imports : résumé d\'un import', () => {
  const x = (ty, team) => ({ ty, team, k: team.slice(0, 3) });
  assert.equal(resumeImport([x('conclu', 'U11B'), x('conclu', 'U11B'), x('nouveau', 'U18A')], [{ team: 'U13A', k: 'U13' }]), 'Dates fixées : U11B (2) · Nouveaux matchs : U18 · Résultats : U13A');
  assert.equal(resumeImport([]), '');
});
test('retour en arrière : le commit d\'un import est le premier qui suit son heure', () => {
  const c = [{ sha: 'c', date: '2026-12-22T08:54:01Z' }, { sha: 'b', date: '2026-12-19T12:18:17Z' }, { sha: 'a', date: '2026-12-18T14:55:54Z' }];
  assert.equal(commitsDeImport(c, '2026-12-19T12:18:12.283Z')[0].sha, 'b'); assert.deepEqual(commitsDeImport(c, '2026-12-23T00:00:00Z'), []);
});
test('contrôle après saisie : conforme, écart, pas encore saisi, introuvable', () => {
  const D = [{ code: 'S1', le: '2027-01-23', h: '14:00' }, { code: 'S2', le: '2027-01-24', h: '10:00' }, { code: 'S3', le: '2027-01-30', h: '14:00' }, { code: 'S4', le: '2027-01-31', h: '14:00' }];
  const P = pl([raw({ code: 'S1', le: '2027-01-23', h: '14:00' }), raw({ code: 'S2', le: '2027-01-24', h: '10:30' }), raw({ code: 'S3', le: '', h: '' })]);
  assert.deepEqual(controleSaisie(D, P).map(d => d.st), ['conforme', 'ecart', 'attente', 'absent']);
  assert.equal(controleSaisie([D[0]], pl([raw({ code: 'S1', le: '2027-01-24', h: '14:00' })]))[0].st, 'ecart', 'même heure, autre jour');
  assert.deepEqual(decidesAGarder(D, P, '2027-01-24').map(d => d.code), ['S2', 'S3', 'S4'], 'conforme déjà vu : oublié');
  assert.deepEqual(decidesAGarder(D, P, '2027-01-25').map(d => d.code), ['S3', 'S4'], 'date passée : oublié');
  assert.deepEqual(Object.keys(decidesAGarder(D, P, '2027-01-24')[0]), ['code', 'le', 'h'], 'rien d\'autre n\'est enregistré');
});
// avertit sans bloquer la publication (décidé le 28/12/2026) : l'import le signale déjà en rouge dans l'admin
test('données du site : équipes non reconnues signalées', t => {
  const p = JSON.parse(readFileSync(new URL('../data/planning.json', import.meta.url), 'utf8'));
  for (const m of nonReconnus([...p.up, ...p.past])) t.diagnostic(`ATTENTION, équipe non reconnue : ${m.rec} – ${m.vis} (${m.comp})`);
});

test('changement masqué : un autre match contre le même adversaire reste affiché', () => {
  const c = code => ({ ty: 'conclu', team: 'U13A', opp: 'X', code, le: '2027-01-09' }), CH = { at: '2026-12-20T10:00:00Z', items: [c('ALLER'), c('RETOUR')] };
  const [a] = changementsRecents(CH, ['U13A'], '2026-12-21', 6);
  assert.deepEqual(changementsRecents(CH, ['U13A'], '2026-12-21', 6, [a.id]).map(x => x.code), ['RETOUR']);
});
test('match recréé sous un nouveau code : reconnu comme le même, date fixée et non disparu', () => {
  const d3 = { comp: '+16 ans masculins departemental 3', poule: 'POULE B', j: '12', rec: 'CS VALENTON 3', vis: 'ASA MAISONS ALFORT HB 2' };
  const avant = pl([raw({ ...d3, code: 'VIEUX', le: '', h: '' })]), apres = pl([raw({ ...d3, code: 'NEUF', le: '2027-02-07' })]);
  const c = recodes(avant, apres), v = recoder(avant, c);
  assert.deepEqual(c.map(x => [x.de, x.vers]), [['VIEUX', 'NEUF']]);
  assert.equal(disparus(v, apres, '2026-12-28').perdus.length, 0);
  assert.deepEqual(diff(v.up, apres.up, [], []).items.map(x => x.ty), ['conclu']);
  assert.deepEqual(recoder({ d: [{ codes: ['VIEUX'], was: { VIEUX: 'x' } }], l: { VIEUX: '2027-01-01' }, r: 'ty|VIEUX|2027-02-07|840', o: 'VIEUXX' }, c),
    { d: [{ codes: ['NEUF'], was: { NEUF: 'x' } }], l: { NEUF: '2027-01-01' }, r: 'ty|NEUF|2027-02-07|840', o: 'VIEUXX' });
  assert.deepEqual(recodes(avant, pl([raw({ ...d3, j: '13', code: 'NEUF' })])), [], 'autre journée : pas le même match');
  assert.deepEqual(recodes(avant, pl([raw({ ...d3, code: 'A' }), raw({ ...d3, code: 'B' })])), [], 'deux candidats : on ne devine pas');
});
