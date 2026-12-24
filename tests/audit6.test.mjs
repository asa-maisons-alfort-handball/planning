// Défauts corrigés au sixième audit (24/12/2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nomLong, ics, evTitle } from '../assets/model.js';
import { etatMairie, erreurDate, mailJuilliottes } from '../assets/admin/lundi.js';
import { duo } from '../assets/admin/duo.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('sous-onglet Mairie : « à envoyer » toute la semaine tant que rien n\'est parti depuis lundi, comme l\'Accueil', () => {
  const v = { le: '2026-12-15' }; // envoi de la semaine précédente
  assert.equal(etatMairie(v, '2026-12-21', 0, 5), 'à envoyer');              // lundi
  assert.equal(etatMairie(v, '2026-12-24', 0, 5), 'à envoyer');              // jeudi : disait « à jour »
  assert.equal(etatMairie({ le: '2026-12-21' }, '2026-12-24', 0, 5), 'à jour');
  assert.equal(etatMairie({ le: '2026-12-21' }, '2026-12-24', 2, 5), '2 changements');
  assert.equal(etatMairie(null, '2026-12-24', 0, 5), 'jamais envoyé');
  assert.equal(etatMairie(v, '2027-07-15', 0, 0), 'à jour');                 // plus aucun match à domicile
});

test('disponibilités : date ou heures incohérentes refusées, rien n\'est perdu sans le dire', () => {
  const D = '2026-08-01', e = o => erreurDate({ de: '', a: '', ...o }, D);
  assert.equal(e({ d: '2027-02-06' }), null);
  assert.equal(e({ d: '2027-02-06', de: '13:00' }), null);
  assert.equal(e({ d: '2027-02-06', de: '13:00', a: '18:00' }), null);
  assert.match(e({ d: '2027-02-06', a: '13:00' })[0], /heure de début/);     // enregistrait la journée entière
  assert.match(e({ d: '2027-02-06', de: '18:00', a: '13:00' })[0], /heure de fin/);
  assert.match(e({ d: '2026-02-06' })[0], /saison passée/);                  // disait « Enregistré » sans rien garder
});

test('équipe seule de sa catégorie : « U18 » aussi dans les mails, documents et agendas', () => {
  assert.equal(nomLong('U18A'), 'U18'); assert.equal(nomLong('U13A'), 'U13A'); assert.equal(nomLong('N2 (Entente)'), 'N2 (Entente)');
  assert.match(ics([], 'U18A', 'x'), /X-WR-CALNAME:ASA Handball – U18\r/);
  assert.match(evTitle({ team: 'U18A', home: true, opp: 'Ivry' }), / U18 contre Ivry/);
  const w = { jours: [{ d: '2027-01-16', creneau: { de: 840, a: 1080 }, matchs: [{ t: 900, team: 'U18A', opp: 'Ivry' }], entr: [] }], motifs: [] };
  assert.match(mailJuilliottes(w), /15:00 U18 contre Ivry/);
  // la clé ne doit pas être écrite telle quelle dans un texte
  for (const f of readdirSync(new URL('../assets/admin', import.meta.url))) assert.doesNotMatch(read('assets/admin/' + f), /esc\((m|o|e|x)\.team\)|\$\{(m|x|b)\.team\} (contre|\$\{)/, f);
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

test('dépôt public : la source du planning des entraînements ne nomme personne', () => {
  assert.doesNotMatch(JSON.parse(read('data/entrainements.json')).source, /[A-ZÉ][a-zé]+ [A-ZÉ][a-zé]+,/);
});
