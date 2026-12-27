// Un message par coach, question avant de conclure (assets/admin/messages.js) et créneaux à lui soumettre (`choix`, assets/planning.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, enrich, SITE, add, monOf } from '../assets/model.js';
import { raw } from './helpers.mjs';
import { destinatairesCoachs, nouveautes, marquerEnvoye, texteCoach, masquees, questionCoach, lienWa, REGLAGES, dateLongue } from '../assets/admin/messages.js';

const ENT = { equipes: [{ team: 'Seniors D3', coachs: ['Vincent R.'], cr: [] }, { team: 'N2 (Entente)', coachs: ['Florent F.', 'Romain D.'], cr: [] }, { team: 'U11C', coachs: ['Vincent R.'], cr: [] }, { team: null, label: 'Loisir', coachs: ['Olivier M.'], cr: [] }] };
const J = '2026-12-22';
// matchs à venir : trois des U11A, un des U13A
const exemples = [raw({ code: 'E1', le: '2027-01-16' }), raw({ code: 'E2', le: '2027-01-30' }), raw({ code: 'E3', le: '2027-02-06' }), raw({ code: 'E4', le: '2027-01-23', comp: 'championnat -13 ans masculins' })];
const eq = enrich(exemples[0]).team, W = { up: exemples.filter(m => enrich(m).team === eq), past: [] };

