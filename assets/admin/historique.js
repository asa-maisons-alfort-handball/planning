import { esc, diff, disparus, commitsDeImport, nomActuel } from '../model.js';
import { lignes, lignesPerdus, nb } from './changements.js';
import { sauvegardes } from './rappels.js';
import { $, S, TODAY, BRANCH, app, gh, say, commit, local, avecBilan } from './core.js';

const jour = iso => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const heure = iso => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const LONG = 10; // imports affichés avant « Voir les imports plus anciens »
let tout = false;

/* ---------- fil des imports ---------- */
export function historique() {
  const ago = iso => { const h = (Date.now() - new Date(iso)) / 36e5; return h < 1 ? 'il y a moins d\'une heure' : h < 48 ? 'il y a ' + Math.round(h) + ' h' : 'il y a ' + Math.round(h / 24) + ' jours'; };
  const dernier = S.HIST.find(i => !i.vers), enLigne = i => !i.vers && i.at === S.ST.importedAt;
  $('#histNow').textContent = dernier ? 'dernier ' + ago(dernier.at) : 'aucun import enregistré';
  $('#histList').innerHTML = S.HIST.slice(0, tout ? 100 : LONG).map(i => {
    const titre = i.vers ? 'Retour en arrière' : i.changes ? nb(i.changes, 'changement') : 'Aucun changement';
    return `<li class="${enLigne(i) ? 'on' : ''}"><div class="hsd"><b>${esc(jour(i.at))}</b><small>${esc(heure(i.at))}</small></div><div class="hsm"><p><b>${titre}</b>${i.results ? ' · ' + nb(i.results, 'résultat') : ''}${enLigne(i) ? ' <span class="ixt ixf">en ligne</span>' : ''}</p>${i.changes ? `<i class="hsj" style="--w:${Math.min(i.changes, 12) / 12 * 100}%"></i>` : ''}
    <small>${i.vers ? 'Site remis dans l\'état de l\'import du ' + esc(jour(i.vers)) + ' à ' + esc(heure(i.vers)) : [esc(i.resume || ''), `${i.up} à venir, ${i.past} passés`, i.disparus ? nb(i.disparus, 'match disparu', 'matchs disparus') : '', i.source === 'fichiers' ? '' : esc(i.source)].filter(Boolean).join(' · ')}</small></div>
    ${!i.vers && (i.changes || i.results) ? `<button class="cp" type="button" data-imp="${esc(i.at)}" aria-expanded="false">Voir le détail</button>` : ''}<div class="hsx"></div></li>`; }).join('');
  $('#histPlus').style.display = !tout && S.HIST.length > LONG ? '' : 'none';
  const sel = $('#retS'), garde = sel.value, L = S.HIST.filter(i => !i.vers && !enLigne(i));
  sel.innerHTML = L.map(i => `<option value="${esc(i.at)}">${esc(jour(i.at) + ' à ' + heure(i.at) + ' · ' + (i.up + i.past) + ' matchs')}</option>`).join('');
  if (L.some(i => i.at === garde)) sel.value = garde;
  $('#retVoir').disabled = !L.length; $('#retV').innerHTML = ''; cible = null;
  sauvegardes();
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

async function detail(b) {
  const x = b.closest('li').querySelector('.hsx'), ouvert = b.getAttribute('aria-expanded') === 'true';
  b.setAttribute('aria-expanded', !ouvert); b.textContent = ouvert ? 'Voir le détail' : 'Masquer';
  if (ouvert) { x.innerHTML = ''; return; }
  x.innerHTML = '<p class="note">Lecture…</p>';
  let h;
  try { const c = b.dataset.imp === S.CH.at ? S.CH : await versionDe('data/changes.json', b.dataset.imp, 'at'); h = c ? `<ul class="ix">${lignes(actuels(c).items, actuels(c).results)}</ul>` : '<p class="note">Le détail de cet import n\'a pas été conservé.</p>'; }
  catch (err) { h = `<p class="note">${esc(RATE(err))}</p>`; }
  if (b.getAttribute('aria-expanded') === 'true') x.innerHTML = h;
}

/* ---------- retour arrière : seuls les matchs et leurs changements reviennent ; settings.json n'est jamais touché ---------- */
let cible = null;
async function comparer() {
  const at = $('#retS').value, z = $('#retV'); cible = null; z.innerHTML = '<p class="note">Lecture…</p>';
  try {
    if (local()) throw new Error('hors ligne');
    const [planning, changes] = await Promise.all([versionDe('data/planning.json', at, 'importedAt'), versionDe('data/changes.json', at, 'at')]);
    if (at !== $('#retS').value) return;
    if (!planning) { z.innerHTML = '<p class="note">Les matchs de cet import n\'ont pas été conservés : choisis-en un autre.</p>'; return; }
    cible = { at, planning, changes: actuels(changes || { at, items: [], results: [] }) };
    const d = diff(S.ST.up, planning.up, S.ST.past, null), { perdus } = disparus(S.ST, planning, TODAY), la = new Set([...S.ST.up, ...S.ST.past].map(m => m.code));
    const items = d.items.filter(x => x.ty !== 'nouveau' || !la.has(x.code)), joues = planning.up.filter(m => S.ST.past.some(p => p.code === m.code) && !S.ST.up.some(p => p.code === m.code)).length;
    const n = items.length + perdus.length;
    z.innerHTML = `<p><b>${n ? nb(n, 'match changerait', 'matchs changeraient') : 'Aucune date ne changerait'}</b> sur le site${joues ? `, et ${nb(joues, 'match joué redeviendrait', 'matchs joués redeviendraient')} « à venir »` : ''}.</p>${n ? `<ul class="ix">${lignes(items, [], S.ST.up)}${lignesPerdus(perdus).replaceAll('plus dans l\'export', 'pas encore là')}</ul>` : ''}
    <p class="note">Le prochain import remettra les données de Gesthand. Pour annuler ce retour, choisis ensuite ici l'import actuellement en ligne.</p><div class="acts"><button class="btn pri" id="retOk" type="button">Revenir au ${esc(jour(at))} à ${esc(heure(at))}</button><button class="btn" id="retNon" type="button">Annuler</button></div>`;
  } catch (err) { z.innerHTML = `<p class="note">${esc(RATE(err))}</p>`; }
}
async function revenir() {
  const b = $('#retOk'), c = cible; if (!c) return;
  if (local()) { say('Pas de connexion avec GitHub : le retour en arrière se fait en ligne.'); return; }
  b.disabled = true; b.textContent = 'Publication…';
  try {
    const planning = c.planning;
    const hist = [{ at: new Date().toISOString(), source: 'retour', vers: c.at, up: planning.up.length, past: planning.past.length, changes: 0, results: 0 }, ...S.HIST].slice(0, 100);
    const a = avecBilan({ ...S, ST: planning });
    await commit({ ...a.fichiers, 'data/planning.json': planning, 'data/changes.json': c.changes, 'data/imports.json': { imports: hist } }, 'Retour à l\'import du ' + new Date(c.at).toLocaleString('fr-FR'));
    S.ST = planning; S.CH = c.changes; S.HIST = hist; S.BIL = a.BIL; app.render();
    say('Le site est revenu à l\'import du ' + jour(c.at) + ' à ' + heure(c.at) + '. Il sera à jour d\'ici une à deux minutes.');
  } catch (err) { b.disabled = false; b.textContent = 'Réessayer'; say(err.status === 409 ? err.message : 'Retour impossible (' + err.message + ').'); }
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.imp) detail(t);
  else if (t.id === 'histPlus') { tout = true; historique(); }
  else if (t.id === 'retVoir') comparer();
  else if (t.id === 'retOk') revenir();
  else if (t.id === 'retNon') { cible = null; $('#retV').innerHTML = ''; }
});
$('#retS').addEventListener('change', () => { cible = null; $('#retV').innerHTML = ''; });
