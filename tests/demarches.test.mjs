// Démarches : inversions, reports, Juilliottes, mairie (assets/demarches.js, assets/admin/demandes.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { aRelancer, dernierContact, demEnCours, etatMatch, demChange, demGarder, changerStatut, majArchive, bilan, aRevoir, statutsDe, histoireMatch, sigDemarche, noterContact, annulable, annulerContact } from '../assets/model.js';
import { undated, mk, away } from './helpers.mjs';

const dem = (o = {}) => ({ id: 'a', ty: 'report', qui: 'HBC Choisy-le-Roi', obj: 'Report', codes: [], was: {}, env: '2026-12-07', st: 'attente', ...o });

test('demandes : à relancer sept jours après l\'envoi ou la dernière relance, tant qu\'elles sont en attente', () => {
  assert.equal(aRelancer(dem(), '2026-12-13'), false);
  assert.equal(aRelancer(dem(), '2026-12-14'), true);
  assert.equal(aRelancer(dem({ rel: '2026-12-14' }), '2026-12-20'), false);
  assert.equal(aRelancer(dem({ rel: '2026-12-14' }), '2026-12-21'), true);
  assert.equal(dernierContact(dem({ rel: '2026-12-14' })), '2026-12-14');
  for (const st of ['acceptee', 'refusee', 'saisie']) assert.equal(aRelancer(dem({ st }), '2027-03-01'), false, st);
});
test('demandes : une inversion ou un report accepté reste en cours jusqu\'à la saisie dans Gesthand', () => {
  assert.equal(demEnCours(dem({ st: 'acceptee' })), true);
  assert.equal(demEnCours(dem({ ty: 'inversion', st: 'acceptee' })), true);
  assert.equal(demEnCours(dem({ ty: 'juilliottes', st: 'acceptee' })), false);
  assert.equal(demEnCours(dem({ st: 'saisie' })), false);
  assert.equal(demEnCours(dem({ st: 'refusee' })), false);
});
test('demandes : match modifié dans Gesthand (report fixé, inversion, match disparu)', () => {
  const m0 = undated({ code: 'R1', rec: 'HBC CHOISY-LE-ROI 2', vis: 'ASA MAISONS ALFORT HB 2', sem: '2027-01' });
  const d = dem({ codes: ['R1', 'I1', 'X1'], was: { R1: etatMatch(m0), I1: etatMatch(mk({ code: 'I1' })), X1: etatMatch(mk({ code: 'X1' })) } });
  assert.equal(d.was.R1, 'sem. 2027-01 ext.');
  // rien n'a changé
  let UP = [m0, mk({ code: 'I1' }), mk({ code: 'X1' })];
  assert.deepEqual(demChange(d, UP), []);
  // report fixé à une nouvelle date ; inversion (on se déplace) ; match retiré des matchs à venir
  UP = [away({ code: 'R1', rec: 'HBC CHOISY-LE-ROI 2', le: '2027-03-13', h: '20:00' }), away({ code: 'I1' })];
  assert.deepEqual(demChange(d, UP).map(x => [x.c, !!x.m]), [['R1', true], ['I1', true], ['X1', false]]);
  // code ajouté après coup sans état connu : rien à signaler
  assert.deepEqual(demChange(dem({ codes: ['R1'] }), UP), []);
});
test('demandes : les terminées sont gardées jusqu\'à la fin de la saison', () => {
  const l = [dem({ id: '1' }), dem({ id: '2', st: 'refusee', fin: '2026-07-31' }), dem({ id: '3', st: 'saisie', fin: '2026-08-01' }), dem({ id: '4', st: 'acceptee', fin: '2026-01-01' })];
  assert.deepEqual(demGarder(l, '2026-12-14').map(d => d.id), ['1', '3', '4']);
  assert.deepEqual(demGarder(l, '2027-07-31').map(d => d.id), ['1', '3', '4'], 'dernier jour de la saison');
  assert.deepEqual(demGarder(l, '2027-08-01').map(d => d.id), ['1', '4'], 'nouvelle saison : seules restent celles en cours');
});

test('démarche passée directement de « À envoyer » à « Acceptée » : comptée dans le bilan', () => {
  const d = changerStatut({ ty: 'juilliottes', st: 'envoyer', codes: [] }, 'acceptee', '2026-12-22');
  assert.deepEqual([d.env, d.fin], ['2026-12-22', '2026-12-22']);
  assert.equal(bilan(majArchive({}, { demandes: [d] }, '2026-12-22').saisons['2026-2027']).demandes[0].ok, 1);
  // la date d'envoi déjà connue ne change pas ; un retour à « À envoyer » l'efface
  assert.equal(changerStatut({ ty: 'report', st: 'attente', env: '2026-12-01' }, 'acceptee', '2026-12-22').env, '2026-12-01');
  const r = changerStatut({ ty: 'report', st: 'refusee', env: '2026-12-01', rel: '2026-12-08', fin: '2026-12-10' }, 'envoyer', '2026-12-22');
  assert.ok(!('env' in r) && !('rel' in r) && !('fin' in r));
});