test('destinataires : un par coach, ses équipes réunies ; deux coachs d\'une équipe ensemble ; pas les créneaux sans équipe', () => {
  assert.deepEqual(destinatairesCoachs(ENT).map(c => [c.id, c.teams]), [['Vincent R.', ['Seniors D3', 'U11C']], ['Florent F. et Romain D.', ['N2 (Entente)']]]);
  assert.deepEqual(destinatairesCoachs(null), []);
});
test('nouveautés : sans envoi, imports récents de ses équipes seulement, match passé exclu', () => {
  const it = (team, le, code) => ({ ty: 'conclu', team, opp: 'X', home: true, le, code, txt: 't' }), CH = { at: '2026-12-22T08:00:00Z', items: [it('U11C', '2027-01-24', 'A'), it('U13A', '2027-01-23', 'B'), it('U11C', '2026-12-20', 'C')], results: [{ team: 'U13A' }] };
  const N = nouveautes(['U11C'], null, { up: [], past: [] }, CH, J);
  assert.deepEqual(N.items.map(x => x.code), ['A']); assert.deepEqual(N.results, []);
});
test('nouveautés : après « Marquer comme envoyé », seulement ce qui change ensuite, équipe par équipe', () => {
  const envois = marquerEnvoye(null, [eq], W, J);
  assert.deepEqual(Object.keys(envois.eq), [eq]);
  assert.deepEqual(nouveautes([eq], envois, W, null, J), { items: [], results: [] });
  const bouge = { ...W, up: W.up.map((m, i) => i ? m : { ...m, h: '09:07' }) };
  assert.deepEqual(nouveautes([eq], envois, bouge, null, J).items.map(x => [x.ty, x.code]), [['modif', W.up[0].code]]);
  assert.deepEqual(marquerEnvoye(envois, ['U11C'], W, J).eq[eq], envois.eq[eq], 'les autres équipes gardent leur état');
  // les matchs des autres équipes ne comptent pas, ni un changement sur un match déjà passé
  const autre = exemples.find(m => enrich(m).team !== eq), tout = { up: [...W.up, autre], past: [autre] };
  assert.ok(autre); assert.deepEqual(nouveautes([eq], envois, tout, null, J).items, []);
  assert.deepEqual(marquerEnvoye(null, [eq], tout, J), envois, 'état limité à l\'équipe');
  assert.deepEqual(nouveautes([eq], envois, bouge, null, '2027-12-31').items, []);
  // ancien format : un seul envoi pour tous
  assert.equal(nouveautes([eq], { le: J, up: Object.fromEntries(W.up.map(m => [m.code, [m.le, m.h]])), past: [] }, bouge, null, J).items.length, 1);
  assert.doesNotMatch(JSON.stringify(marquerEnvoye(null, ['U11A', 'Seniors D3'], tout, J)), /Vincent/, 'aucun nom de personne enregistré');
});
test('message : prénom, rubriques choisies, salle lisible, lien de chaque équipe', () => {
  const C = destinatairesCoachs(ENT)[0], N = { items: [{ ty: 'conclu', team: 'U11C', opp: 'Thiais HBC 2', home: true, txt: 'dim. 24/01 à 10:30 · PALAIS DES SPORTS' }, { ty: 'nouveau', team: 'Seniors D3', opp: 'Y', home: false, txt: 'z' }], results: [{ team: 'U11C', opp: 'Z', home: true, txt: '9 – 8' }] };
  const t = texteCoach(C, N);
  assert.match(t, /^Bonjour Vincent, /); assert.match(t, /• U11C contre Thiais HBC 2 : dim\. 24\/01 à 10:30 · Palais des Sports\n/);
  assert.match(t, /• D3 à Y/); assert.ok(t.includes(SITE + '#U11C') && t.includes(SITE + '#D3')); assert.doesNotMatch(t, /Résultats/);
  assert.equal(masquees(N, REGLAGES), 1); assert.equal(masquees(N, { ...REGLAGES, dates: false, resultats: true }), 1);
  assert.equal(texteCoach(C, { items: [], results: N.results }), '', 'rien à annoncer');
  assert.match(texteCoach(C, N, { ...REGLAGES, resultats: true }), /\*Résultats\*\n• U11C contre Z : 9 – 8/);
});
test('question au coach : deux créneaux, un seul, limite dépassée ; lien WhatsApp sans numéro', () => {
  const c = [{ d: '2027-03-06', t: 840 }, { d: '2027-03-06', t: 960 }], m = { team: 'U18A', opp: 'HBC Arcueil' };
  assert.equal(questionCoach(m, ['Julien M.'], c, '2027-02-13', J), 'Bonjour Julien, les U18 reçoivent HBC Arcueil au Palais des Sports. Tu préfères quoi ?\n*1.* samedi 6 mars à 14:00\n*2.* samedi 6 mars à 16:00\nÀ conclure avant le 13 février. Merci !');
  assert.match(questionCoach({ team: 'Seniors D3', opp: 'X' }, [], c.slice(1), '2026-12-01', J), /^Bonjour, la D3 reçoit X .*Samedi 6 mars à 16:00, ça te va \?\nÀ conclure au plus vite/);
  assert.equal(questionCoach(m, [], [], J, J), ''); assert.equal(dateLongue('2027-05-01'), 'samedi 1er mai');
  assert.equal(lienWa('a & b\nc'), 'https://wa.me/?text=a%20%26%20b%0Ac');
});
test('créneaux à soumettre : la proposition d\'abord, un second réellement libre, créneaux décidés ailleurs respectés', () => {
  const IND = [{ d: '2027-02-28', m: 'Athlétisme' }], wk = '2027-09', sat = add(monOf(wk), 5);
  const mk = (code, team, k, dur) => ({ code, team, k, dur, wk, home: true, dated: false, pds: false, opp: 'X' });
  const a = mk('T1', 'U18A', 'U18', 120), b = mk('T2', 'U13B', 'U13', 75), R = analyse([a, b], IND.filter(i => i.d !== sat), J, null);
  for (const m of [a, b]) {
    const [un, deux] = R.choix(m); assert.deepEqual([un.d, un.t], [R.sug[m.code].d, R.sug[m.code].t]); assert.ok(deux);
    for (const [s, e, o] of R.booked[deux.d] || []) if (o.code !== m.code) assert.ok(deux.t >= e || deux.t + deux.dur <= s, m.code + ' : second créneau occupé');
    assert.ok(deux.d !== un.d || deux.t >= un.t + un.dur || deux.t + deux.dur <= un.t);
  }
  const s = R.sug.T1, pris = [{ code: 'T2', le: s.d, h: String(s.t / 60 | 0).padStart(2, '0') + ':' + String(s.t % 60).padStart(2, '0') }];
  for (const c of R.choix(a, pris)) assert.ok(c.d !== s.d || c.t >= s.t + 75 || c.t + c.dur <= s.t, 'créneau décidé pour un autre match');
  // toute la semaine : aucun créneau proposé à deux coachs
  const L = [mk('S1', 'U11B', 'U11', 60), mk('S2', 'U11A', 'U11', 60), mk('S3', 'U13B', 'U13', 75), mk('S4', 'U18A', 'U18', 120)], Q = analyse(L, [], J, null);
  const tous = L.flatMap(m => Q.choix(m)); assert.ok(tous.length > 5);
  tous.forEach((x, i) => tous.slice(i + 1).forEach(y => assert.ok(x.d !== y.d || x.t >= y.t + y.dur || y.t >= x.t + x.dur, 'même créneau proposé à deux coachs')));
});
