import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createQueue, ser } from '../assets/queue.js';
import { DATA } from '../assets/admin/core.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const store = () => { const m = {}; return { m, getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const P = 'data/planning.json', S = 'data/settings.json';

test('hors ligne : lecture = version en attente, sinon dernière copie, sinon rien', () => {
  const q = createQueue(store());
  assert.equal(q.read(P), undefined);
  q.remember(P, ser({ up: [1] })); q.remember('data/imports.json', null);
  assert.deepEqual(q.read(P), { up: [1] });
  assert.equal(q.read('data/imports.json'), undefined, 'fichier absent en ligne : valeur par défaut de l\'appelant');
  q.queue({ [P]: { up: [1, 2] } }, 'Import');
  assert.deepEqual(q.read(P), { up: [1, 2] });
});
test('hors ligne : les enregistrements successifs du même fichier se remplacent, les messages s\'accumulent', () => {
  const q = createQueue(store()); q.remember(S, ser({ indispos: [] }));
  q.queue({ [S]: { indispos: [1] } }, 'Disponibilités : ajout\n\ndétail'); q.queue({ [S]: { indispos: [1, 2] }, [P]: { up: [] } }, 'Conflit résolu');
  assert.equal(q.count(), 2); assert.deepEqual(q.attente().msgs, ['Disponibilités : ajout', 'Conflit résolu']);
  assert.deepEqual(q.read(S), { indispos: [1, 2] }); assert.deepEqual(Object.keys(q.attente().files).sort(), [P, S]);
});
test('hors ligne : la file survit à un rechargement de la page', () => {
  const st = store(); const a = createQueue(st); a.remember(S, ser({ indispos: [] })); a.queue({ [S]: { indispos: [9] } }, 'x');
  const b = createQueue(st); assert.equal(b.count(), 1); assert.deepEqual(b.read(S), { indispos: [9] }); assert.ok(b.has(S));
});
test('hors ligne : conflit si la version en ligne n\'est plus celle sur laquelle on a travaillé', () => {
  const q = createQueue(store()); q.remember(S, ser({ a: 1 })); q.remember(P, ser({ b: 1 }));
  q.queue({ [S]: { a: 2 }, [P]: { b: 2 } }, 'x');
  assert.deepEqual(q.conflicts({ [S]: ser({ a: 1 }), [P]: ser({ b: 1 }) }), [], 'rien n\'a bougé en ligne');
  assert.deepEqual(q.conflicts({ [S]: ser({ a: 1 }), [P]: ser({ b: 99 }) }), [P], 'planning modifié en ligne');
  const r = createQueue(store()); r.queue({ [S]: { a: 1 } }, 'x');
  assert.deepEqual(r.conflicts({ [S]: null }), [], 'fichier absent des deux côtés');
  assert.deepEqual(r.conflicts({ [S]: ser({ z: 1 }) }), [S], 'fichier apparu en ligne entre-temps');
});
test('hors ligne : après l\'envoi, la copie de référence devient ce qui vient d\'être envoyé', () => {
  const q = createQueue(store()); q.remember(S, ser({ a: 1 })); q.queue({ [S]: { a: 2 } }, 'x'); q.sent();
  assert.equal(q.count(), 0); assert.deepEqual(q.read(S), { a: 2 });
  q.queue({ [S]: { a: 3 } }, 'y'); assert.deepEqual(q.conflicts({ [S]: ser({ a: 2 }) }), [], 'référence = version envoyée');
});
test('hors ligne : abandonner les modifications revient à la dernière copie', () => {
  const q = createQueue(store()); q.remember(S, ser({ a: 1 })); q.queue({ [S]: { a: 2 } }, 'x'); q.discard();
  assert.equal(q.count(), 0); assert.deepEqual(q.read(S), { a: 1 });
});
test('hors ligne : stockage plein = erreur claire, rien n\'est perdu de ce qui était déjà en attente', () => {
  const st = store(); const q = createQueue(st); q.remember(S, ser({ a: 1 })); q.queue({ [S]: { a: 2 } }, 'x');
  st.setItem = () => { throw new Error('quota'); };
  assert.throws(() => q.queue({ [S]: { a: 3 } }, 'y'), /stockage/);
  assert.equal(q.count(), 1);
});
test('hors ligne : copie complète = tous les fichiers demandés ont été lus', () => {
  const q = createQueue(store()); const D = ['a', 'b'];
  q.remember('a', '{}'); assert.equal(q.complete(D), false); q.remember('b', null); assert.equal(q.complete(D), true);
});

/* ---------- service worker et pages ---------- */
test('service worker : ignore les autres domaines et les requêtes non GET, garde l\'adresse sans « ?v= »', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /r\.method !== 'GET'/); assert.match(sw, /startsWith\(self\.registration\.scope\)/); assert.match(sw, /u\.origin \+ u\.pathname/);
  assert.match(sw, /\/\*FILES\*\/\[\]\/\*FILES\*\//, 'emplacement de la liste de fichiers remplacé par la construction');
});
test('admin : manifeste, icônes, service worker et bandeau présents', () => {
  const h = readFileSync(new URL('../admin.html', import.meta.url), 'utf8');
  assert.match(h, /rel="manifest" href="manifest-admin\.webmanifest"/); assert.match(h, /src="assets\/pwa\.js"/); assert.match(h, /id="hl"/);
  const m = JSON.parse(readFileSync(new URL('../manifest-admin.webmanifest', import.meta.url), 'utf8'));
  assert.equal(m.start_url, 'admin.html');
  for (const i of m.icons) assert.ok(existsSync(new URL('../' + i.src, import.meta.url)), i.src);
});

test('hors ligne : chaque fichier de données a un nom lisible dans le message de conflit', () => {
  const src = read('assets/admin/hors-ligne.js'); for (const f of DATA) assert.ok(src.includes(`'${f}': `), f);
});
