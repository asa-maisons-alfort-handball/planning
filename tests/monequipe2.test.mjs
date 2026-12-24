// Page d'équipe (20/12/2026) : bandeau, matchs joués, classement de la fédération, vues d'entraînements publiques
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { titreEquipes, resultatsEq, teamHtml, sansMatch, classementHtml, sourceClassement, tuileMatch } from '../assets/ui.js';
import { entrainementsHtml, VUES } from '../assets/entrainements-public.js';
import { VUES_ENTR, parCoach } from '../assets/entrainements-vues.js';
import { vuesEntr, phraseEntr } from '../assets/admin/entrainements-vues.js';
import { ffhbClassement, lireClassements, fusionClassements, fusionMatchs } from '../scripts/ffhb-core.js';
import { FFHB_EQUIPES, CONTACT } from '../assets/reglages.js';
import { mk, undated, TODAY } from './helpers.mjs';

globalThis.window = {};
const json = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));

test('haut de page : le nom ouvre le choix des équipes, une pastille par équipe quand il y en a deux', () => {
  assert.match(titreEquipes(['U13A'], { cats: { U13A: 'U13' } }), /data-menu.*>U13A<svg/);
  const h = titreEquipes(['Seniors R1', 'U13A'], { cats: { 'Seniors R1': 'SEN', U13A: 'U13' } });
  assert.equal(h.match(/<i style="background:/g).length, 2); assert.match(h, /R1<em>\+<\/em>.*U13A/);
});
test('Mes équipes : un titre par week-end, « même jour », week-ends sans match sur une ligne', () => {
  const m = (team, le, o = {}) => mk({ le, sem: '', comp: `championnat ${team} ans masculins`, ...o });
  const up = [m('-13', '2027-01-09', { h: '15:00' }), m('-11', '2027-01-09', { h: '20:00' }), m('-13', '2027-02-06')];
  const h = teamHtml(['U13A', 'U11A'], up, [], TODAY);
  assert.match(h, /9-10 janv\..*class="fort">2 matchs · même jour/s); assert.match(h, /Pas de match les 16-17, 23-24 et 30-31 janv\./); assert.doesNotMatch(h, /Enchaînement serré/);
  assert.match(teamHtml(['U13A', 'U11A'], [m('-13', '2027-01-09', { h: '15:00' }), m('-11', '2027-01-09', { h: '16:00' })], [], TODAY), /Enchaînement serré sam\. 9 janv\./);
  assert.equal(sansMatch(['2027-05', '2027-09']), 'Pas de match les 6-7 févr. et 6-7 mars'); assert.equal(sansMatch(['2027-05']), 'Pas de match les 6-7 févr.');
});

test('derniers résultats : cinq tuiles, les autres matchs joués repliés dessous avec le bilan', () => {
  const l = [21, 14, 7].map((d, i) => mk({ code: 'C' + i, le: `2026-11-${String(d).padStart(2, '0')}`, scr: i ? '20' : '8', scv: '12' }));
  const h = resultatsEq(l); assert.equal(h.split('class="tuile joue"').length, 4); assert.doesNotMatch(h, /<details/);
  const six = resultatsEq([...l, ...l]); assert.match(six, /6 matchs, 4 victoires, 0 nul, 2 défaites/); assert.equal(six.split('<details')[0].split('class="tuile joue"').length, 6);
  assert.equal(resultatsEq([]), '');
});

test('classement : notre ligne en évidence, lien vers la fédération, faute de données un message', () => {
  const C = { at: '2026-12-20T18:00:00Z', url: 'https://www.ffhandball.fr/x/equipe-1/', poule: 'DEPARTEMENTALE 3 POULE B', rows: [{ p: 1, e: 'AUTRE', pts: 6, j: 2, g: 2, n: 0, d: 0, diff: 10 }, { p: 2, e: 'ASA MAISONS ALFORT HB', pts: 4, j: 2, g: 1, n: 0, d: 1, diff: -2, nous: true }] };
  const h = classementHtml('U13A', 'U13', C) + sourceClassement([C]);
  assert.equal((h.match(/class="nous"/g) || []).length, 1);
  assert.match(h, /Départementale 3 poule B/); assert.match(h, /href="https:\/\/www\.ffhandball\.fr\/x\/equipe-1\/"/); assert.match(h, /\+10/);
  assert.match(h, /relevé le 20 déc\./); assert.match(classementHtml('U13A', 'U13', null), /pas encore disponible/);
  C.rows[1].e = 'ENT. MAISONS-ALFORT - ST-MAUR 1B'; assert.match(classementHtml('Seniors R1', 'SEN', C), /ENT\. MAISONS-ALFORT STELLA/);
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
  for (const f of ['public.js', 'ui.js', 'entrainements-public.js', 'pages-matchs.js']) assert.doesNotMatch(readFileSync(new URL('../assets/' + f, import.meta.url), 'utf8'), /Réessaie |Recharge |(?<![\p{L}-])(tu peux|ton équipe|ton téléphone)/u, f);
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
  const E = json('data/entrainements.json'), noms = E.equipes.flatMap(e => e.coachs), mine = new Set(['U13A']), vue = (v, o) => entrainementsHtml(E, { vue: v, jour: 1, salle: '' }, { mine, ...o });
  assert.deepEqual(VUES.map(v => v[0]), VUES_ENTR, 'mêmes vues et même ordre que dans l\'admin');
  for (const v of ['equipe', 'jour', 'salle', 'globale']) for (const n of noms) assert.ok(!vue(v).includes(n), v + ' : ' + n);
  const pub = vue('coach'); for (const n of noms) assert.ok(pub.includes(n), 'coach : ' + n);
  assert.doesNotMatch(pub, /joue en|préfère|enchaîne/, 'ni contrainte ni enchaînement côté public');
  for (const v of ['jour', 'salle', 'coach']) { assert.match(vue(v), /#e1e4e9/, v); assert.doesNotMatch(vue(v, { vif: false }), /#e1e4e9/, v + ' : interrupteur coupé'); }
  assert.match(vue('globale'), /#dde1e7/); assert.match(vue('equipe'), /Votre équipe.*Toutes les équipes/s); assert.doesNotMatch(vue('equipe'), /data-vif|NaN/);
  assert.doesNotMatch(entrainementsHtml(E, { vue: 'jour', jour: 1 }, { mine: new Set() }), /data-vif|#e1e4e9/, 'aucune équipe suivie');
  assert.match(vuesEntr(E, { vue: 'equipe', jour: 1, salle: '' }, { coachs: true }), /Entraîneurs/);
});
test('tuile de match : heure, provisoire, sans date, score', () => {
  const f = tuileMatch(mk({ code: 'A1', le: '2027-01-09', h: '15:15' })); assert.match(f, /href="#match=A1"/); assert.match(f, /sam\. 9<.*<b>15:15<\/b>/); assert.doesNotMatch(f, /prov/); assert.match(f, /tuile-b dom/);
  const p = tuileMatch({ ...undated({ sem: '2027-04' }), sug: { d: '2027-01-31', t: 600 } }); assert.match(p, /class="tuile prov"/); assert.match(p, /dim\. 31<.*<b>10:00/); assert.match(p, /date et heure provisoires/);
  const s = tuileMatch(undated({ sem: '2027-04' })); assert.match(s, /prov flou/); assert.match(s, /w\.-e\. 30-31/); assert.match(s, /<b>sans date<\/b>/);
  const r = tuileMatch(mk({ le: '2026-12-12', scr: '37', scv: '10' }), { past: true }); assert.match(r, /<b>37-10<\/b>/); assert.match(r, /r-v">victoire/);
});

test('site public : quatre onglets (Mon équipe en tête), plus d\'onglet Agendas, contact = boîte générique du club', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), js = readFileSync(new URL('../assets/public.js', import.meta.url), 'utf8');
  const tabs = [...html.matchAll(/class="rub" href="#([\w-]+)" data-v="\1"/g)].map(m => m[1]);
  assert.deepEqual(tabs, ['mon-equipe', 'calendrier', 'week-end', 'entrainements']);
  assert.match(js, /const VIEWS = \['mon-equipe', 'calendrier', 'week-end', 'entrainements'\]/);
  for (const v of tabs) assert.match(html, new RegExp(`<section id="v-${v}"`));
  assert.doesNotMatch(html, /id="v-agendas"/);
  assert.equal(CONTACT, 'asa.maisonsalfort.handball@gmail.com');
  assert.doesNotMatch(html, /mailto:/, 'adresse mise par le script depuis CONTACT (reglages.js)');
});

test('sous-onglets : un panneau masqué par hidden ne garde pas un display fixe', () => {
  const css = readFileSync(new URL('../assets/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.pub \[hidden\]\{display:none!important\}/);
});

test('entraînements : vue Par entraîneur entre Par salle et Vue globale, créneau partagé en une tuile, enchaînement signalé', () => {
  assert.deepEqual(VUES_ENTR, ['equipe', 'jour', 'salle', 'coach', 'globale']);
  assert.deepEqual([...readFileSync(new URL('../admin.html', import.meta.url), 'utf8').matchAll(/<button type="button" data-vue="(\w+)"/g)].map(m => m[1]), VUES_ENTR);
  const c = (team, j, t0, t1, coachs = ['A']) => ({ team, label: team, coachs, j, t0, t1, s: 'PDS', n: '' });
  const [a] = parCoach([c('U11C', 1, 1080, 1155), c('Seniors D3', 1, 1200, 1320), c('X', 6, 540, 660), c('Y', 6, 540, 660)]);
  assert.equal(a.cr.length, 3); assert.equal(a.cr[2].groupes.length, 2); assert.equal(a.enchaine.length, 1);
  assert.equal(parCoach([c('U11C', 1, 600, 660), c('U13A', 1, 900, 960)])[0].enchaine.length, 0, 'plus d\'une heure d\'écart');
  const E = json('data/entrainements.json');
  assert.match(phraseEntr(E, 'coach'), /Vincent R\. enchaîne deux groupes le lundi au Palais\./); assert.match(vuesEntr(E, 'coach'), /joue en R1/);
});

test('match joué : date avec le mois et carré clair ; « U18A » affiché « U18 »', () => {
  const j = tuileMatch({ ...mk({ code: 'J1', le: '2026-12-19', h: '15:15', scr: '21', scv: '50' }), team: 'U18A', k: 'U18' }, { past: true });
  assert.match(j, /class="tuile joue"/); assert.match(j, /"tuile-h">19 déc\./); assert.match(j, />U18</);
});

test('entraînements de l\'admin : « Muscu », six jours à la suite, « Libre », aucun total d\'heures ni texte d\'explication', () => {
  const E = json('data/entrainements.json');
  for (const v of VUES_ENTR) { const h = vuesEntr(E, v); assert.doesNotMatch(h, />Musculation<|\d h\b|Source :|Matchs qui tombent/, v); if (v !== 'coach') assert.match(h, /Muscu/, v); assert.match(h, /\* selon disponibilité/, v); }
  assert.equal(vuesEntr(E, 'jour').match(/class="a-sec"/g).length, 6);
  assert.match(vuesEntr(E, 'globale'), /Libre : Delacroix/);
  assert.equal(phraseEntr(E, 'salle'), '26 créneaux par semaine, dans 4 salles.');
});
