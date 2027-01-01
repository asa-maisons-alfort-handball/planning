// Planification : créneaux décidés ou essayés, contrôle d'un horaire, date de report (assets/planning.js, assets/admin/report.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, avecCreneaux } from '../assets/model.js';
import { datesReport, possible, mailReport } from '../assets/admin/report.js';
import { congeDe } from '../assets/admin/lundi.js';
import { inversion, mailInversion, copiesInversion } from '../assets/admin/inversion.js';
import { mk, away, undated, TODAY, t } from './helpers.mjs';

const SAT = '2027-01-09', SUN = '2027-01-10';
const u11b = (o = {}) => undated({ rec: 'ASA MAISONS ALFORT HB 2', ...o }), u13b = (o = {}) => undated({ comp: 'championnat -13 ans masculins', rec: 'ASA MAISONS ALFORT HB 2', ...o });

test('créneau décidé : gardé tel quel, les autres propositions se calent autour', () => {
  const a = u11b(), b = u13b(), avant = analyse([a, b], [], TODAY).sug;
  assert.equal(avant[a.code].t, t('14:00'));
  const { sug } = analyse([a, b], [], TODAY, null, [{ code: b.code, le: SAT, h: '14:00' }]);
  assert.deepEqual([sug[b.code].d, sug[b.code].t, sug[b.code].pin, sug[b.code].essai], [SAT, t('14:00'), true, false]);
  assert.ok(sug[a.code].d !== SAT || sug[a.code].t >= t('15:15'), 'plus de proposition sur le créneau décidé');
});
test('créneau décidé : ignoré quand le match est fixé ou a disparu', () => {
  const fixe = mk({ h: '16:00' });
  const R = analyse([fixe], [], TODAY, null, [{ code: fixe.code, le: SAT, h: '14:00' }, { code: 'INCONNU', le: SAT, h: '15:00' }]);
  assert.equal(R.booked[SAT].length, 1); assert.deepEqual(R.sug, {});
});
test('contrôle d\'un horaire : ce qui empêche', () => {
  const m = u11b(), pris = mk({ h: '15:00' }), { verifier } = analyse([m, pris], [{ d: SUN, m: 'Tournoi' }], TODAY);
  assert.deepEqual(verifier(m, SAT, t('16:00')).non, []);
  assert.match(verifier(m, SAT, t('14:30')).non.join(), /chevauche U11A à 15:00/);
  assert.match(verifier(m, SAT, t('18:00')).non.join(), /hors règlement/);
  assert.match(verifier(m, SAT, t('22:00')).non.join(), /hors des plages/);
  assert.match(verifier(m, SUN, t('11:00')).non.join(), /indisponible \(Tournoi\)/);
  assert.match(verifier(m, '2026-12-05', t('14:00')).non.join(), /date passée/);
});
test('contrôle d\'un horaire : une simple proposition ne bloque pas, un essai si', () => {
  const a = u11b(), b = u13b();
  assert.deepEqual(analyse([a, b], [], TODAY).verifier(b, SAT, t('14:00')).non, []);
  assert.match(analyse([a, b], [], TODAY, null, [{ code: a.code, le: SAT, h: '14:00', essai: true }]).verifier(b, SAT, t('14:00')).non.join(), /chevauche U11B/);
});
test('contrôle d\'un horaire : préférence et match de l\'entraîneur', () => {
  const c = undated({ rec: 'ASA MAISONS ALFORT HB 3' }), a = undated(), n2 = mk({ comp: 'nationale 2 masculine', h: '19:00' });
  const { verifier } = analyse([c, a, n2], [], TODAY);
  const v = verifier(c, SAT, t('14:00')); assert.match(v.sv.join(), /dimanche matin/); assert.equal(v.gene, false);
  assert.deepEqual(verifier(c, SUN, t('10:00')).sv, []);
  assert.equal(verifier(a, SAT, t('17:00')).gene, true, 'U11A dans les 90 min avant la N2');
});
test('autres créneaux : jamais la proposition elle-même ni un créneau pris', () => {
  const m = u11b(), pris = mk({ h: '16:00' }), R = analyse([m, pris], [], TODAY), L = R.autres(m), s = R.sug[m.code];
  assert.ok(L.length >= 3);
  for (const c of L) { assert.deepEqual(R.verifier(m, c.d, c.t).non, []); assert.ok(c.d !== s.d || Math.abs(c.t - s.t) >= m.dur); }
});

