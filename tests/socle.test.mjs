// Admin : socle du nouveau design (ligne, signal, fiche, cadre) et phrases d'état
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ligneMatch, ligne, signal, ficheHtml, vide } from '../assets/admin/socle.js';
import { prochaineLimite, quandImport } from '../assets/admin/lundi.js';
import { undated, mk } from './helpers.mjs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ordre = (h, ...l) => l.reduce((i, x) => { const j = h.indexOf(x, i + 1); assert.ok(j > i, x + ' : absent ou pas à sa place dans ' + h); return j; }, -1);

test('ligne de match : équipe, date · heure, maison ou bus, adversaire, signal, toujours dans cet ordre', () => {
  const m = { ...mk({ le: '2027-01-30', h: '14:00' }), opp: 'Club <b>' };
  const h = ligneMatch(m, { sig: signal('verif', 'Coach à consulter'), choisi: true, attr: 'data-sel="X"' });
  ordre(h, 'class="tm"', 'sam. 30 janv.', '14:00', 'à domicile', 'Club &lt;b&gt;', 'Coach à consulter');
  assert.match(h, /^<button type="button" [^>]*aria-current="true" data-sel="X"/);
  assert.match(ligneMatch(undated(), { creneau: { le: '2027-01-31', h: '10:00' } }), /dim\. 31 janv\.<\/b> · 10:00/);
  assert.doesNotMatch(ligneMatch(undated()), /undefined|null|NaN/);
});
test('signal : rien quand tout va bien', () => { assert.equal(signal('', 'x'), ''); assert.equal(signal('verif', ''), ''); assert.match(signal('fait', 'Décidé'), /a-fait/); });
test('fiche : ordre fixe, un seul bouton noir (le premier)', () => {
  const h = ficheHtml({ m: undated(), creneau: { le: '2027-01-31', h: '10:00' }, points: ['match R1 pas fixé'], boutons: [{ t: 'Demander au coach', href: 'https://wa.me/' }, { t: 'Copier' }, { t: 'Décidé' }], autres: [{ t: 'Dim. 11:15' }], limite: 'À conclure avant le 9 janvier', pied: 'Championnat · CODE' });
  ordre(h, 'class="tm"', 'dim. 31 janv. à 10:00', 'contre', 'Match R1 pas fixé', 'Demander au coach', 'Copier', 'Autres créneaux', 'Dim. 11:15', 'À conclure avant', 'CODE');
  assert.equal(h.split('btn pri').length, 2);
});
test('bloc vide : vert si bonne nouvelle, gris sinon', () => { assert.match(vide('Rien à faire.', true), /a-ok/); assert.doesNotMatch(vide('Aucune.'), /a-ok/); });
test('ligne simple : texte échappé, lien ou bouton', () => { assert.match(ligne({ texte: '<i>', href: '#bilan' }), /^<a [^>]*href="#bilan"[^>]*>.*&lt;i&gt;/); });

test('pastille « À conclure » : seulement les matchs de la prochaine date limite', () => {
  const m = (code, wk) => ({ ...undated(), code, wk }), T = [m('A', '2027-04'), m('B', '2027-04'), m('C', '2027-09')], lim = { A: '2027-01-09', B: '2027-01-09', C: '2027-02-13' };
  assert.deepEqual(prochaineLimite(T, lim, [{ code: 'B' }, { code: 'C' }]), { d: '2027-01-09', n: 2, dec: 1 });
  assert.equal(prochaineLimite([], lim, []), null);
});
test('dernier import : aujourd\'hui, hier, puis la date', () => {
  const at = new Date(2026, 11, 23, 15, 48).toISOString();
  assert.equal(quandImport(at, '2026-12-23'), 'aujourd\'hui à 15:48'); assert.equal(quandImport(at, '2026-12-24'), 'hier à 15:48'); assert.equal(quandImport(at, '2026-12-26'), 'le 23 déc. à 15:48');
});

test('navigation : les onze onglets dans le menu, et tous accessibles par la barre du bas ou « Plus »', () => {
  const html = read('admin.html'), vues = [...html.matchAll(/<section id="v-([\w-]+)"/g)].map(m => m[1]).filter(v => v !== 'plus').sort();
  const de = (a, b) => [...html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a))).matchAll(/href="#([\w-]+)"/g)].map(m => m[1]);
  assert.equal(vues.length, 11);
  assert.deepEqual(de('class="a-menu"', '</nav>').sort(), vues);
  const barre = de('class="a-barre"', '</nav>'); assert.equal(barre.length, 5); assert.equal(barre.pop(), 'plus');
  assert.deepEqual([...barre, ...de('id="v-plus"', '</section>')].sort(), vues);
});
test('conflits ouverts : comptés dans le menu, dans la page « Plus » et sur le bouton « Plus » de la barre du bas', () => {
  const html = read('admin.html'); assert.equal(html.split('data-n="conflits"').length - 1, 3);
  assert.match(html, /<a class="a-ong" href="#plus"[^\n]*data-n="conflits"/);
});
test('admin : Roboto seulement, ni Oswald ni majuscules dans admin.css', () => { const css = read('assets/admin.css').replace(/\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(css, /Oswald|text-transform:uppercase/); });

test('fiche : sans action conseillée, aucun bouton noir ; le complément vient sous les boutons', async () => {
  const { ficheHtml } = await import('../assets/admin/socle.js');
  const h = ficheHtml({ titre: 'T', boutons: [{ t: 'Modifier' }, { t: 'Retirer' }], principal: false, apres: '<label>Statut</label>' });
  assert.doesNotMatch(h, /pri/);
  assert.ok(h.indexOf('<label>Statut') > h.indexOf('Retirer'));
});
test('Accueil, À conclure, Démarches : une liste et une fiche créée une seule fois', () => {
  const html = readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
  for (const n of ['acc', 'cc', 'dem']) assert.match(html, new RegExp('<div class="a-duo"><div id="' + n + 'L"></div><aside class="a-fiche" id="' + n + 'F"'));
  assert.doesNotMatch(html.slice(html.indexOf('id="v-demarches"'), html.indexOf('id="v-conflits"')), /class="how"/);
});
test('Planification et Date de report : une liste et une fiche créée une seule fois, plus de texte d\'explication', () => {
  const html = read('admin.html'), z = html.slice(html.indexOf('id="v-planification"'), html.indexOf('id="v-entrainements"'));
  for (const n of ['pl', 'rp']) assert.match(z, new RegExp('<div id="' + n + 'L"></div><aside class="a-fiche" id="' + n + 'F"'));
  assert.doesNotMatch(z, /class="how"|class="note"/);
});
test('« Décidé », « Copier » et la ligne Gesthand : un seul modèle pour À conclure et Planification', () => {
  for (const f of ['alertes', 'palais']) { const js = read('assets/admin/' + f + '.js'); assert.match(js, /= conclure\(ecran, '(cc|pl)'/); assert.doesNotMatch(js, /data-decconf|Palais des Sports`/); }
});
test('Planification : glisser-déposer à la souris et sur ordinateur seulement', () => {
  const js = read('assets/admin/palais.js');
  assert.match(js, /const grand = matchMedia\('\(min-width:1280px\)'\)/); assert.match(js, /pointerType !== 'mouse' \|\| e\.button \|\| !grand\.matches/);
});
