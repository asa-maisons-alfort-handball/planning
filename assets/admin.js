import { withExt, enrich, analyse, today } from './model.js';
import { demarrerSocle, fermerPanneau, bloque, debloque, RECHARGER, JETONS } from './admin/socle.js';
import { cadre, etatPage } from './admin/cadre.js';
import { $, TODAY, S, app, say, gh, readJson, Q, net, local, unreachable, DATA, head, BRANCH } from './admin/core.js';
import { alertes } from './admin/alertes.js';
import { palais } from './admin/palais.js';
import { reports } from './admin/reports.js';
import { entrainements, fermerEntr } from './admin/entrainements.js';
import { mailN2, mairie, message } from './admin/communication.js';
import { indispos, fermerDate, montrerVolet } from './admin/indispos.js';
import { historique } from './admin/historique.js';
import { histoire } from './admin/histoire.js';
import { demandes, fermerForm } from './admin/demandes.js';
import { bilanAdmin } from './admin/bilan.js';
import { lireSauvegardes } from './admin/rappels.js';
import { importer } from './admin/importer.js';
import { accueil } from './admin/accueil.js';
import './admin/sauvegarde.js';
import { banner } from './admin/hors-ligne.js';

demarrerSocle();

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
    if (!Q.complete(DATA.filter(f => f !== 'data/bilans.json' && f !== 'data/journal.json' && f !== 'data/entrainements.json'))) { const x = new Error('Pas de connexion, et aucune copie des données sur cet appareil. Connecte-toi une première fois avec internet.'); x.local = true; throw x; }
    net.off = true;
  }
  if (remember) store.set(tok);
  if (/^ghp_/.test(tok)) setTimeout(() => bloque('Ce jeton ouvre tous les dépôts du compte.', 'Mieux vaut un jeton « fine-grained » limité au dépôt planning, avec une date d\'expiration.', { b: JETONS, orange: true, reste: true }), 1500);
  $('#login').hidden = true; $('#app').hidden = false;
  await load();
}
$('#loginF').addEventListener('submit', async e => {
  e.preventDefault(); const b = $('#loginB'); $('#loginMsg').textContent = ''; b.disabled = true; b.textContent = 'Vérification…';
  const fini = () => { b.disabled = false; b.textContent = 'Se connecter'; };
  try { await login($('#tok').value.trim(), $('#remember').checked); fini(); }
  catch (err) { fini(); S.TOKEN = null; $('#loginMsg').textContent = err.local ? err.message : err.status === 401 ? 'Ce jeton n\'est pas valide ou a expiré.' : err.status === 403 || err.status === 404 ? 'Ce jeton ne donne pas le droit de modifier le projet planning.' : 'Connexion impossible : ' + err.message; }
});
document.querySelectorAll('.logout').forEach(b => b.addEventListener('click', e => { e.preventDefault(); store.set(null); S.TOKEN = null; location.hash = ''; location.reload(); }));

async function load() {
  $('#etat').textContent = 'Chargement des données…';
  // version de main lue en premier : les fichiers sont lus à cette version précise (voir head dans core.js)
  head.sha = null;
  if (!local()) { try { head.sha = (await gh('/git/ref/heads/' + BRANCH)).object.sha; } catch (e) { if (!unreachable(e)) throw e; net.off = true; } }
  const r = head.sha || BRANCH;
  const lire = () => Promise.all([readJson('data/planning.json', { up: [], past: [] }, r), readJson('data/changes.json', { at: '', items: [], results: [] }, r), readJson('data/settings.json', { indispos: [] }, r), readJson('data/imports.json', { imports: [] }, r), readJson('data/bilans.json', { saisons: {} }, r), readJson('data/journal.json', null, r), readJson('data/entrainements.json', null, r)]);
  const enLigne = !local();
  let [p, c, s, h, b, j, en] = await lire();
  if (enLigne && local()) [p, c, s, h, b, j, en] = await lire(); // GitHub est devenu injoignable en cours de lecture : tout relire depuis la copie locale
  if (!local()) Q.synced();
  S.ST = p; S.CH = c; S.IND = s.indispos || []; S.PRETS = s.prets || []; S.RES = s.resolus || []; S.DEM = s.demandes || []; S.N2S = s.n2Envoye || null; S.MAIR = s.mairie || null; S.COA = s.coachs || null; S.LIM = s.limites || null; S.DEC = s.decides || []; S.FAITS = s.faits || []; S.ANN = s.annules || []; S.HIST = h.imports || []; S.BIL = b; S.JRN = j; // journal absent de cet appareil (hors ligne) : il n'est pas réécrit
  // matchs lus sur ffhandball.fr à la publication du site (R1 programmée par Saint-Maur) : lecture seule
  try { const r = await fetch('data/ffhb.json', { cache: 'no-cache' }); S.EXT = r.ok ? await r.json() : {}; } catch { S.EXT = {}; }
  // lu sur GitHub comme les autres données (il se modifie ici) ; sans copie sur l'appareil hors ligne : la version publiée
  S.ENT = en;
  if (!S.ENT) try { const r = await fetch('data/entrainements.json', { cache: 'no-cache' }); S.ENT = r.ok ? await r.json() : null; } catch { S.ENT = null; }
  render();
  if (!local()) lireSauvegardes(); // sans attendre : l'admin ne dépend pas de cette lecture
}

