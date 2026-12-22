import { withExt, enrich, analyse, today } from './model.js';
import { $, TODAY, S, app, say, gh, readJson, Q, net, local, unreachable, DATA, head, BRANCH } from './admin/core.js';
import { figs, alertes } from './admin/alertes.js';
import { palais } from './admin/palais.js';
import { reports } from './admin/reports.js';
import { entrainements } from './admin/entrainements.js';
import { mailN2, mairie, destinataires, message } from './admin/communication.js';
import { indispos } from './admin/indispos.js';
import { historique } from './admin/historique.js';
import { histoire } from './admin/histoire.js';
import { demandes } from './admin/demandes.js';
import { bilanAdmin } from './admin/bilan.js';
import { rappels, lireSauvegardes } from './admin/rappels.js';
import { importer } from './admin/importer.js';
import { accueil } from './admin/accueil.js';
import './admin/sauvegarde.js';
import { banner } from './admin/hors-ligne.js';

/* ---------- connexion ---------- */
const store = { get() { try { return localStorage.getItem('asa-admin-token'); } catch { return null; } }, set(v) { try { v ? localStorage.setItem('asa-admin-token', v) : localStorage.removeItem('asa-admin-token'); } catch { } } };
async function login(tok, remember) {
  S.TOKEN = tok;
  try {
    const repo = await gh('');
    if (!repo.permissions || !repo.permissions.push) { const e = new Error('droits'); e.status = 403; throw e; }
  } catch (e) {
    if (!unreachable(e)) throw e;
    // GitHub injoignable : on travaille sur la copie gardée sur cet appareil, s'il y en a une
    if (!Q.complete(DATA.filter(f => f !== 'data/bilans.json' && f !== 'data/journal.json'))) { const x = new Error('Pas de connexion, et aucune copie des données sur cet appareil. Connecte-toi une première fois avec internet.'); x.local = true; throw x; }
    net.off = true;
  }
  if (remember) store.set(tok);
  if (/^ghp_/.test(tok)) setTimeout(() => say('Ce jeton est un jeton « classique » qui ouvre tous les dépôts du compte : mieux vaut un jeton « fine-grained » limité au dépôt planning, avec une date d\'expiration.'), 1500);
  $('#login').hidden = true; $('#app').hidden = false; centrerOnglet();
  await load();
}
$('#loginF').addEventListener('submit', async e => {
  e.preventDefault(); $('#loginMsg').textContent = 'Vérification…';
  try { await login($('#tok').value.trim(), $('#remember').checked); }
  catch (err) { S.TOKEN = null; $('#loginMsg').textContent = err.local ? err.message : err.status === 401 ? 'Ce jeton n\'est pas valide ou a expiré.' : err.status === 403 || err.status === 404 ? 'Ce jeton ne donne pas le droit de modifier le projet planning.' : 'Connexion impossible : ' + err.message; }
});
document.querySelectorAll('.logout').forEach(b => b.addEventListener('click', e => { e.preventDefault(); store.set(null); S.TOKEN = null; location.hash = ''; location.reload(); }));

