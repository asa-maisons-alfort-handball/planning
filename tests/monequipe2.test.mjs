// Page d'équipe (20/12/2026) : bandeau, matchs joués, classement de la fédération, vues d'entraînements publiques
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { enteteHtml, jouesHtml, classementHtml } from '../assets/ui.js';
import { vuesEntr, VUES_ENTR, parCoach } from '../assets/entrainements-vues.js';
import { ffhbClassement, lireClassements, fusionClassements, fusionMatchs } from '../scripts/ffhb-core.js';
import { FFHB_EQUIPES, CONTACT } from '../assets/reglages.js';
import { mk, TODAY } from './helpers.mjs';

globalThis.window = {};
const json = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));

test('en-tête : une équipe garde la ligne « Prochain match » et le compte à rebours, plusieurs équipes ne l\'ont plus', () => {
  const m = mk({ le: '2027-01-09', sem: '2027-01' });
  const h = enteteHtml([m.team], m, TODAY, { code: t => t });
  assert.match(h, /Prochain match/); assert.match(h, /samedi 9 janv\./); assert.match(h, /14:00/); assert.match(h, /J-28/); assert.match(h, /data-menu/);
  const h2 = enteteHtml(['U11A', 'U13A'], m, TODAY, { cats: { U11A: 'U11', U13A: 'U13' }, code: t => t, stats: { n: 12, serres: 1 } });
  assert.doesNotMatch(h2, /Prochain match/); assert.doesNotMatch(h2, /J-28/); assert.doesNotMatch(h2, /Mes équipes/);
  assert.match(h2, /U11A.*U13A/s); assert.match(h2, /12 matchs à venir · <b>1 enchaînement serré<\/b>/);
  assert.equal((h2.match(/<i style="background:/g) || []).length, 2, 'un liseré par équipe');
  assert.doesNotMatch(enteteHtml(['U11A', 'U13A'], null, TODAY, { stats: { n: 1, serres: 0 } }), /enchaînement/);
});

test('matchs joués : du plus récent au plus ancien, avec le bilan', () => {
  const a = mk({ le: '2026-11-07', scr: '20', scv: '10', vis: 'PREMIER' }), b = mk({ le: '2026-11-21', scr: '8', scv: '12', vis: 'SECOND' });
  const h = jouesHtml([b, a], false);
  assert.match(h, /2 matchs · 1 V 0 N 1 D/);
  assert.ok(h.indexOf('Second') < h.indexOf('Premier'), 'ordre conservé : le plus récent en premier');
  assert.equal(jouesHtml([], false), '');
});

test('classement : notre ligne en évidence, lien vers la fédération, faute de données un message', () => {
  const C = { at: '2026-12-20T18:00:00Z', url: 'https://www.ffhandball.fr/x/equipe-1/', poule: 'DEPARTEMENTALE 3 POULE B', rows: [{ p: 1, e: 'AUTRE', pts: 6, j: 2, g: 2, n: 0, d: 0, diff: 10 }, { p: 2, e: 'ASA MAISONS ALFORT HB', pts: 4, j: 2, g: 1, n: 0, d: 1, diff: -2, nous: true }] };
  const h = classementHtml('U13A', 'U13', C);
  assert.equal((h.match(/class="nous"/g) || []).length, 1);
  assert.match(h, /Départementale 3 poule B/); assert.match(h, /href="https:\/\/www\.ffhandball\.fr\/x\/equipe-1\/"/); assert.match(h, /relevé le 20 déc\./); assert.match(h, /\+10/);
  assert.match(classementHtml('U13A', 'U13', null), /pas encore disponible/);
});

test('fédération : le classement est lu dans la page « équipe », notre ligne repérée par l\'équipe de la page', async () => {
  const attr = o => `<smartfire-component attributes="${JSON.stringify(o).replace(/"/g, '&quot;')}"></smartfire-component>`;
  const html = attr({ selected_equipe: { id: '42' }, selected_poule: { libelle: 'POULE 2' } }) + attr({ classements: [
    { place: '2', equipe_libelle: 'ASA  MAISONS ALFORT HB 2', equipeId: '42', point: '4', joue: '2', gagne: '1', nul: '0', perdu: '1', butPlus: '30', butMoins: '28', diff: '2' },
    { place: '1', equipe_libelle: 'L&#039;HAY', equipeId: '7', point: '6', joue: '2', gagne: '2', nul: '0', perdu: '0', butPlus: '40', butMoins: '20', diff: '20' }] });
  const c = await ffhbClassement(async () => html, 'u');
  assert.equal(c.poule, 'POULE 2');
  assert.deepEqual(c.rows.map(r => r.p), [1, 2]);
  assert.equal(c.rows[0].e, "L'HAY");
  assert.equal(c.rows[1].e, 'ASA MAISONS ALFORT HB 2');
  assert.equal(c.rows[1].nous, true); assert.equal(c.rows[0].nous, undefined);
  assert.equal(c.rows[1].pts, 4); assert.equal(c.rows[1].diff, 2);
  await assert.rejects(ffhbClassement(async () => attr({ autre: 1 }), 'u'), /aucun classement/);
});

test('fédération : une lecture ratée garde l\'ancien classement avec son ancienne date', async () => {
  const page = `<x attributes="${JSON.stringify({ classements: [{ place: '1', equipe_libelle: 'A', equipeId: '1' }] }).replace(/"/g, '&quot;')}"></x>`;
  const lire = async u => { if (u !== 'ok') throw new Error('panne'); return page; };
  const prev = { equipes: { B: { at: '2026-12-01', url: 'ko', rows: [] }, C: { at: '2026-12-01', url: 'ancienne poule', rows: [] } } };
  const { equipes, ko } = await lireClassements(lire, { A: 'ok', B: 'ko', C: 'ko' }, prev, '2026-12-21');
  assert.equal(equipes.A.at, '2026-12-21'); assert.equal(equipes.B.at, '2026-12-01');
  assert.equal(equipes.C, undefined, 'poule changée : pas le classement d\'une autre poule');
  assert.deepEqual(ko, ['B', 'C']);
  assert.equal(equipes.B.panne, true); assert.equal(equipes.A.panne, undefined);
  const apres = await lireClassements(lire, { B: 'ok' }, { equipes }, '2026-12-22');
  assert.equal(apres.equipes.B.panne, undefined, 'fédération revenue : plus de bandeau');
});

test('panne de la fédération : on repart du dernier classement et des derniers matchs publiés, pas de ceux du dépôt', () => {
  const c = (at, n = 1) => ({ at, rows: Array(n).fill({}) }), d = { equipes: { A: c('2026-12-20'), B: c('2026-12-20') } };
  const r = fusionClassements(d, { equipes: { A: c('2026-12-25'), B: c('2026-12-10') } }).equipes;
  assert.equal(r.A.at, '2026-12-25'); assert.equal(r.B.at, '2026-12-20', 'dépôt plus récent : gardé');
  assert.deepEqual(fusionClassements(d, null).equipes, d.equipes, 'site en ligne injoignable');
  assert.equal(fusionClassements(d, { equipes: { A: c('2026-12-25', 0) } }).equipes.A.at, '2026-12-20', 'classement vide ignoré');
  const m = (at, s = 'R1') => ({ at, sources: [s], up: [], past: [] });
  assert.equal(fusionMatchs(m('2026-12-09'), m('2026-12-25')).at, '2026-12-25');
  assert.equal(fusionMatchs(m('2026-12-09'), m('2026-12-25', 'D1')).at, '2026-12-09', 'équipes suivies changées');
  assert.equal(fusionMatchs(m('2026-12-09'), null).at, '2026-12-09');
});

test('panne de la fédération : bandeau d\'explication au-dessus du classement figé, seulement dans ce cas', () => {
  const C = { at: '2026-12-20T18:00:00Z', url: 'u', rows: [{ p: 1, e: 'A', pts: 1, j: 1, g: 0, n: 0, d: 1, diff: 0 }] };
  assert.doesNotMatch(classementHtml('U13A', 'U13', C), /figé/);
  assert.match(classementHtml('U13A', 'U13', { ...C, panne: true }), /class="info">[^<]*figé au 20 décembre et se mettra à jour/);
});

test('site public : vouvoiement partout', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(html, /(?<![\p{L}-])(tu|ton|ta|tes|toi|touche|clique|colle|active|confirme)(?![\p{L}])|Ouvre cette|: ouvre cette/u);
  for (const f of ['public.js', 'ui.js', 'entrainements-vues.js']) assert.doesNotMatch(readFileSync(new URL('../assets/' + f, import.meta.url), 'utf8'), /Réessaie |Recharge |(?<![\p{L}-])(tu peux|ton équipe|ton téléphone)/u, f);
});

test('fédération : adresses des équipes et classements publiés cohérents', () => {
  for (const [t, u] of Object.entries(FFHB_EQUIPES)) assert.match(u, /^https:\/\/www\.ffhandball\.fr\/competitions\/saison-[\w-]+\/(national|regional|departemental)\/[\w-]+\/equipe-\d+\/$/, t);
  const C = json('data/classements.json');
  for (const [t, c] of Object.entries(C.equipes)) {
    assert.ok(FFHB_EQUIPES[t], t + ' : équipe absente de FFHB_EQUIPES');
    // relu chaque nuit sur la fédération avant les tests : on ne vérifie que la forme (pénalités et forfaits changent les points)
    assert.ok(c.rows.filter(r => r.nous).length <= 1, t + ' : une seule ligne « nous » au plus');
    for (const r of c.rows) for (const k of ['p', 'pts', 'j', 'g', 'n', 'd', 'diff']) assert.equal(typeof r[k], 'number', t + ' : ' + k);
  }
});

test('entraînements publics : noms des entraîneurs dans la seule vue Par entraîneur, équipes non suivies en gris', () => {
  const E = json('data/entrainements.json'), noms = E.equipes.flatMap(e => e.coachs);
  for (const vue of ['equipe', 'jour', 'salle', 'globale']) for (const jour of [1, 2, 3, 4, 5, 6]) {
    const h = vuesEntr(E, { vue, jour, salle: '' }, { coachs: false, mine: new Set(['U13A']) });
    for (const n of noms) assert.ok(!h.includes(n), vue + ' : ' + n);
  }
  const pub = vuesEntr(E, { vue: 'coach', jour: 1, salle: '' }, { coachs: false, mine: new Set(['U13A']) });
  for (const n of noms) assert.ok(pub.includes(n), 'coach : ' + n);
  assert.doesNotMatch(pub, /joue en|préfère|enchaîne/, 'ni contrainte ni enchaînement côté public');
  assert.match(pub, /class="ect off"/);
  const g = vuesEntr(E, { vue: 'globale', jour: 1, salle: '' }, { coachs: false, mine: new Set(['U13A']) });
  assert.match(g, /class="evt h off"/); assert.match(g, /class="evt h"/);
  const adm = vuesEntr(E, { vue: 'equipe', jour: 1, salle: '' }, { coachs: true });
  assert.match(adm, /Entraîneurs/);
});

test('site public : quatre onglets (Mon équipe en tête), plus d\'onglet Agendas, contact = boîte générique du club', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), js = readFileSync(new URL('../assets/public.js', import.meta.url), 'utf8');
  const tabs = [...html.matchAll(/class="tab" href="#([\w-]+)" data-v="\1"/g)].map(m => m[1]);
  assert.deepEqual(tabs, ['mon-equipe', 'calendrier', 'week-end', 'entrainements']);
  assert.match(js, /const VIEWS = \['mon-equipe', 'calendrier', 'week-end', 'entrainements'\]/);
  for (const v of tabs) assert.match(html, new RegExp(`<section id="v-${v}"`));
  assert.doesNotMatch(html, /id="v-agendas"/);
  assert.equal(CONTACT, 'asa.maisonsalfort.handball@gmail.com');
  assert.doesNotMatch(html, /mailto:/, 'adresse mise par le script depuis CONTACT (reglages.js)');
});

