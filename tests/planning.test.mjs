// Planification : règles horaires, plages, conflits, créneaux proposés, contraintes et entraînements (assets/planning.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { ruleOk, plageOk, analyse, dow, wkOf, add, monOf, entConflits, aContacter, COACHS_JOUEURS } from '../assets/model.js';
import { mk, TODAY, away, undated, t } from './helpers.mjs';

const ENT = { salles: { PDS: 'Palais des Sports', DEL: 'Delacroix' }, equipes: [
  { team: 'U11A', label: 'U11A', coachs: ['Gabriel S.'], cr: [{ j: 2, de: '18:00', a: '20:00', s: 'DEL' }] },
  { team: 'U18A', label: 'U18', coachs: ['Julien M.'], cr: [{ j: 2, de: '19:00', a: '20:15', s: 'PDS' }] },
  { team: 'U11C', label: 'U11C', coachs: ['Vincent R.'], cr: [{ j: 1, de: '18:00', a: '19:15', s: 'PDS' }] },
  { team: 'Seniors D3', label: 'D3', coachs: ['Vincent R.'], cr: [] },
  { team: null, label: 'École', coachs: ['Christophe V.'], cr: [{ j: 6, de: '09:00', a: '11:00', s: 'PDS' }] }] };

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
  // U11A : pas en même temps qu'un match N2 (l'entraîneur joue en N2)
  const n2 = mk({ comp: 'championnat nationale 2', rec: 'MAISONS-ALFORT / SAINT-MAUR 94 (N2)', vis: 'RUEIL', le: '2027-01-09', h: '18:30' });
  const u11 = mk({ rec: 'ASA MAISONS ALFORT HB', h: '17:30' });
  assert.equal(analyse([n2, u11], [], TODAY).A.coach.length, 1, 'U11 à 17h30-18h30 juste avant le N2 de 18h30 (marge 90 min)');
  assert.equal(analyse([n2, mk({ h: '14:00' })], [], TODAY).A.coach.length, 0);
  // Pas de marge « après » (décision du 18/12/2026) : les jeunes ne jouent jamais après les seniors
  const n2d = mk({ comp: 'championnat nationale 2', rec: 'MAISONS-ALFORT / SAINT-MAUR 94 (N2)', vis: 'RUEIL', le: '2027-01-10', h: '14:00' }); // dimanche 14h-16h
  assert.equal(analyse([n2d, mk({ le: '2027-01-10', h: '16:00' })], [], TODAY).A.coach.length, 0, 'U11A juste après la fin du N2 : aucune marge');
  assert.equal(analyse([n2d, mk({ le: '2027-01-10', h: '12:30' })], [], TODAY).A.coach.length, 1, 'U11A finissant moins de 90 min avant le N2 : gêne');
  // U13A et R1 jouée ailleurs : 2 h avant, rien après
  const r1d = away({ comp: '+16 ans masculins regionale 1', le: '2027-01-10', h: '14:00' }); // dimanche 14h-16h, ailleurs
  const u13 = h => mk({ comp: 'championnat -13 ans masculins', le: '2027-01-10', h });
  assert.equal(analyse([r1d, u13('16:30')], [], TODAY).A.coach.length, 0, 'U13A après la R1 ailleurs : aucune marge');
  assert.equal(analyse([r1d, u13('11:30')], [], TODAY).A.coach.length, 1, 'U13A finissant moins de 2 h avant la R1 ailleurs : gêne');
  // U11C : préfère le dimanche matin
  const e3 = h => mk({ rec: 'ASA MAISONS ALFORT HB 3', le: '2027-01-10', h });
  assert.equal(analyse([e3('10:00')], [], TODAY).A.coach.length, 0);
  assert.equal(analyse([mk({ rec: 'ASA MAISONS ALFORT HB 3', h: '14:00' })], [], TODAY).A.coach.length, 1, 'samedi 14h : contre la préférence');
});
test('entraînements : match pendant l\'entraînement de l\'équipe', () => {
  const m = away({ vis: 'ASA MAISONS ALFORT HB', le: '2027-01-12', h: '18:30' }); // mardi
  const r = entConflits([m], ENT, TODAY);
  assert.ok(r.some(([, why]) => /pendant son entraînement/.test(why)));
});
test('entraînements : Palais occupé par une autre équipe', () => {
  const m = mk({ comp: 'championnat -13 ans masculins', le: '2027-01-12', h: '19:00' }); // mardi au Palais pendant l'entraînement U18
  const r = entConflits([m], ENT, TODAY);
  assert.ok(r.some(([, why]) => /Palais occupé.*U18/.test(why)));
  const ailleurs = away({ comp: 'championnat -13 ans masculins', le: '2027-01-12', h: '19:00' });
  assert.ok(!entConflits([ailleurs], ENT, TODAY).some(([, why]) => /Palais occupé/.test(why)), 'hors Palais : pas d\'occupation');
});
test('entraînements : même entraîneur (Vincent R.)', () => {
  const d3 = mk({ comp: '+16 ans masculins departemental 3', rec: 'ASA MAISONS ALFORT HB 2', le: '2027-01-11', h: '18:30' }); // lundi, pendant l'entraînement U11 C
  assert.ok(entConflits([d3], ENT, TODAY).some(([, why]) => /même entraîneur/.test(why)));
});
test('entraînements : aucun conflit hors créneau, passé, dimanche', () => {
  assert.deepEqual(entConflits([mk({ le: '2027-01-09', h: '14:00' })], ENT, TODAY), [], 'samedi après-midi : libre');
  assert.deepEqual(entConflits([mk({ le: '2026-11-10', h: '19:00' })], ENT, TODAY), [], 'date passée');
  assert.deepEqual(entConflits([mk({ le: '2027-01-10', h: '10:00' })], ENT, TODAY), [], 'dimanche');
  assert.deepEqual(entConflits([mk({ le: '2027-01-09', h: '14:00' })], null, TODAY), [], 'sans données d\'entraînement');
});
test('entraînements : le samedi matin (école de hand) bloque le Palais', () => {
  const m = mk({ le: '2027-01-09', h: '10:00' });
  assert.ok(entConflits([m], ENT, TODAY).some(([, why]) => /Palais occupé.*École/.test(why)));
});
test('entraînements : trajet avant un match à l\'extérieur', () => {
  const m = away({ le: '2027-01-12', h: '20:15', vis: 'ASA MAISONS ALFORT HB' }); // départ 19h15 : pendant l'entraînement de l'équipe (18h-20h)
  assert.ok(entConflits([m], ENT, TODAY).some(([, why]) => /pendant son entraînement/.test(why)));
});
test('coach à consulter : U18 et entraîneurs qui jouent en senior (COACHS_JOUEURS)', () => {
  assert.match(aContacter(mk({ comp: 'championnat -18 ans masculins' })), /contraintes de ses joueurs/);
  for (const team of COACHS_JOUEURS) assert.match(aContacter({ k: 'U11', team }), /WhatsApp/, team);
  assert.equal(aContacter({ k: 'U11', team: 'U11B' }), '');
});