const CONG = [{ du: '2027-02-06', au: '2027-02-21', m: "Vacances d'hiver" }, { du: '2027-03-29', au: '2027-03-29', m: 'Lundi de Pâques' }];
const ENT = { salles: {}, equipes: [{ team: 'U11B', label: 'U11B', coachs: ['X'], cr: [] }, { team: 'U13B', label: 'U13B', coachs: ['X'], cr: [] }] };
const ctx = (UP, IND = []) => ({ UP, AN: analyse(UP, IND, TODAY, ENT), ENT, conges: CONG, today: TODAY });
const fin = () => away({ comp: '+16 ans masculins departemental 1', sem: '2027-13', le: '2027-04-03', h: '18:00' }); // prolonge la saison jusqu'au 3 avril
const de = (L, sat) => L.find(x => x.sat === sat);

test('report : équipe, entraîneur, congés et Palais croisés', () => {
  const m = mk({ rec: 'ASA MAISONS ALFORT HB 2', h: '16:00' });
  const UP = [m, away({ vis: 'ASA MAISONS ALFORT HB 2', le: '2027-01-16', sem: '2027-02' }), u13b({ sem: '2027-03' }), fin()];
  const L = datesReport(m, ctx(UP, [{ d: '2027-01-30', m: 'x' }, { d: '2027-01-31', m: 'x' }]));
  assert.equal(de(L, '2027-01-16').equipe, 'non'); assert.equal(possible(de(L, '2027-01-16')), false);
  assert.equal(de(L, '2027-01-23').coach, 'sv', 'match de son autre équipe pas encore fixé');
  assert.equal(de(L, '2027-01-30').palais, 'non'); assert.equal(de(L, '2027-01-30').creneau, null);
  assert.equal(de(L, '2027-02-13').conge, 'non'); assert.equal(de(L, '2027-03-27').conge, 'sv', 'pont');
  assert.equal(L[0].rang, 0); assert.ok(L[0].creneau);
  assert.ok(L.every((x, i) => !i || x.rang >= L[i - 1].rang), 'du meilleur au moins bon');
  assert.ok(L.every(x => x.sat >= '2026-12-26'), 'pas avant le délai');
});
test('report : même week-end seulement l\'autre jour, pour un match à domicile fixé', () => {
  const m = mk({ rec: 'ASA MAISONS ALFORT HB 2' }), x = de(datesReport(m, ctx([m, fin()])), SAT);
  assert.equal(x.meme, true); assert.equal(x.creneau.d, SUN);
  const e = away({ vis: 'ASA MAISONS ALFORT HB 2' }); assert.equal(de(datesReport(e, ctx([e, fin()])), SAT), undefined);
});
test('report à domicile : l\'heure proposée laisse le temps à l\'entraîneur', () => {
  const m = mk({ rec: 'ASA MAISONS ALFORT HB 2' }), o = away({ comp: 'championnat -13 ans masculins', vis: 'ASA MAISONS ALFORT HB 2', le: '2027-01-16', sem: '2027-02', h: '14:00' });
  const x = de(datesReport(m, ctx([m, o, fin()])), '2027-01-16');
  assert.ok(x.creneau && (x.creneau.d !== '2027-01-16' || x.creneau.t >= t('16:45')));
});
test('report à l\'extérieur : pas de colonne Palais, entraîneur pris un seul jour = à vérifier', () => {
  const m = away({ vis: 'ASA MAISONS ALFORT HB 2' }), o = u => away({ comp: 'championnat -13 ans masculins', vis: 'ASA MAISONS ALFORT HB 2', sem: '2027-02', ...u });
  const un = de(datesReport(m, ctx([m, o({ le: '2027-01-16' }), fin()])), '2027-01-16'); assert.equal(un.palais, null); assert.equal(un.coach, 'sv'); assert.match(un.notes.join(), /possible le dimanche/);
  assert.equal(de(datesReport(m, ctx([m, o({ le: '2027-01-16' }), o({ le: '2027-01-17' }), fin()])), '2027-01-16').coach, 'non');
});
test('report : mail au club adverse', () => {
  const m = mk({ code: 'WAX' }), txt = mailReport(m, [{ sat: '2027-02-27', creneau: { d: '2027-02-27', t: t('14:00') } }]);
  assert.match(txt, /N° rencontre Gesthand WAX/); assert.match(txt, /vous recevoir le samedi 9 janvier à 14:00/); assert.match(txt, /• samedi 27 février à 14:00/);
  const e = away({ le: '', h: '', sem: '2027-04' }), tx = mailReport(e, [{ sat: '2027-02-27', creneau: null }]);
  assert.match(tx, /jouer chez vous le week-end des 30 et 31 janvier/); assert.match(tx, /• week-end des 27 et 28 février/);
});
test('congés : vacances, pont, ou rien', () => {
  assert.equal(congeDe(['2027-02-06', '2027-02-07'], CONG).pont, false);
  assert.equal(congeDe(['2027-03-27', '2027-03-28'], CONG).pont, true);
  assert.equal(congeDe(['2027-03-06', '2027-03-07'], CONG), null);
});