test('sous-onglets : un panneau masqué par hidden ne garde pas un display fixe', () => {
  const css = readFileSync(new URL('../assets/style.css', import.meta.url), 'utf8');
  for (const id of ['eqm', 'eqc', 'eqi']) assert.ok(!new RegExp('(^|\\n)#' + id + '\\{[^}]*display:').test(css), '#' + id + ' : display écrase hidden');
});

test('entraînements : vue Par entraîneur entre Par salle et Vue globale, créneau partagé en une tuile, enchaînement signalé', () => {
  assert.deepEqual(VUES_ENTR, ['equipe', 'jour', 'salle', 'coach', 'globale']);
  for (const [f, a] of [['index.html', 'data-pvue'], ['admin.html', 'data-vue']]) {
    const html = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.deepEqual([...html.matchAll(new RegExp(`<button type="button" ${a}="(\\w+)"`, 'g'))].map(m => m[1]), VUES_ENTR, f);
  }
  const c = (team, j, t0, t1, coachs = ['A']) => ({ team, label: team, coachs, j, t0, t1, s: 'PDS', n: '' });
  const [a] = parCoach([c('U11C', 1, 1080, 1155), c('Seniors D3', 1, 1200, 1320), c('X', 6, 540, 660), c('Y', 6, 540, 660)]);
  assert.equal(a.cr.length, 3); assert.equal(a.cr[2].groupes.length, 2); assert.equal(a.enchaine.length, 1);
  assert.equal(parCoach([c('U11C', 1, 600, 660), c('U13A', 1, 900, 960)])[0].enchaine.length, 0, 'plus d\'une heure d\'écart');
  const sem = vuesEntr(json('data/entrainements.json'), { vue: 'equipe', jour: 1, salle: '' }, { mine: new Set(['U11B']) });
  assert.doesNotMatch(sem, /NaN|>0\dh/); assert.match(sem, /<b>9h-11h<\/b>/); assert.match(sem, /Votre équipe/); assert.match(sem, /class="semc s-PEG suivi"/);
  const adm = vuesEntr(json('data/entrainements.json'), { vue: 'coach', jour: 1, salle: '' }, { coachs: true });
  assert.match(adm, /Vincent R\. enchaîne deux groupes le lundi/); assert.match(adm, /joue en R1/);
});