// ---- Entraînements : vues Par salle, Par jour et Vue globale (crPlat, crColonnes, crFenetre)
import { crPlat, crColonnes, crFenetre } from '../assets/model.js';
const ENT2 = { salles: { PDS: 'Palais', DEL: 'Delacroix' }, equipes: [
  { team: 'Seniors D1', label: 'SM1 D1', coachs: ['Nicolas T.'], cr: [{ j: 1, de: '20:00', a: '22:00', s: 'PDS' }] },
  { team: 'Seniors D3', label: 'SM2 D3', coachs: ['Vincent R.'], cr: [{ j: 1, de: '20:00', a: '22:00', s: 'PDS' }, { j: 4, de: '20:30', a: '22:00', s: 'DEL' }] },
  { team: 'U11C', label: 'U11C', coachs: ['Vincent R.'], cr: [{ j: 1, de: '18:00', a: '19:15', s: 'PDS' }] },
  { team: null, label: 'Loisir', coachs: [], cr: [{ j: 4, de: '20:30', a: '22:00', s: 'DEL', n: 'selon dispo' }] }] };
test('entraînements : mise à plat triée par jour puis heure, avec la note', () => {
  const p = crPlat(ENT2);
  assert.equal(p.length, 5);
  assert.deepEqual(p.map(c => c.j), [1, 1, 1, 4, 4]);
  assert.equal(p[0].label, 'U11C');
  assert.equal(p.find(c => c.label === 'Loisir').n, 'selon dispo');
  assert.deepEqual(crPlat(null), []);
});
test('entraînements : deux créneaux simultanés se placent côte à côte, les autres restent seuls', () => {
  const lun = crPlat(ENT2).filter(c => c.j === 1 && c.s === 'PDS'), col = crColonnes(lun);
  const u11 = col.find(c => c.label === 'U11C'), d1 = col.find(c => c.label === 'SM1 D1'), d3 = col.find(c => c.label === 'SM2 D3');
  assert.equal(u11.cols, 1); assert.equal(d1.cols, 2); assert.equal(d3.cols, 2);
  assert.notEqual(d1.col, d3.col);
});
test('entraînements : fenêtre d\'heures', () => {
  const lun = crPlat(ENT2).filter(c => c.j === 1);
  assert.deepEqual(crFenetre(lun), [18 * 60, 22 * 60]);
  assert.equal(crFenetre([]), null);
});

