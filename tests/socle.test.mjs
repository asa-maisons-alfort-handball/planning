// Admin : socle du nouveau design (ligne, signal, fiche, cadre) et phrases d'état
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ligneMatch, ligne, signal, ficheHtml, vide } from '../assets/admin/socle.js';
import { prochaineLimite, quandImport } from '../assets/admin/lundi.js';
import { duo } from '../assets/admin/duo.js';
import { undated, mk } from './helpers.mjs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ordre = (h, ...l) => l.reduce((i, x) => { const j = h.indexOf(x, i + 1); assert.ok(j > i, x + ' : absent ou pas à sa place dans ' + h); return j; }, -1);

test('ligne de match : équipe, date · heure, maison ou van, adversaire, signal, toujours dans cet ordre', () => {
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
test('Accueil, À conclure, Démarches, Planification, Date de report : une liste et une fiche créée une seule fois', () => {
  const html = read('admin.html');
  for (const n of ['acc', 'cc', 'dem', 'pl', 'rp']) assert.equal(html.split(new RegExp('<div id="' + n + 'L"></div><aside class="a-fiche" id="' + n + 'F"')).length, 2, n);
});
test('« Décidé », « Copier » et la ligne Gesthand : un seul modèle pour À conclure et Planification', () => {
  for (const f of ['alertes', 'palais']) { const js = read('assets/admin/' + f + '.js'); assert.match(js, /= conclure\(ecran, '(cc|pl)'/); assert.doesNotMatch(js, /data-decconf|Palais des Sports`/); }
});
test('Planification : glisser-déposer à la souris et sur ordinateur seulement', () => {
  const js = read('assets/admin/palais.js');
  assert.match(js, /const grand = matchMedia\('\(min-width:1280px\)'\)/); assert.match(js, /pointerType !== 'mouse' \|\| e\.button \|\| !grand\.matches/);
});

test('liste et fiche : une clé sans fiche garde la sélection en place', () => {
  const el = () => ({ innerHTML: '', classList: { toggle() { } }, addEventListener() { }, querySelectorAll: () => [], querySelector: () => null, contains: () => false, closest: () => null });
  const Z = { '#xL': el(), '#xF': el() }, avant = globalThis.document;
  globalThis.document = { querySelector: s => Z[s], activeElement: null };
  try {
    const d = duo('x', 'Essai'); d.montrer('', new Map([['a', () => 'fiche a'], ['b', () => 'fiche b']]), 'a');
    d.choisir('b'); assert.equal(Z['#xF'].innerHTML, 'fiche b');
    d.choisir('absente'); assert.equal(d.sel, 'b'); assert.equal(Z['#xF'].innerHTML, 'fiche b');
  } finally { globalThis.document = avant; }
});

test('rond : le texte reste dans la page, rien quand tout va bien', async () => {
  const { rond } = await import('../assets/admin/socle.js');
  assert.match(rond('verif', 'Coach à consulter'), /a-pt a-verif" title="Coach à consulter".*<span>Coach à consulter<\/span>/);
  assert.equal(rond('', 'x'), '');
});

test('rond d\'un créneau proposé : le même dans À conclure et Planification, avec l\'équipe attendue', async () => {
  const src = await read('assets/admin/conclure.js');
  assert.match(src, /export const rondCreneau/);
  for (const f of ['alertes', 'palais']) { const t = await read(`assets/admin/${f}.js`); assert.match(t, /rondCreneau\(m, s\)/, f); assert.doesNotMatch(t, /'Coach à consulter'/, f); }
});
test('sections repliées : deux « Afficher » de la même page s\'ouvrent séparément', async () => {
  const { cleRepli } = await import('../assets/admin/duo.js');
  const d = section => ({ closest: () => ({ querySelector: () => ({ textContent: section }) }), querySelector: () => ({ textContent: 'Afficher' }) });
  assert.notEqual(cleRepli(d('Terminées')), cleRepli(d('Annulées')));
  assert.equal(cleRepli({ closest: () => null, querySelector: () => ({ textContent: 'Faites' }) }), '|Faites');
});
