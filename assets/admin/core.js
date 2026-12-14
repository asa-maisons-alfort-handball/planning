import { today } from '../model.js';
import { createQueue, ser } from '../queue.js';

export const OWNER = 'asa-maisons-alfort-handball', REPO = 'planning';
export const BRANCH = 'main';
export const SITE = 'https://asa-maisons-alfort-handball.github.io/planning/';
export const $ = s => document.querySelector(s);
export const TODAY = today();
// état partagé entre les onglets (un module ne peut pas réaffecter une variable importée : tout passe par cet objet)
export const S = { TOKEN: null, ST: { up: [], past: [] }, CH: { at: '', items: [], results: [] }, HIST: [], IND: [], PRETS: [], RES: [], UP: [], AN: null, PENDING: null, EXT: {}, ENT: null, N2S: null, MAIR: null, COA: null };
// render() est branchée par admin.js au démarrage (évite les imports circulaires)
export const app = { render() { }, banner() { }, reload() { } };

/* ---------- copie locale (hors ligne) ----------
   Tant que GitHub est injoignable, ou qu'il reste des modifications à envoyer, tout se passe sur cet appareil :
   les lectures viennent de la dernière copie, les enregistrements vont dans la file d'attente (bouton « Envoyer à GitHub »). */
const memStore = (() => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; })();
export const Q = createQueue((() => { try { localStorage.getItem('x'); return localStorage; } catch { return memStore; } })());
export const net = { off: false };                     // vrai dès qu'un appel à GitHub échoue faute de connexion
export const local = () => net.off || Q.count() > 0;
export const unreachable = e => !e.status || e.status >= 500;
export const DATA = ['data/planning.json', 'data/changes.json', 'data/settings.json', 'data/imports.json'];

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
export async function readJson(p, dflt) {
  if (!local()) {
    try { const t = await gh('/contents/' + p + '?ref=' + BRANCH, { raw: true }); Q.remember(p, t); return JSON.parse(t); }
    catch (e) {
      if (e.status === 404) { Q.remember(p, null); return dflt; }
      if (!unreachable(e)) throw e;
      net.off = true;
    }
  }
  const o = Q.read(p); return o === undefined ? dflt : o;
}
export async function commitOnline(files, message) { // un seul commit pour plusieurs fichiers
  const ref = await gh('/git/ref/heads/' + BRANCH), base = ref.object.sha;
  const c = await gh('/git/commits/' + base);
  const tree = await gh('/git/trees', { method: 'POST', body: { base_tree: c.tree.sha, tree: Object.entries(files).map(([path, o]) => ({ path, mode: '100644', type: 'blob', content: ser(o) })) } });
  const nc = await gh('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [base] } });
  await gh('/git/refs/heads/' + BRANCH, { method: 'PATCH', body: { sha: nc.sha } });
}
// Enregistre sur GitHub, ou dans la file d'attente de cet appareil s'il est injoignable. Renvoie 'ok' ou 'queued'.
export async function commit(files, message) {
  if (!local()) {
    try { await commitOnline(files, message); for (const [p, o] of Object.entries(files)) Q.remember(p, ser(o)); return 'ok'; }
    catch (e) { if (!unreachable(e)) throw e; net.off = true; }
  }
  Q.queue(files, message); app.banner(); return 'queued';
}
export const saved = t => say(Q.count() ? 'Enregistré sur cet appareil. Il sera envoyé à GitHub quand tu cliqueras sur « Envoyer à GitHub », en haut de la page.' : t);

// contenu complet de data/settings.json (chaque enregistrement le réécrit en entier)
export const stOut = (o = {}) => ({ indispos: S.IND, prets: S.PRETS, resolus: S.RES, ...(S.N2S ? { n2Envoye: S.N2S } : {}), ...(S.MAIR ? { mairie: S.MAIR } : {}), ...(S.COA ? { coachs: S.COA } : {}), ...o });
export const atJ = m => m.home && !m.pds && /juilliott/i.test(m.salle || '');
export const mins = s => { const [h, mi] = String(s).split(':').map(Number); return h * 60 + (mi || 0); };
export const pretOf = d => S.PRETS.find(p => p.d === d);
export const couvre = m => { const p = pretOf(m.le); return !!p && m.t >= mins(p.de) && (!p.a || m.t + m.dur <= mins(p.a)); };
export function say(t) { const m = $('#msg'); m.textContent = t; m.classList.toggle('on', !!t); }
export const sansPret = () => S.UP.filter(m => atJ(m) && m.dated && m.le >= TODAY && !couvre(m));
