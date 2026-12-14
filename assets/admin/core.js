import { today } from '../model.js';

export const OWNER = 'asa-maisons-alfort-handball', REPO = 'planning';
export const BRANCH = 'main';
export const SITE = 'https://asa-maisons-alfort-handball.github.io/planning/';
export const $ = s => document.querySelector(s);
export const TODAY = today();
// état partagé entre les onglets (un module ne peut pas réaffecter une variable importée : tout passe par cet objet)
export const S = { TOKEN: null, ST: { up: [], past: [] }, CH: { at: '', items: [], results: [] }, HIST: [], IND: [], PRETS: [], RES: [], UP: [], AN: null, PENDING: null, EXT: {}, ENT: null, N2S: null, MAIR: null, COA: null };
// render() est branchée par admin.js au démarrage (évite les imports circulaires)
export const app = { render() { } };

/* ---------- GitHub ---------- */
export async function gh(path, opt = {}) {
  const r = await fetch('https://api.github.com/repos/' + OWNER + '/' + REPO + path, {
    method: opt.method || 'GET', cache: 'no-store',
    headers: { Authorization: 'Bearer ' + S.TOKEN, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opt.body ? JSON.stringify(opt.body) : undefined
  });
  if (!r.ok) { const e = new Error('GitHub ' + r.status); e.status = r.status; throw e; }
  return opt.raw ? r.text() : r.json();
}
export const readJson = async (p, dflt) => { try { return JSON.parse(await gh('/contents/' + p + '?ref=' + BRANCH, { raw: true })); } catch (e) { if (e.status === 404) return dflt; throw e; } };
export async function commit(files, message) { // un seul commit pour plusieurs fichiers
  const ref = await gh('/git/ref/heads/' + BRANCH), base = ref.object.sha;
  const c = await gh('/git/commits/' + base);
  const tree = await gh('/git/trees', { method: 'POST', body: { base_tree: c.tree.sha, tree: Object.entries(files).map(([path, o]) => ({ path, mode: '100644', type: 'blob', content: JSON.stringify(o, null, 1) + '\n' })) } });
  const nc = await gh('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [base] } });
  await gh('/git/refs/heads/' + BRANCH, { method: 'PATCH', body: { sha: nc.sha } });
}

// contenu complet de data/settings.json (chaque enregistrement le réécrit en entier)
export const stOut = (o = {}) => ({ indispos: S.IND, prets: S.PRETS, resolus: S.RES, ...(S.N2S ? { n2Envoye: S.N2S } : {}), ...(S.MAIR ? { mairie: S.MAIR } : {}), ...(S.COA ? { coachs: S.COA } : {}), ...o });
export const atJ = m => m.home && !m.pds && /juilliott/i.test(m.salle || '');
export const mins = s => { const [h, mi] = String(s).split(':').map(Number); return h * 60 + (mi || 0); };
export const pretOf = d => S.PRETS.find(p => p.d === d);
export const couvre = m => { const p = pretOf(m.le); return !!p && m.t >= mins(p.de) && (!p.a || m.t + m.dur <= mins(p.a)); };
export function say(t) { const m = $('#msg'); m.textContent = t; m.classList.toggle('on', !!t); }
export const sansPret = () => S.UP.filter(m => atJ(m) && m.dated && m.le >= TODAY && !couvre(m));