test('démarche reçue : à répondre, puis pas de relance automatique, seulement le jour choisi', () => {
  const d = dem({ sens: 'recue', env: '2026-12-11', st: 'repondre' });
  assert.equal(demEnCours(d), true);
  assert.ok(statutsDe(d).includes('repondre') && !statutsDe(d).includes('envoyer'));
  assert.ok(statutsDe(dem()).includes('envoyer') && !statutsDe(dem()).includes('repondre'));
  const r = changerStatut(d, 'attente', '2026-12-12');
  assert.deepEqual([r.env, r.rep], ['2026-12-11', '2026-12-12']);
  assert.equal(aRelancer(r, '2027-03-01'), false);
  assert.equal(aRevoir(r, '2027-03-01'), false, 'sans date choisie');
  assert.equal(aRevoir({ ...r, rev: '2027-01-04' }, '2027-01-03'), false);
  assert.equal(aRevoir({ ...r, rev: '2027-01-04' }, '2027-01-04'), true);
  // une fois qu'on a relancé, la règle de la semaine s'applique
  assert.equal(aRelancer({ ...r, rel: '2027-01-04' }, '2027-01-11'), true);
});
test('démarche reçue : distinguée dans le bilan et dans l\'histoire du match', () => {
  const d = dem({ sens: 'recue', codes: ['A'], rep: '2026-12-12' });
  assert.equal(bilan(majArchive({}, { demandes: [d, dem()] }, '2026-12-22').saisons['2026-2027']).demandes[0].recues, 1);
  assert.deepEqual(histoireMatch('A', { demandes: [d] }).map(e => e.titre), ['Report : demande reçue', 'Report : réponse']);
});

test('démarche annulée : close, sans date d\'envoi inventée, non comptée au bilan', () => {
  const d = changerStatut({ ty: 'juilliottes', st: 'envoyer', codes: [] }, 'annulee', '2026-12-29');
  assert.deepEqual([d.env, d.fin, demEnCours(d)], [undefined, '2026-12-29', false]);
  const r = changerStatut(dem({ sens: 'recue', st: 'repondre', rev: '2027-01-04' }), 'annulee', '2026-12-29');
  assert.ok(!('rep' in r) && !('rev' in r));
  assert.equal(bilan(majArchive({}, { demandes: [changerStatut(dem(), 'annulee', '2026-12-29'), dem()] }, '2026-12-29').saisons['2026-2027']).demandes[0].total, 1);
});

test('« Fait » : seulement une demande à revoir ou un match modifié ; la marque ne vaut que pour cette échéance', () => {
  const recue = dem({ sens: 'recue', rev: '2027-01-04', env: '2026-12-11' });
  assert.equal(sigDemarche(recue, [], '2027-01-03'), '');
  assert.equal(sigDemarche(recue, [], '2027-01-04'), 'revoir 2027-01-04');
  assert.equal(sigDemarche({ ...recue, rev: '2027-01-11' }, [], '2027-01-11'), 'revoir 2027-01-11', 'nouvelle date : la ligne revient');
  assert.equal(sigDemarche(dem(), [], '2026-12-14'), '', 'à relancer : bouton « Relancé aujourd\'hui »');
  assert.equal(sigDemarche(dem({ st: 'repondre' }), [], '2026-12-14'), '');
  assert.equal(sigDemarche(dem({ st: 'envoyer' }), [], '2026-12-14'), '');
  const d = dem({ codes: ['R1'], was: { R1: 'sem. 2027-01 ext.' } });
  const un = sigDemarche(d, [away({ code: 'R1', le: '2027-03-13', h: '20:00' })], '2026-12-08');
  const deux = sigDemarche(d, [away({ code: 'R1', le: '2027-03-20', h: '20:00' })], '2026-12-08');
  assert.match(un, /^change R1 /);
  assert.notEqual(un, deux, 'nouveau changement : la ligne revient');
});

test('relance ou réponse notée par erreur : l\'annulation rend l\'état d\'avant, pendant sept jours', () => {
  for (const [avant, act] of [[dem(), 'relance'], [dem({ rel: '2026-12-14', sens: 'recue', rev: '2026-12-30' }), 'relance'], [dem({ st: 'repondre', sens: 'recue' }), 'reponse']]) {
    const n = noterContact(avant, act, '2026-12-29');
    assert.equal(n.st, 'attente');
    assert.equal(annulable(n, '2027-01-04'), true);
    assert.equal(annulable(n, '2027-01-05'), false);
    assert.deepEqual(annulerContact(n), avant);
    assert.deepEqual(annulerContact(noterContact(n, act, '2026-12-29')), avant, 'deux clics le même jour');
    assert.equal(changerStatut(n, 'acceptee', '2026-12-30').avant, undefined, 'statut changé depuis : plus d\'annulation');
  }
  assert.equal(annulable(dem(), '2026-12-29'), false);
});