// Niveau d'un créneau proposé : libre (sv faux) ou à surveiller (sv vrai), avec les équipes dont l'horaire est inconnu (inc)
const SAT = '2027-01-09'; // samedi
const u13a = o => mk({ comp: 'championnat -13 ans masculins', rec: 'ASA MAISONS ALFORT HB', le: '', h: '', salle: '', sem: '2027-01', ...o });
const r1 = o => mk({ comp: '+16 ans masculins regionale 1', rec: 'ASA MAISONS ALFORT HB', ...o });
test('créneau proposé sans contrainte : libre', () => {
  const s = analyse([undated({ rec: 'ASA MAISONS ALFORT HB 2' })], [], TODAY).sug; // U11B : aucune contrainte
  const x = Object.values(s)[0];
  assert.equal(x.sv, false); assert.deepEqual(x.inc, []);
});
test('créneau proposé : à surveiller quand le calendrier de l\'équipe de l\'entraîneur n\'est pas publié', () => {
  const m = u13a({ sem: '2027-02' }); // U13A évite la R1 ; aucun match R1 connu pour cette semaine
  const x = analyse([m], [], TODAY).sug[m.code];
  assert.equal(x.sv, true); assert.deepEqual(x.inc, ['Seniors R1']); assert.equal(x.team, 'U13A');
  assert.match(x.note, /pas encore publié/);
});
test('créneau proposé : à surveiller quand le match de l\'autre équipe n\'est pas fixé, libre quand il est connu', () => {
  const m = u13a({ sem: '2027-01' });
  const nonFixe = r1({ le: '', h: '', salle: '', sem: '2027-01' });
  const x = analyse([m, nonFixe], [], TODAY).sug[m.code];
  assert.equal(x.sv, true); assert.deepEqual(x.inc, ['Seniors R1']);
  const fixe = r1({ le: SAT, h: '20:00', sem: '2027-01' });
  const y = analyse([m, fixe], [], TODAY).sug[m.code];
  assert.equal(y.sv, false, 'match R1 connu et compatible : libre'); assert.deepEqual(y.inc, []);
});
test('créneau proposé : à surveiller quand on doit se replier sur un autre jour que la préférence', () => {
  const m = undated({ rec: 'ASA MAISONS ALFORT HB 3', sem: '2027-01' }); // U11C préfère le dimanche matin
  const libre = analyse([m], [], TODAY).sug[m.code];
  assert.equal(libre.sv, false); assert.match(libre.note, /comme le préfère/);
  const plein = [mk({ le: '2027-01-10', h: '10:00' }), mk({ le: '2027-01-10', h: '10:30' })]; // dimanche 10h-11h complet
  const repli = analyse([m, ...plein], [], TODAY).sug[m.code];
  assert.equal(repli.sv, true); assert.match(repli.note, /complet ou impossible/);
});
test('les créneaux proposés portent leur niveau dans la frise (booked)', () => {
  const m = u13a({ sem: '2027-02' }), x = analyse([m], [], TODAY);
  const b = Object.values(x.booked).flat().find(([, , o]) => o.code === m.code);
  assert.equal(b[2].sv, true);
});