async function load() {
  say('Chargement des données…');
  // version de main lue en premier : les fichiers sont lus à cette version précise (voir head dans core.js)
  head.sha = null;
  if (!local()) { try { head.sha = (await gh('/git/ref/heads/' + BRANCH)).object.sha; } catch (e) { if (!unreachable(e)) throw e; net.off = true; } }
  const r = head.sha || BRANCH;
  const lire = () => Promise.all([readJson('data/planning.json', { up: [], past: [] }, r), readJson('data/changes.json', { at: '', items: [], results: [] }, r), readJson('data/settings.json', { indispos: [] }, r), readJson('data/imports.json', { imports: [] }, r), readJson('data/bilans.json', { saisons: {} }, r), readJson('data/journal.json', null, r)]);
  const enLigne = !local();
  let [p, c, s, h, b, j] = await lire();
  if (enLigne && local()) [p, c, s, h, b, j] = await lire(); // GitHub est devenu injoignable en cours de lecture : tout relire depuis la copie locale
  if (!local()) Q.synced();
  S.ST = p; S.CH = c; S.IND = s.indispos || []; S.PRETS = s.prets || []; S.RES = s.resolus || []; S.DEM = s.demandes || []; S.N2S = s.n2Envoye || null; S.MAIR = s.mairie || null; S.COA = s.coachs || null; S.LIM = s.limites || null; S.DEC = s.decides || []; S.HIST = h.imports || []; S.BIL = b; S.JRN = j; // journal absent de cet appareil (hors ligne) : il n'est pas réécrit
  // matchs lus sur ffhandball.fr à la publication du site (R1 programmée par Saint-Maur) : lecture seule
  try { const r = await fetch('data/ffhb.json', { cache: 'no-cache' }); S.EXT = r.ok ? await r.json() : {}; } catch { S.EXT = {}; }
  try { const r = await fetch('data/entrainements.json', { cache: 'no-cache' }); S.ENT = r.ok ? await r.json() : null; } catch { S.ENT = null; }
  say(''); render();
  if (!local()) lireSauvegardes(); // sans attendre : l'admin ne dépend pas de cette lecture
}

function render() { banner(); rappels(); S.UP = (withExt({ up: S.ST.up || [] }, { up: S.EXT.up }).up).map(enrich); S.AN = analyse(S.UP, S.IND, TODAY, S.ENT, S.DEC); figs(); alertes(); palais(); reports(); entrainements(); mailN2(); mairie(); destinataires(); indispos(); demandes(); message(); historique(); histoire(); bilanAdmin(); importer(); accueil(); }
app.render = render; app.reload = load; app.accueil = accueil;

// boutons « Copier » (attribut data-copy), communs à tous les onglets
document.addEventListener('click', async e => {
  const cp = e.target.closest('[data-copy]'); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); cp.textContent = 'Copié'; } catch { cp.textContent = 'Copie refusée'; } return; }
});

const VIEWS = ['accueil', 'importer', 'a-conclure', 'demarches', 'conflits', 'planification', 'entrainements', 'indispos', 'communication', 'bilan', 'historique'];
let vuePrec = null;
function route() { if (location.hash === '#a-traiter') history.replaceState(null, '', '#a-conclure'); if (location.hash === '#demandes') history.replaceState(null, '', '#demarches'); if (location.hash === '#message') history.replaceState(null, '', '#communication'); if (location.hash === '#palais') history.replaceState(null, '', '#planification'); const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'accueil'; if (vuePrec !== null && v !== vuePrec) window.scrollTo(0, 0); vuePrec = v; /* nouvel onglet : retour en haut de page */ for (const x of VIEWS) $('#v-' + x).hidden = x !== v; document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-current', t.dataset.v === v ? 'page' : 'false')); const vt = $('#vt'), ta = document.querySelector('.tab[data-v="' + v + '"]'); if (vt && ta) vt.textContent = ta.firstChild.textContent; centrerOnglet(); }
// téléphone : la barre d'onglets défile ; l'onglet actif y est centré (aussi à l'ouverture, une fois l'admin affichée)
function centrerOnglet() { const ta = document.querySelector('.tab[aria-current="page"]'), nav = ta && ta.parentElement; if (nav && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += ta.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - ta.offsetWidth) / 2; }
window.addEventListener('hashchange', route); route();
// page restée ouverte au-delà de minuit : conflits et propositions sont calculés avec la date du chargement
const jour = () => { if (today() !== TODAY && !$('#app').hidden) say('La date a changé depuis l\'ouverture de la page : recharge-la pour mettre à jour les conflits et les créneaux proposés.'); };
addEventListener('focus', jour); document.addEventListener('visibilitychange', () => { if (!document.hidden) jour(); });

(async () => {
  const t = store.get();
  if (t) { try { await login(t, true); return; } catch (err) { if (err.status === 401 || err.status === 403 || err.status === 404) store.set(null); else if (err.local) $('#loginMsg').textContent = err.message; } }
  $('#login').hidden = false;
})();
