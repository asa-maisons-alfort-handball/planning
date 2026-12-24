import { esc, diff, disparus, commitsDeImport, nomActuel } from '../model.js';
import { changements, perdusEn, phrases, nb } from './changements.js';
import { sauvegardes } from './rappels.js';
import { ligneImport, section, bloc, vide, signal, ficheHtml } from './socle.js';
import { duo } from './duo.js';
import { $, S, TODAY, BRANCH, app, gh, say, bloque, echec, commit, local, avecBilan } from './core.js';

const jour = iso => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const heure = iso => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const LONG = 10; // imports affichés avant « Voir les imports plus anciens »
const ecran = duo('hi', 'Import');
const DET = new Map(); // import → détail lu dans GitHub : { c } ou { msg }
let tout = false, ret = null; // ret : retour en arrière en cours de vérification
export const retourEnCours = () => ret && ret.planning ? jour(ret.at) : '';

/* ---------- liste des imports, et la fiche de l'import choisi ---------- */
const enLigne = i => !i.vers && i.at === S.ST.importedAt;
const resume = i => i.vers ? 'Retour au ' + jour(i.vers) : [i.changes ? nb(i.changes, 'changement') : '', i.results ? nb(i.results, 'résultat') : ''].filter(Boolean).join(' · ') || 'Aucun changement';
export function historique() {
  ret = null;
  const L = S.HIST.slice(0, tout ? 100 : LONG), F = new Map();
  const rangees = L.map(i => { F.set(i.at, () => fiche(i)); return ligneImport({ date: jour(i.at), heure: heure(i.at), texte: resume(i), enLigne: enLigne(i), attr: `data-k="${esc(i.at)}"` }); }).join('');
  const plus = !tout && S.HIST.length > LONG ? '<div class="a-encore"><button class="btn" id="histPlus" type="button">Voir les imports plus anciens</button></div>' : '';
  ecran.montrer(section('Imports', L.length ? bloc(rangees + plus) : vide('Aucun import enregistré.')), F, L[0] && L[0].at);
  sauvegardes();
}
// Ce qu'un import a changé : lu dans GitHub quand sa fiche est affichée
function detail(i) {
  const garde = i.resume ? `<p class="a-gris">${esc(i.resume)}</p>` : '';
  if (i.vers || !(i.changes || i.results)) return garde;
  const d = i.at === S.CH.at ? { c: S.CH } : DET.get(i.at);
  if (!d) { DET.set(i.at, {}); lireDetail(i.at); }
  if (d && d.c) { const c = actuels(d.c); return phrases(changements(c.items, c.results)); }
  return garde + `<p class="a-gris">${d && d.msg ? esc(d.msg) : 'Lecture…'}</p>`;
}
async function lireDetail(at) {
  try { const c = await versionDe('data/changes.json', at, 'at'); DET.set(at, c ? { c } : { msg: 'Le détail de cet import n\'a pas été conservé.' }); }
  catch (err) { DET.set(at, { msg: RATE(err) }); }
  if (ecran.sel === at && !ret) ecran.rafraichir();
}
function fiche(i) {
  if (ret && ret.at === i.at) return ficheRetour();
  if (i.vers) return ficheHtml({ titre: 'Retour en arrière du ' + jour(i.at), texte: `${heure(i.at)} · site remis dans l'état de l'import du ${jour(i.vers)} à ${heure(i.vers)}.`, pied: `${i.up} à venir, ${i.past} passés` });
  const source = i.source && i.source !== 'fichiers' ? ' · ' + i.source : '';
  return ficheHtml({ titre: 'Import du ' + jour(i.at), texte: `${heure(i.at)} · ${i.up} à venir, ${i.past} passés${source}`,
    corps: `<p><b>${esc([resume(i), i.disparus ? nb(i.disparus, 'match disparu', 'matchs disparus') : ''].filter(Boolean).join(', '))}</b></p>${detail(i)}`,
    boutons: enLigne(i) ? [] : [{ t: 'Revenir à cet import', attr: `data-ret="${esc(i.at)}"` }], principal: false,
    apres: enLigne(i) ? '<p class="a-gris">C\'est la version en ligne.</p>' : '<p class="a-gris">Tu verras d\'abord ce qui changerait.</p>' });
}

/* ---------- anciennes versions, lues dans l'historique de GitHub ----------
   Chaque import est un commit : le retrouver par son heure, puis vérifier que le fichier lu est bien celui de cet import. */
const lus = new Map(); // fichier → liste des commits, relue après chaque enregistrement
async function commitsDe(fichier) {
  const cle = fichier + '|' + (S.HIST[0] || {}).at;
  if (!lus.has(cle)) lus.set(cle, (await gh('/commits?sha=' + BRANCH + '&path=' + fichier + '&per_page=100')).map(c => ({ sha: c.sha, date: c.commit.committer.date })));
  return lus.get(cle);
}
async function versionDe(fichier, at, champ) {
  for (const c of commitsDeImport(await commitsDe(fichier), at)) {
    const o = JSON.parse(await gh('/contents/' + fichier + '?ref=' + c.sha, { raw: true }));
    if (o[champ] === at) return o;
  }
  return null;
}
// imports d'avant le 16/12/2026 : anciens noms d'équipe (« U13 · équipe 1 »)
const actuels = c => { const r = l => (l || []).map(x => ({ ...x, team: nomActuel(x.team) })); return { ...c, items: r(c.items), results: r(c.results), ...(c.cumul ? { cumul: r(c.cumul) } : {}) }; };
const RATE = err => local() || !err.status ? 'Pas de connexion avec GitHub : les anciennes versions ne sont pas sur cet appareil.' : 'Lecture refusée par GitHub (' + err.message + ').';

