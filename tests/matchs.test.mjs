import test from 'node:test';
import assert from 'node:assert/strict';
import { evenements, ajouterJournal, journalEnLigne, histoireMatch, weekendsJoues, resultatsWeekend, titreVedette, texteResultats, ficheMatch, positions, invaincueDepuis, saisonClub, retroEquipe, chiffresRetro, courbeSaison , changementsClub } from '../assets/model.js';
import { DESSINS } from '../assets/dessins.js';
import { ficheHtml } from '../assets/pages-matchs.js';
import { raw, mk, TODAY } from './helpers.mjs';

const joue = (code, scr, scv, o = {}) => mk({ code, le: '2026-12-05', sem: 49, scr, scv, ...o });
test('résultats : victoires d\'abord, match du week-end = victoire serrée, scores manquants signalés', () => {
  const past = [joue('A', 20, 30), joue('B', 40, 20), joue('C', 30, 29), joue('D', 22, 22)];
  const sans = mk({ code: 'E', le: '2026-12-05', sem: 49 });
  const R = resultatsWeekend(past[0].wk, past, [sans], TODAY);
  assert.deepEqual(R.joues.map(x => x.r), ['v', 'v', 'n', 'd']);
  assert.equal(R.vedette.m.code, 'C');
  assert.match(titreVedette(R.vedette), /victoire d'un but/);
  assert.deepEqual(R.sans.map(m => m.code), ['E']);
  assert.deepEqual(R.n, { v: 2, n: 1, d: 1 });
  assert.deepEqual(weekendsJoues(past), [past[0].wk]);
  assert.match(texteResultats('5 déc.', R, 'https://exemple/'), /30-29/);
});
test('fiche : derniers matchs de la même équipe, matchs du même jour, classement seulement si les deux équipes y sont', () => {
  const up = [mk({ code: 'F', le: '2027-01-09' }), mk({ code: 'G', le: '2027-01-09', h: '16:30' })];
  const past = [joue('A', 30, 20), joue('B', 30, 20, { le: '2026-12-06' }), joue('C', 30, 20, { le: '2026-12-07' })];
  const F = ficheMatch('F', up, past);
  assert.equal(F.derniers.length, 3);
  assert.deepEqual(F.memeJour.map(m => m.code), ['G']);
  assert.equal(invaincueDepuis(F.m, past), '2026-12-05');
  assert.equal(ficheMatch('?', up, past), null);
  const m = F.m, adv = m.home ? m.vis : m.rec;
  assert.ok(positions(m, { rows: [{ e: 'NOUS', nous: true }, { e: adv }] }));
  assert.equal(positions(m, { rows: [{ e: 'NOUS', nous: true }, { e: 'AUTRE' }] }), null);
});
test('match du week-end : sans victoire d\'un ou deux buts, le plus grand écart', () => {
  const past = [joue('A', 30, 25), joue('B', 40, 20), joue('C', 20, 30)];
  assert.equal(resultatsWeekend(past[0].wk, past, [], TODAY).vedette.m.code, 'B');
});
test('journal : nouveau, date fixée, déplacé, date retirée', () => {
  const a = raw({ code: 'A', le: '', h: '' }), b = raw({ code: 'B' }), c = raw({ code: 'C' });
  const E = evenements({ up: [a, b, c], past: [] }, { up: [{ ...a, le: '2027-01-09', h: '18:30' }, { ...b, h: '20:45' }, { ...c, le: '', h: '' }, raw({ code: 'D' })], past: [] }, '2026-12-20T10:00:00.000Z');
  assert.deepEqual(E.map(e => e.ty), ['conclu', 'modif', 'retrait', 'nouveau']);
  assert.equal(E[1].avant.h, b.h);
});
test('journal : rien à noter quand un match passe de « à venir » à « joué »', () => {
  const m = raw({ code: 'A' });
  assert.deepEqual(evenements({ up: [m], past: [] }, { up: [], past: [{ ...m, scr: 30, scv: 20 }] }, 'x'), []);
});
test('journal : après un retour en arrière, les imports annulés disparaissent', () => {
  const J = { evts: [{ at: '2026-12-01' }, { at: '2026-12-10' }] };
  assert.deepEqual(journalEnLigne(J, '2026-12-05').map(e => e.at), ['2026-12-01']);
  assert.deepEqual(ajouterJournal(J, [{ at: '2026-12-20' }], '2026-12-05').evts.map(e => e.at), ['2026-12-01', '2026-12-20']);
});
test('histoire d\'un match : imports, démarches et créneau décidé dans l\'ordre', () => {
  const H = histoireMatch('A', { evts: [{ at: '2026-12-07T10:00:00Z', ty: 'nouveau', code: 'A', le: '2026-12-19', h: '15:45', home: false }],
    demandes: [{ codes: ['A'], ty: 'report', st: 'acceptee', env: '2026-12-14', fin: '2026-12-19', qui: 'Club de Nogent', obj: 'Report' }], decides: [{ code: 'A', le: '2027-01-13', h: '19:30', at: '2026-12-16T09:00:00Z' }] });
  assert.deepEqual(H.map(x => x.titre), ['Match ajouté', 'Report : demande envoyée', 'Créneau noté « Décidé »', 'Report : acceptée']);
});
test('fiche : les derniers matchs vont du plus récent au plus ancien, cinq au plus', () => {
  const past = [1, 2, 3, 4, 5, 6].map(n => joue('P' + n, 30, 20, { le: '2026-11-0' + n }));
  assert.deepEqual(ficheMatch('F', [mk({ code: 'F', le: '2027-01-09' })], past).derniers.map(x => x.m.code), ['P6', 'P5', 'P4', 'P3', 'P2']);
});

test('saison du club : chiffres tirés de notre ligne de classement', () => {
  const C = (p, g, n, d, autres) => ({ at: '2026-12-20T10:00:00Z', rows: [{ nous: true, p, g, n, d, j: g + n + d }, ...Array(autres).fill({ e: 'X' })] });
  const S = saisonClub({ 'N2 (Entente)': C(3, 6, 3, 1, 11), U13A: C(1, 2, 0, 0, 5), U13B: C(8, 0, 0, 2, 7), U18A: { rows: [] } });
  assert.deepEqual([S.equipes.length, S.victoires, S.matchs, S.premieres, S.podium, S.maxJ], [3, 8, 14, 1, 2, 10]);
  assert.equal(S.equipes[0].sur, 12);
});
test('courbe de la saison : moyenne de trois week-ends joués, sans les coupes, huit points au plus, saison en cours seulement', () => {
  // un match à domicile par semaine à partir du samedi 05/09/2026 : v, d, n, v… ; mk() garde le score dans le sens recevant-visiteur
  const ref = joue('Z', 30, 20), sam = i => new Date(Date.UTC(2026, 8, 5 + 7 * i)).toISOString().slice(0, 10);
  const m = (i, r, o = {}) => { const [n, e] = { v: [30, 20], n: [25, 25], d: [20, 30] }[r]; return { ...ref, code: 'C' + i + r, comp: 'championnat', le: sam(i), scr: String(ref.home ? n : e), scv: String(ref.home ? e : n), ...o }; };
  const T = '2026-12-22', arr = l => l && l.map(x => +x.toFixed(2));
  assert.equal(courbeSaison([m(0, 'v'), m(1, 'v')], T), null);
  assert.deepEqual(arr(courbeSaison([m(2, 'n'), m(0, 'v'), m(1, 'd')], T)), [1, 0.5, 0.5]);
  // tous les matchs pèsent pareil, un dimanche compte avec son samedi, un week-end sans match ne coupe pas la courbe
  assert.deepEqual(arr(courbeSaison([m(0, 'v'), m(0, 'v', { le: '2026-09-06' }), m(1, 'd'), m(5, 'd')], T)), [1, 0.67, 0.5]);
  const base = [m(0, 'v'), m(1, 'd'), m(2, 'n')];
  assert.deepEqual(courbeSaison([...base, m(3, 'v', { comp: 'COUPE DU VAL-DE-MARNE' }), m(3, 'v', { scr: '', scv: '' }), m(3, 'v', { le: '2026-05-16' })], T), courbeSaison(base, T));
  assert.deepEqual(arr(courbeSaison([...'ddddddvvvvv'].map((r, i) => m(i, r)), T)), [0, 0, 0, 0.33, 0.67, 1, 1, 1]);
  assert.equal(courbeSaison(base, '2027-08-15'), null);
});
test('dessin de la saison : un point par week-end, ligne plate et un seul point tout à droite en début de saison', () => {
  const ronds = h => [...h.split('</mask>')[1].matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)].map(x => [+x[1], +x[2]]);
  assert.deepEqual(ronds(DESSINS.saison(null)), [[152.3, 42]]);
  assert.match(DESSINS.saison(null), /d="M3.1 42L152.3 42"/);
  // tracé témoin de la maquette validée (résultats au 20/12/2026)
  assert.deepEqual(ronds(DESSINS.saison([0.45, 0.78, 0.62, 0.44, 0.33, 0.5, 0.67, 0.68])), [[7.7, 50.6], [28.4, 22.3], [49, 36], [69.7, 51.4], [90.3, 60.9], [111, 46.3], [131.6, 31.7], [152.3, 30.9]]);
  assert.deepEqual(ronds(DESSINS.saison([1, 0.5, 0])).map(p => p[1]), [12, 46.3, 72]);
});
test('dessins du bandeau : couleur du texte partout (U11 en foncé), blanc et noir réservés aux masques', () => {
  for (const [k, d] of Object.entries(DESSINS)) {
    const h = typeof d === 'function' ? d(k === 'saison' ? null : '2026-2027') : d;
    assert.doesNotMatch(h.replace(/<mask[\s\S]*?<\/mask>/g, ''), /#[0-9a-f]{3}/i, k); assert.match(h, /viewBox="0 0 160 190"/, k);
    for (const [, id] of h.matchAll(/url\(#([\w-]+)\)/g)) assert.ok(h.includes(`id="${id}"`), k + ' : ' + id);
  }
  assert.match(DESSINS.calendrier('2026-2027'), />2026-2027<\/text>/);
});
test('rétro : rien avant trois matchs ; victoires, buts, plus large victoire et série sans défaite', () => {
  const l = [['A', 20, 30, '05'], ['B', 40, 20, '06'], ['C', 30, 29, '07'], ['D', 22, 22, '08']].map(([c, a, b, j]) => joue(c, a, b, { le: '2026-12-' + j }));
  const team = l[0].team;
  assert.equal(retroEquipe(team, l.slice(0, 2), '2026-12-22'), null);
  const R = retroEquipe(team, l, '2026-12-22'), pts = l.map(m => +(m.home ? m.scr : m.scv));
  assert.equal(R.buts, pts.reduce((a, b) => a + b));
  assert.equal(R.j, 4);
  assert.equal(R.serie, 3);
  assert.equal(R.titre, 'La première moitié de saison');
  assert.ok(R.large && R.large.a > R.large.b);
  assert.equal(chiffresRetro(R)[1][1], 'buts marqués');
  assert.equal(retroEquipe(team, l, '2027-09-22'), null);
});
test('fiche, « Les deux équipes » : « Ent. » pour les équipes de l\'entente, « ASA » pour les autres', () => {
  const nous = team => {
    const up = [{ ...mk({ code: 'F' }), team }], m = up[0];
    const h = ficheHtml('F', { up, past: [], classements: { [team]: { rows: [{ e: 'NOUS', nous: true, p: 2, diff: 1 }, { e: m.vis, p: 12, diff: -1 }] } } });
    return h.match(/<thead><tr><th scope="col">([^<]*)/)[1];
  };
  assert.deepEqual(['N2 (Entente)', 'Seniors R1', 'Seniors D1', 'U18A', 'U13A'].map(nous), ['Ent. N2', 'Ent. R1', 'ASA D1', 'ASA U18', 'ASA U13A']);
});

test('Ce qui a changé : dernier changement par match à venir, récent, groupé par jour d\'import', () => {
  const e = (at, code, le) => ({ at, ty: 'conclu', code, le });
  const j = { evts: [e('2026-12-01T09:00:00Z', 'VIEUX', '2027-02-01'), e('2026-12-22T09:00:00Z', 'A', '2027-01-30'), e('2026-12-22T09:00:00Z', 'PASSE', '2026-12-30'), e('2026-12-28T23:30:00Z', 'A', '2027-01-31'), e('2026-12-28T23:30:00Z', 'SANS', ''), e('2027-01-05T09:00:00Z', 'B', '2027-02-01')] };
  const up = ['VIEUX', 'A', 'SANS', 'B', 'PASSE'].map(code => ({ code, le: code === 'PASSE' ? '2026-12-30' : code === 'SANS' ? '' : '2027-02-01' }));
  const g = changementsClub(j, '2026-12-29T00:00:00Z', up, '2027-01-01', 14);
  assert.deepEqual(g.map(x => [x.jour, x.evts.map(v => v.code + ' ' + v.le)]), [['2026-12-29', ['SANS ', 'A 2027-01-31']]]);
});
