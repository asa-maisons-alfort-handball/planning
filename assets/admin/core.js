import { today, mins, majArchive, SITE, JETON_EXPIRE } from '../model.js';
import { createQueue, ser } from '../queue.js';
import { say, bloque, enCours, RECHARGER, JETONS } from './socle.js';

export { say, bloque };

export const OWNER = 'asa-maisons-alfort-handball', REPO = 'planning';
export const BRANCH = 'main';
// adresse du site et expiration du jeton : réglées dans assets/reglages.js
export { SITE, JETON_EXPIRE };
// Les deux sauvegardes automatiques : chacune écrit la date de sa dernière réussite dans un petit dépôt public
export const ETAT = 'vwarckol/planning-sauvegarde-etat';
export const SAUVEGARDES = [{ f: 'lundi.txt', nom: 'du lundi', depot: 'vwarckol/planning-sauvegarde' }, { f: 'jeudi.txt', nom: 'du jeudi', depot: 'asa-maisonsalfort-handball/planning-sauvegarde' }];
export const $ = s => document.querySelector(s);
export const TODAY = today();
// Réglages (data/settings.json) : clé de l'état S → clé du fichier. Seule liste : la lecture, l'enregistrement et le report des codes à l'import en dépendent.
export const CLES = { IND: 'indispos', PRETS: 'prets', RES: 'resolus', DEM: 'demandes', N2S: 'n2Envoye', MAIR: 'mairie', COA: 'coachs', LIM: 'limites', DEC: 'decides', FAITS: 'faits', ANN: 'annules' };
const LISTES = ['IND', 'PRETS', 'RES', 'DEM', 'DEC', 'FAITS', 'ANN'], TOUJOURS = ['IND', 'PRETS', 'RES']; // TOUJOURS : écrites même vides
export const lireReglages = s => Object.fromEntries(Object.entries(CLES).map(([k, c]) => [k, s[c] || (LISTES.includes(k) ? [] : null)]));
export const reglages = (v = S) => Object.fromEntries(Object.keys(CLES).map(k => [k, v[k]]));
// état partagé entre les onglets (un module ne peut pas réaffecter une variable importée : tout passe par cet objet)
export const S = { TOKEN: null, ST: { up: [], past: [] }, CH: { at: '', items: [], results: [] }, HIST: [], BIL: { saisons: {} }, UP: [], AN: null, PENDING: null, EXT: {}, ENT: null, SAUV: null, JRN: null, ...lireReglages({}) };
// render() est branchée par admin.js au démarrage (évite les imports circulaires)
export const app = { render() { }, banner() { }, reload() { }, accueil() { }, etat() { } };

/* ---------- copie locale (hors ligne) ----------
   Tant que GitHub est injoignable, ou qu'il reste des modifications à envoyer, tout se passe sur cet appareil :
   les lectures viennent de la dernière copie, les enregistrements vont dans la file d'attente (bouton « Envoyer à GitHub »). */
const memStore = (() => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; })();
export const Q = createQueue((() => { try { localStorage.getItem('x'); return localStorage; } catch { return memStore; } })());
export const net = { off: false };                     // vrai dès qu'un appel à GitHub échoue faute de connexion
export const local = () => net.off || Q.count() > 0;
export const unreachable = e => !e.status || e.status >= 500;
export const DATA = ['data/planning.json', 'data/changes.json', 'data/settings.json', 'data/imports.json', 'data/bilans.json', 'data/journal.json', 'data/entrainements.json'];