test('site public : un créneau décidé un autre week-end range le match à sa vraie semaine', () => {
  const m = undated(), UP = [m, away({ code: 'EXT', le: '', h: '' })], voir = le => avecCreneaux(UP, analyse(UP, [], TODAY, null, [{ code: m.code, le, h: '16:00' }]).sug, TODAY);
  const [a, b] = voir('2027-04-24');
  assert.deepEqual([a.wk, a.sug.d], ['2027-16', '2027-04-24']); assert.equal(b.sug, undefined, 'extérieur : jamais de créneau');
  assert.equal(m.wk === '2027-16', false); assert.equal(m.sug, undefined, 'la liste de départ ne change pas');
  // décidé, jamais saisi, date passée : plus rien d'annoncé, le match reste à sa semaine de Gesthand
  const [p] = voir('2026-01-03'); assert.equal(p.sug, undefined); assert.equal(p.wk, m.wk);
});

const ALLER = { h: '16:00' }, RETOUR = { le: '2027-03-13', sem: '2027-10', h: '15:00' };
const inv = (m, UP, IND = []) => inversion(m, ctx(UP, IND));
test('inversion : Palais libre ou non le week-end du match retour', () => {
  const m = mk(ALLER), r = away(RETOUR), x = inv(m, [m, r]);
  assert.equal(x.retour, r); assert.equal(x.creneau.d, '2027-03-13'); assert.equal(x.conge, null);
  assert.equal(inv(m, [m, r], [{ d: '2027-03-13', m: 'x' }]).creneau.d, '2027-03-14', 'samedi pris : dimanche');
  const non = inv(m, [m, r], [{ d: '2027-03-13', m: 'x' }, { d: '2027-03-14', m: 'x' }]);
  assert.equal(non.retour, r); assert.equal(non.creneau, null);
  assert.ok(inv(m, [m, away({ le: '', h: '', sem: '2027-10' })]).creneau, 'retour sans date : sa semaine');
});
test('inversion : match retour absent, autre poule ou autre adversaire, et match à l\'extérieur', () => {
  const m = mk(ALLER);
  for (const o of [{ poule: 'AUTRE' }, { rec: 'US TIERS HB' }, { le: '2026-12-05', sem: '2026-49' }, { le: '', h: '', sem: '2026-48' }]) assert.equal(inv(m, [m, away({ ...RETOUR, ...o })]).retour, null);
  assert.equal(inv(away(RETOUR), [m]), null);
});
test('mail d\'inversion : date prévue, date proposée, code, aucune adresse', () => {
  const m = mk(ALLER), txt = mailInversion(m, { d: '2027-03-13', t: t('14:00') });
  assert.match(txt, /Rencontre ASA \/ .+ \(N° rencontre Gesthand T\d+\)/);
  assert.match(txt, /vous recevoir le samedi 9 janvier à 16:00/);
  assert.match(txt, /nous vous recevrons le samedi 13 mars à 14:00/);
  assert.doesNotMatch(txt, /@/);
  assert.match(copiesInversion(m), /5894000\.coc@/);
  assert.match(copiesInversion(mk({ comp: 'regionale 2 -15 ans' })), /5800000\.coc@/);
});
