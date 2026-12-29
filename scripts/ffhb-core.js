// Lit le calendrier d'une équipe sur ffhandball.fr (équipes que nous ne programmons pas, ex. la R1 gérée par Saint-Maur).
// Les pages de la FFHB contiennent leurs données en JSON dans les attributs de leurs composants : pas besoin d'API.
// Renvoie des lignes au même format que les extractions Gesthand (code, sem, comp, le, h, rec, vis, salle…).
const ent = s => s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const props = html => [...html.matchAll(/attributes="([^"]*)"/g)].map(m => { try { return JSON.parse(ent(m[1])); } catch { return null; } }).filter(Boolean);

export async function ffhbRows(getText, src) {
  const pad = n => String(n).padStart(2, '0');
  const wkOf = s => { const d = new Date(s + 'T00:00:00Z'); const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day); const y = d.getUTCFullYear(); return y + '-' + pad(Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)); };
  const H = await getText(src.url), P = props(H);
  const list = P.find(o => Array.isArray(o.rencontres) && o.rencontres.length);
  if (!list) throw new Error('aucune rencontre trouvée sur ' + src.url);
  // dates de chaque journée (pour situer un match pas encore daté dans son week-end)
  const J = {}; for (const m of ent(H).matchAll(/journee_numero\\*"\s*:\s*(\d+)\s*,\s*\\*"date_debut\\*"\s*:\s*\\*"(\d{4}-\d{2}-\d{2})/g)) J[m[1]] = m[2];
  const jDeb = n => J[+n] || '';
  const base = src.url.replace(/equipe-\d+\/?$/, '');
  const today = new Date().toISOString().slice(0, 10), rows = [];
  for (const r of list.rencontres) {
    const le = r.date ? r.date.slice(0, 10) : '', h = r.date ? r.date.slice(11, 16) : '';
    const deb = le || jDeb(r.journeeNumero);
    const row = { code: String(r.fdmCode || 'FFHB' + r.ext_rencontreId).replace(/[^A-Za-z0-9-]/g, ''), sem: deb ? wkOf(deb) : '', comp: src.comp, poule: src.poule || '', j: String(r.journeeNumero || ''), le, h,
      rec: r.equipe1Libelle || '', vis: r.equipe2Libelle || '', ext: 'ffhb', lien: base + 'poule-' + r.extPouleId + '/rencontre-' + r.ext_rencontreId + '/' };
    const played = r.equipe1Score != null && r.equipe2Score != null;
    if (played) { row.scr = String(r.equipe1Score); row.scv = String(r.equipe2Score); }
    const past = played || (le && le < today);
    if (!past && r.equipementId) { // la salle n'est donnée que sur la page du match
      try { const e = props(await getText(row.lien)).find(o => o.equipement)?.equipement; if (e) Object.assign(row, { salle: e.libelle || '', adr: e.rue || '', cp: e.codePostal || '', ville: e.ville || '' }); } catch { }
    }
    rows.push([past, row]);
  }
  return { up: rows.filter(x => !x[0]).map(x => x[1]), past: rows.filter(x => x[0]).map(x => x[1]) };
}

// Classement de la poule d'une équipe, lu sur sa page « équipe » de ffhandball.fr (composant « classements »).
// Notre ligne est repérée par l'équipe de la page (selected_equipe), pas par son nom (« ASA MAISONS ALFORT HB 2 »…).
export async function ffhbClassement(getText, url) {
  const P = props(await getText(url));
  const c = P.find(o => Array.isArray(o.classements) && o.classements.length);
  if (!c) throw new Error('aucun classement sur ' + url);
  const moi = String(P.find(o => o.selected_equipe)?.selected_equipe?.id || '');
  const n = v => Number.isFinite(+v) ? +v : 0;
  const rows = c.classements.map(r => ({ p: n(r.place), e: String(r.equipe_libelle || '').replace(/\s+/g, ' ').trim(), pts: n(r.point), j: n(r.joue), g: n(r.gagne), n: n(r.nul), d: n(r.perdu),
    bp: n(r.butPlus), bc: n(r.butMoins), diff: n(r.diff), ...(moi && String(r.equipeId) === moi ? { nous: true } : {}) })).sort((a, b) => a.p - b.p);
  return { url, poule: P.find(o => o.selected_poule)?.selected_poule?.libelle || '', rows };
}

// Classements de toutes les équipes ; `at` = date de lecture de chacune. Lecture ratée : la version précédente est gardée
// (même adresse seulement) avec sa propre date et `panne: true` : le site affiche alors un bandeau « classement figé ».
export async function lireClassements(getText, adresses, prev, at) {
  const equipes = {}, ko = [];
  for (const [team, url] of Object.entries(adresses)) {
    try { equipes[team] = { at, ...await ffhbClassement(getText, url) }; }
    catch { ko.push(team); const p = (prev.equipes || {})[team]; if (p && p.url === url) equipes[team] = { at: prev.at || '', ...p, panne: true }; }
  }
  return { equipes, ko };
}

// Dernière version connue de chaque classement : la plus récente entre le dépôt et le site en ligne (relu chaque nuit, le dépôt non)
export function fusionClassements(depot, enLigne) {
  const equipes = { ...(depot && depot.equipes) };
  for (const [team, c] of Object.entries((enLigne && enLigne.equipes) || {})) if (c && Array.isArray(c.rows) && c.rows.length && String(c.at || '') > String((equipes[team] || {}).at || '')) equipes[team] = c;
  return { equipes };
}
// Même principe pour les matchs lus sur la fédération (data/ffhb.json), tant que les équipes suivies sont les mêmes
export const fusionMatchs = (depot, enLigne) => enLigne && Array.isArray(enLigne.up) && Array.isArray(enLigne.past) && String(enLigne.at || '') > String(depot.at || '')
  && JSON.stringify(enLigne.sources) === JSON.stringify(depot.sources) ? enLigne : depot;

// Dates fixées, déplacées ou retirées depuis la lecture précédente : une entrée par match, avec `vu`, le jour où le site l'a vue
// (l'Accueil de l'admin les signale). Un code inconnu n'est une nouveauté que si sa compétition était déjà lue. Les dates passées sont oubliées.
export function suivreDates(avant, up, liste, at) {
  const A = new Map(avant.map(m => [m.code, m])), comps = new Set(avant.map(m => m.comp)), jour = at.slice(0, 10), L = new Map((liste || []).map(c => [c.code, c]));
  for (const m of up) {
    const a = A.get(m.code); if (!a && !comps.has(m.comp)) continue;
    const avantLe = (a && a.le) || '', avantH = (a && a.h) || '';
    if (avantLe === m.le && avantH === m.h) continue;
    L.set(m.code, { code: m.code, le: m.le, h: m.h, avantLe, avantH, vu: jour });
  }
  return [...L.values()].filter(c => !c.le || c.le >= jour);
}