/* ---------- GitHub ---------- */
export async function gh(path, opt = {}) {
  const r = await fetch('https://api.github.com/repos/' + OWNER + '/' + REPO + path, {
    method: opt.method || 'GET', cache: 'no-store',
    headers: { Authorization: 'Bearer ' + S.TOKEN, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opt.body ? JSON.stringify(opt.body) : undefined,
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(20000) : undefined
  });
  if (!r.ok) { const e = new Error('GitHub ' + r.status); e.status = r.status; throw e; }
  return opt.raw ? r.text() : r.json();
}
// Version de main (commit) sur laquelle reposent les données affichées. Avant d'enregistrer, on vérifie qu'aucun autre
// enregistrement (autre appareil, autre personne) n'a modifié les données depuis : sinon il serait écrasé sans le savoir.
export const head = { sha: null };
export const CONFLIT = 'Les données ont été modifiées ailleurs depuis l\'ouverture de la page (autre appareil ou autre personne) : rien n\'a été enregistré. Recharge la page, puis refais la modification.';
export async function readJson(p, dflt, ref = BRANCH) {
  if (!local()) {
    try { const t = await gh('/contents/' + p + '?ref=' + ref, { raw: true }); Q.remember(p, t); return JSON.parse(t); }
    catch (e) {
      if (e.status === 404) { Q.remember(p, null); return dflt; }
      if (!unreachable(e)) throw e;
      net.off = true;
    }
  }
  const o = Q.read(p); return o === undefined ? dflt : o;
}
// un seul commit pour plusieurs fichiers ; force : sans contrôle des modifications faites ailleurs (envoi hors ligne, qui a le sien)
export async function commitOnline(files, message, force = false) {
  const ref = await gh('/git/ref/heads/' + BRANCH), base = ref.object.sha;
  if (!force && head.sha && base !== head.sha) {
    const cmp = await gh('/compare/' + head.sha + '...' + base);
    if ((cmp.files || []).some(f => DATA.includes(f.filename) || f.filename in files)) { const e = new Error(CONFLIT); e.status = 409; throw e; }
  }
  const c = await gh('/git/commits/' + base);
  const tree = await gh('/git/trees', { method: 'POST', body: { base_tree: c.tree.sha, tree: Object.entries(files).map(([path, o]) => ({ path, mode: '100644', type: 'blob', content: ser(o) })) } });
  const nc = await gh('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [base] } });
  await gh('/git/refs/heads/' + BRANCH, { method: 'PATCH', body: { sha: nc.sha } });
  head.sha = nc.sha;
}
// Enregistre sur GitHub, ou dans la file d'attente de cet appareil s'il est injoignable. Renvoie 'ok' ou 'queued'.
export async function commit(files, message) {
  if (!local()) {
    try { await commitOnline(files, message); for (const [p, o] of Object.entries(files)) Q.remember(p, ser(o)); return 'ok'; }
    catch (e) { if (!unreachable(e)) throw e; net.off = true; }
  }
  Q.queue(files, message); app.banner(); return 'queued';
}
export const saved = t => say(Q.count() ? 'Enregistré sur cet appareil.' : t); // le bandeau « Hors ligne » dit déjà comment l'envoyer
// Enregistrement refusé ou impossible : message en haut de page, avec ce qu'il faut faire
export function echec(err, titre = 'Enregistrement impossible.') {
  if (err.status === 409) bloque('Rien n\'a été enregistré.', 'Les données ont changé sur un autre appareil. Recharge la page, puis recommence.', { b: RECHARGER });
  else if (err.status) bloque(titre, err.message + '. Vérifie que ton jeton n\'a pas expiré.', { b: JETONS });
  else bloque(titre, err.message);
}

// contenu complet de data/settings.json (chaque enregistrement le réécrit en entier) ; v : état S, avec les changements à enregistrer
export const stOut = (v = S) => Object.fromEntries(Object.entries(CLES).filter(([k]) => TOUJOURS.includes(k) || (LISTES.includes(k) ? v[k] && v[k].length : v[k])).map(([k, c]) => [c, v[k]]));
// Archive des saisons à joindre à un enregistrement : { fichiers, BIL } ; rien si elle ne change pas. v : état S après l'enregistrement
export function avecBilan(v = S) {
  // hors ligne sans copie de l'archive sur cet appareil : ne rien écrire (on effacerait les saisons précédentes) ; le prochain enregistrement en ligne la complétera
  if (!Q.has('data/bilans.json')) return { BIL: S.BIL, fichiers: {} };
  const BIL = majArchive(v.BIL, { past: v.ST.past, indispos: v.IND, prets: v.PRETS, demandes: v.DEM }, TODAY);
  return { BIL, fichiers: ser(BIL) === ser(S.BIL) ? {} : { 'data/bilans.json': BIL } };
}
// Enregistre un changement des réglages (ex. { RES: [...] }) : l'état S n'est modifié qu'une fois l'enregistrement accepté (GitHub ou file d'attente)
export async function saveSettings(patch, message, ok) {
  const v = { ...S, ...patch }, a = avecBilan(v), fini = enCours();
  try { await commit({ 'data/settings.json': stOut(v), ...a.fichiers }, message); }
  catch (err) { fini(); echec(err); return false; }
  Object.assign(S, patch, { BIL: a.BIL }); fini(); app.render(); saved(ok); return true;
}
export const atJ = m => m.home && !m.pds && /juilliott/i.test(m.salle || '');
export { mins };
export const pretOf = d => S.PRETS.find(p => p.d === d);
export const couvre = m => { const p = pretOf(m.le); return !!p && m.t >= mins(p.de) && (!p.a || m.t + m.dur <= mins(p.a)); };
export const sansPret = () => S.UP.filter(m => atJ(m) && m.dated && m.le >= TODAY && !couvre(m));
