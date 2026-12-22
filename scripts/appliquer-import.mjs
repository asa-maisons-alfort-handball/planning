// Applique les différences renvoyées par scripts/gesthand-extraction.js aux données du site.
// Usage : node scripts/appliquer-import.mjs differences.json [--confirmer]
// Garde-fou : si plus de DISPARUS_MAX matchs disparaissent, rien n'est écrit (code 4) sauf avec --confirmer.
// Met à jour data/planning.json, data/changes.json et data/journal.json, puis affiche le message WhatsApp.
// Sort avec le code 3 s'il n'y a aucune différence (rien à publier).
import { readFileSync, writeFileSync } from 'node:fs';
import { diff, waText, keepPlaces, majArchive, today, SITE, cumulerChangements, disparus, resumeImport, fds, evenements, ajouterJournal } from '../assets/model.js';
import { JOURS_CHANGEMENTS, DISPARUS_MAX } from '../assets/reglages.js';

const patch = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const cur = JSON.parse(readFileSync('data/planning.json', 'utf8'));
const apply = (list, p) => {
  const out = list.filter(m => !p.retrait.includes(m.code)).map(m => p.modif.find(x => x.code === m.code) || m);
  return out.concat(p.ajout.filter(m => !out.some(x => x.code === m.code)));
};
const n = (p) => p.ajout.length + p.retrait.length + p.modif.length;
if (!n(patch.up) && !n(patch.past)) { console.log('Aucun changement dans Gesthand depuis le dernier import.'); process.exit(3); }
const up = apply(cur.up, patch.up), past = keepPlaces(cur.up, cur.past, apply(cur.past, patch.past));
if (patch.total && (up.length !== patch.total.up || past.length !== patch.total.past)) { console.error('Nombre de rencontres incohérent, import annulé.'); process.exit(1); }
const { perdus } = disparus(cur, { up, past }, today());
if (perdus.length > DISPARUS_MAX && !process.argv.includes('--confirmer')) {
  console.error(`Import arrêté : ${perdus.length} matchs disparaîtraient du site (export incomplet ou filtré ?).\n` + perdus.map(m => `- ${m.team} ${m.home ? 'contre' : 'à'} ${m.opp}, ${m.le ? fds(m.le) : 'semaine ' + m.wk.slice(5)} (${m.code})`).join('\n') + '\nPour publier quand même : --confirmer');
  process.exit(4);
}
const at = new Date().toISOString(), d = diff(cur.up, up, cur.past, past);
let avant = {}; try { avant = JSON.parse(readFileSync('data/changes.json', 'utf8')); } catch { }
const changes = { at, items: d.items, results: d.results, cumul: cumulerChangements(avant, d.items, at, JOURS_CHANGEMENTS) };
writeFileSync('data/planning.json', JSON.stringify({ up, past, importedAt: at }, null, 1) + '\n');
writeFileSync('data/changes.json', JSON.stringify(changes, null, 1) + '\n');
let J = { evts: [] }; try { J = JSON.parse(readFileSync('data/journal.json', 'utf8')); } catch { }
writeFileSync('data/journal.json', JSON.stringify(ajouterJournal(J, evenements(cur, { up, past }, at), cur.importedAt), null, 1) + '\n');
let H = { imports: [] }; try { H = JSON.parse(readFileSync('data/imports.json', 'utf8')); } catch { }
H.imports = [{ at, source: 'automatique', up: up.length, past: past.length, changes: d.items.length, results: d.results.length, resume: resumeImport(d.items, d.results), ...(perdus.length ? { disparus: perdus.length } : {}) }, ...H.imports].slice(0, 100);
writeFileSync('data/imports.json', JSON.stringify(H, null, 1) + '\n');
let A = { saisons: {} }, R = {}; try { A = JSON.parse(readFileSync('data/bilans.json', 'utf8')); } catch { } try { R = JSON.parse(readFileSync('data/settings.json', 'utf8')); } catch { }
writeFileSync('data/bilans.json', JSON.stringify(majArchive(A, { past, indispos: R.indispos, prets: R.prets, demandes: R.demandes }, today()), null, 1) + '\n');
console.log(`${up.length} rencontres à venir, ${past.length} passées. ${d.items.length} changement(s), ${d.results.length} résultat(s).\n`);
console.log(waText(changes, SITE));