// Ordre de service : des plus jeunes aux plus vieux quand il n'y a pas de conflit (Gilles, 19/12/2026)
test('créneaux proposés : les plus jeunes passent en premier (U11B à 14h puis U13A à 15h)', () => {
  const b = undated({ rec: 'ASA MAISONS ALFORT HB 2', sem: '2027-01' }), a = u13a({ sem: '2027-01' });
  const r1ext = r1({ le: SAT, h: '20:30', rec: 'NOISY LE GRAND HB', vis: 'ASA MAISONS ALFORT HB', sem: '2027-01' });
  for (const L of [[b, a], [a, b]]) { // l'ordre d'entrée ne compte pas
    const { sug } = analyse([...L, r1ext], [], TODAY);
    assert.equal(sug[b.code].d, SAT); assert.equal(sug[b.code].t, 14 * 60, 'U11B à 14h');
    assert.equal(sug[a.code].d, SAT); assert.equal(sug[a.code].t, 15 * 60 + 15, 'U13A à 15h15 : U11B garde sa durée de confort (1h15)');
  }
});
test('créneaux proposés : durée de confort, puis minimum si le confort ne passe pas', () => {
  const m = undated({ rec: 'ASA MAISONS ALFORT HB 2', sem: '2027-01' }); // U11B : confort 1h15, minimum 1h
  const x = analyse([m], [], TODAY), b = Object.values(x.booked).flat().find(([, , o]) => o.code === m.code);
  assert.equal(b[1] - b[0], 75, 'U11 : 1h15 sans contrainte');
  const ind = [{ d: SAT, de: '15:00', m: 'test' }]; // Palais indisponible dès 15h : 14h-15h reste possible au minimum
  const y = analyse([m], ind, TODAY), s = y.sug[m.code], c = Object.values(y.booked).flat().find(([, , o]) => o.code === m.code);
  assert.equal(s.d, SAT); assert.equal(s.t, 14 * 60); assert.equal(c[1] - c[0], 60, 'repli sur 1h');
});
test('créneaux proposés : dans une catégorie, B avant A', () => {
  const [b2, a1] = ['2', ''].map(n => undated({ rec: ('ASA MAISONS ALFORT HB ' + n).trim(), sem: '2027-01', h: '' }));
  const { sug } = analyse([a1, b2], [], TODAY);
  assert.ok(sug[b2.code].t < sug[a1.code].t, 'U11B a le premier créneau');
});
test('À conclure : ordre chronologique du créneau proposé (U11B, U13A, puis U11C le dimanche)', () => {
  const b = undated({ rec: 'ASA MAISONS ALFORT HB 2', sem: '2027-01' }), c = undated({ rec: 'ASA MAISONS ALFORT HB 3', sem: '2027-01' }), a = u13a({ sem: '2027-01' });
  const { A } = analyse([c, a, b], [], TODAY);
  assert.deepEqual(A.todo.map(m => m.team), ['U11B', 'U13A', 'U11C']);
});

test('U18 : horaires habituels, samedi 16h30 d\'abord, au plus près sinon', () => {
  const u18 = () => undated({ comp: 'championnat -18 ans masculins', sem: '2027-02' });
  const m = u18(), sat = add(monOf(m.wk), 5), prise = (de, a) => [{ d: sat, m: 'x', de, a }];
  const de = ind => analyse([m], ind, TODAY).sug[m.code];
  assert.deepEqual([de([]).d, de([]).t, de([]).sv], [sat, t('16:30'), false]);
  assert.equal(de(prise('18:30', '19:00')).t, t('16:30'));
  assert.equal(de(prise('16:30', '17:00')).t, t('17:00'), 'encore dans la plage');
  assert.equal(de(prise('19:15', '20:00')).t, t('16:30'));
  const tot = de(prise('18:00', '23:00'));
  assert.deepEqual([tot.d, tot.t], [sat, t('16:00')], 'hors de la plage : au plus près, le samedi');
  assert.match(tot.note, /hors de l'horaire habituel/);
  const dim = de([{ d: sat, m: 'x' }]);
  assert.deepEqual([dim.d, dim.sv], [add(sat, 1), true], 'dimanche : à surveiller');
});
test('U18 : samedi trop chargé, ils gardent le samedi et le match décalé au dimanche est à surveiller', () => {
  const j = (comp, rec) => undated({ comp: 'championnat ' + comp + ' ans masculins', sem: '2027-02', ...(rec ? { rec } : {}) });
  const u18 = j('-18'), a = j('-11'), b = j('-13', 'ASA MAISONS ALFORT HB 2'), c = j('-13'), sat = add(monOf(u18.wk), 5);
  const ind = [{ d: sat, m: 'x', de: '18:30' }];
  const { sug } = analyse([u18, a, b, c], ind, TODAY);
  assert.deepEqual([sug[u18.code].d, sug[u18.code].t], [sat, t('16:30')]);
  assert.deepEqual([a, b].map(m => sug[m.code].d), [sat, sat]);
  assert.deepEqual([sug[c.code].d, sug[c.code].sv], [add(sat, 1), true]);
  assert.match(sug[c.code].note, /les U18 gardent le samedi/);
  assert.doesNotMatch(sug[a.code].note || '', /U18/);
});
test('Seniors le samedi : 18h30 d\'abord, puis 20h30, les autres horaires en secours', () => {
  const sen = o => undated({ comp: '+16 ans masculins departemental 1', ...o });
  const a = sen(), b = sen({ comp: '+16 ans masculins departemental 3', rec: 'ASA MAISONS ALFORT HB 2' });
  const { sug } = analyse([a, b], [], TODAY, ENT);
  assert.deepEqual([sug[a.code].t, sug[b.code].t].sort(), [t('18:30'), t('20:30')]);
  const pris = mk({ comp: '+16 ans masculins departemental 3', h: '20:00' }), seul = sen(); // 20h-22h occupé : 18h30 ne tient pas, secours à 18h
  assert.equal(analyse([pris, seul], [], TODAY, ENT).sug[seul.code].t, t('18:00'));
});