function render() { banner(); S.UP = (withExt({ up: S.ST.up || [] }, { up: S.EXT.up }).up).map(enrich); S.AN = analyse(S.UP, S.IND, TODAY, S.ENT, S.DEC); alertes(); palais(); reports(); entrainements(); mailN2(); mairie(); indispos(); demandes(); message(); historique(); histoire(); bilanAdmin(); importer(); accueil(); cadre(); $('#app').dataset.pret = '1'; }
app.render = render; app.reload = load; app.etat = () => etatPage(); app.accueil = () => { accueil(); etatPage(); };

// boutons « Copier » (attribut data-copy), communs à tous les onglets
document.addEventListener('click', async e => {
  const cp = e.target.closest('[data-copy]'); if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); say('Copié.'); } catch { bloque('Copie refusée par le navigateur.', 'Sélectionne le texte et copie-le à la main.'); } return; }
});

const VIEWS = ['accueil', 'a-conclure', 'planification', 'demarches', 'importer', 'conflits', 'entrainements', 'indispos', 'communication', 'bilan', 'historique', 'plus'];
const BARRE = VIEWS.slice(0, 4); // barre du bas (téléphone et tablette) ; les sept autres onglets sont dans « Plus »
const ANCIENS = { '#a-traiter': '#a-conclure', '#demandes': '#demarches', '#message': '#communication', '#palais': '#planification' };
let vuePrec = null;
function route() {
  if (ANCIENS[location.hash]) history.replaceState(null, '', ANCIENS[location.hash]);
  const h = location.hash.slice(1), v = VIEWS.includes(h) ? h : 'accueil';
  fermerPanneau();
  $('#bilbar').hidden = v !== 'bilan';
  if (vuePrec !== null && v !== vuePrec) { fermerForm(); fermerDate(); montrerVolet('salles'); fermerEntr(true); window.scrollTo(0, 0); debloque(); } // nouvel onglet : retour en haut de page
  vuePrec = v;
  for (const x of VIEWS) $('#v-' + x).hidden = x !== v;
  const marque = (sel, a) => document.querySelectorAll(sel + ' [data-v]').forEach(t => { if (t.dataset.v === a) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
  marque('.a-menu', v); marque('.a-barre', BARRE.includes(v) ? v : 'plus');
  const o = document.querySelector('.a-menu [data-v="' + v + '"] span'); $('#vt').textContent = o ? o.textContent : 'Plus';
  etatPage(v);
}
window.addEventListener('hashchange', route); route();
// page restée ouverte au-delà de minuit : conflits et propositions sont calculés avec la date du chargement
const jour = () => { if (today() !== TODAY && !$('#app').hidden) bloque('La date a changé depuis l\'ouverture de la page.', 'Recharge-la pour mettre à jour les conflits et les créneaux proposés.', { b: RECHARGER, orange: true, reste: true }); };
addEventListener('focus', jour); document.addEventListener('visibilitychange', () => { if (!document.hidden) jour(); });

(async () => {
  const t = store.get();
  if (t) { try { await login(t, true); return; } catch (err) { if (err.status === 401 || err.status === 403 || err.status === 404) store.set(null); else if (err.local) $('#loginMsg').textContent = err.message; } }
  $('#login').hidden = false;
})();