/* ---------- retour arrière : seuls les matchs et leurs changements reviennent ; settings.json n'est jamais touché ---------- */
function ficheRetour() {
  const titre = `Revenir au ${jour(ret.at)} ?`, non = { t: 'Annuler', attr: 'id="retNon"' };
  if (!ret.planning) return ficheHtml({ titre, texte: ret.msg || 'Lecture…', boutons: [non], principal: false });
  return ficheHtml({ titre, etat: signal(ret.n ? 'verif' : 'info', ret.titre), corps: ret.corps, paire: true,
    boutons: [{ t: 'Confirmer le retour', attr: 'id="retOk"' }, non],
    apres: '<p class="a-gris">Disponibilités, démarches et conflits résolus ne changent pas. Ce retour pourra lui-même être annulé. Le prochain import remettra les données de Gesthand.</p>' });
}
const montrerRetour = () => { ecran.rafraichir(); app.etat(); };
async function comparer(at) {
  const moi = ret = { at }; montrerRetour();
  try {
    if (local()) throw new Error('hors ligne');
    const [planning, changes] = await Promise.all([versionDe('data/planning.json', at, 'importedAt'), versionDe('data/changes.json', at, 'at')]);
    if (ret !== moi) return;
    if (!planning) { moi.msg = 'Les matchs de cet import n\'ont pas été conservés : choisis-en un autre.'; return montrerRetour(); }
    const d = diff(S.ST.up, planning.up, S.ST.past, null), { perdus } = disparus(S.ST, planning, TODAY), la = new Set([...S.ST.up, ...S.ST.past].map(m => m.code));
    const items = d.items.filter(x => x.ty !== 'nouveau' || !la.has(x.code)), joues = planning.up.filter(m => S.ST.past.some(p => p.code === m.code) && !S.ST.up.some(p => p.code === m.code)).length;
    const n = items.length + perdus.length, sansDate = items.length && items.every(x => /^date retirée/.test(x.txt)) && !perdus.length;
    Object.assign(moi, { planning, changes: actuels(changes || { at, items: [], results: [] }), n: n + joues,
      titre: [!n ? 'Aucune date ne changerait' : sansDate ? nb(n, 'match redeviendrait', 'matchs redeviendraient') + ' sans date' : nb(n, 'match changerait', 'matchs changeraient'),
        joues ? nb(joues, 'match joué redeviendrait', 'matchs joués redeviendraient') + ' « à venir »' : ''].filter(Boolean).join(', '),
      corps: phrases(changements(items, [], S.ST.up).concat(perdusEn(perdus, 'pas encore là'))) });
  } catch (err) { if (ret !== moi) return; moi.msg = RATE(err); }
  montrerRetour();
}
async function revenir() {
  const b = $('#retOk'), c = ret; if (!c || !c.planning) return;
  if (local()) { bloque('Pas de connexion avec GitHub.', 'Le retour en arrière se fait en ligne.', { orange: true }); return; }
  b.disabled = true; b.textContent = 'Publication…';
  try {
    const planning = c.planning;
    const hist = [{ at: new Date().toISOString(), source: 'retour', vers: c.at, up: planning.up.length, past: planning.past.length, changes: 0, results: 0 }, ...S.HIST].slice(0, 100);
    const a = avecBilan({ ...S, ST: planning });
    await commit({ ...a.fichiers, 'data/planning.json': planning, 'data/changes.json': c.changes, 'data/imports.json': { imports: hist } }, 'Retour à l\'import du ' + new Date(c.at).toLocaleString('fr-FR'));
    S.ST = planning; S.CH = c.changes; S.HIST = hist; S.BIL = a.BIL; app.render();
    say('Le site est revenu à l\'import du ' + jour(c.at) + ' à ' + heure(c.at) + '. Il sera à jour d\'ici une à deux minutes.');
  } catch (err) { b.disabled = false; b.textContent = 'Réessayer'; echec(err, 'Retour impossible.'); }
}
// Une autre ligne touchée : la demande en cours est abandonnée, et une lecture ratée est retentée (avant que duo.js affiche la fiche)
document.addEventListener('click', e => {
  const l = e.target.closest('#hiL [data-k]'); if (!l) return;
  if (ret) { ret = null; app.etat(); }
  if (DET.get(l.dataset.k)?.msg) DET.delete(l.dataset.k);
}, true);
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'histPlus') { tout = true; historique(); }
  else if (t.dataset.ret) comparer(t.dataset.ret);
  else if (t.id === 'retOk') revenir();
  else if (t.id === 'retNon') { ret = null; montrerRetour(); }
});
