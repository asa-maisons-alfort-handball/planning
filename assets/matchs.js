import { enrich, aScore, us } from './rencontres.js';
import { add, fds, hm, saisonDe, wkOf } from './dates.js';
import { nomCourt } from './texte.js';
// Pages des matchs : journal des changements (data/journal.json), résultats d'un week-end, fiche et histoire d'un match

/* ---------- journal : ce que chaque import a changé, gardé toute la saison ----------
   { evts: [{ at, ty, code, team, k, opp, home, comp, le, h, salle, avant }] }
   ty : nouveau, conclu (date fixée), modif (date, heure, salle ou lieu), retrait (date enlevée). Aucun nom de personne. */
const place = m => ({ le: m.le || '', h: m.h || '', salle: m.salle || '', home: m.home });
const memeSalle = (a, b) => !a || !b || a.trim().toUpperCase() === b.trim().toUpperCase();
export function evenements(avant, apres, at) {
  const O = new Map([...(avant.past || []), ...(avant.up || [])].map(m => [m.code, enrich(m)])), out = [], vus = new Set();
  for (const brut of [...(apres.up || []), ...(apres.past || [])]) {
    if (!brut.code || vus.has(brut.code)) continue; vus.add(brut.code);
    const n = enrich(brut), o = O.get(n.code), base = { at, code: n.code, team: n.team, k: n.k, opp: n.opp, comp: n.comp || '', ...place(n) };
    if (!o) { if (n.le) out.push({ ...base, ty: 'nouveau' }); continue; }
    if (!o.le && n.le) out.push({ ...base, ty: 'conclu' });
    else if (o.le && !n.le) out.push({ ...base, ty: 'retrait', avant: place(o) });
    else if (o.le && (o.le !== n.le || (o.h && n.h && o.h !== n.h) || o.home !== n.home || !memeSalle(o.salle, n.salle))) out.push({ ...base, ty: 'modif', avant: place(o) });
  }
  return out;
}
// Ajoute les événements d'un import. `precedent` : heure de l'import en ligne jusque-là ; après un retour en arrière,
// ce que les imports annulés avaient noté est retiré.
export function ajouterJournal(journal, evts, precedent) {
  const garde = ((journal && journal.evts) || []).filter(e => !precedent || e.at <= precedent);
  return { evts: [...garde, ...evts].slice(-1500) };
}
// Ce qui correspond au planning en ligne
export const journalEnLigne = (journal, importedAt) => ((journal && journal.evts) || []).filter(e => !importedAt || e.at <= importedAt);
const jourParis = at => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date(at));
// Volet « Ce qui a changé » : le dernier changement de chaque match à venir depuis `jours` jours, groupé par jour d'import, le plus récent d'abord
export function changementsClub(journal, importedAt, up, today, jours) {
  const avenir = new Set(up.filter(m => m.code && (!m.le || m.le >= today)).map(m => m.code)), vus = new Set(), out = [];
  const debut = add(today, -jours);
  for (const e of journalEnLigne(journal, importedAt).slice().reverse()) {
    const jour = jourParis(e.at);
    if (jour < debut || vus.has(e.code) || !avenir.has(e.code)) continue;
    vus.add(e.code);
    if (out[out.length - 1]?.jour !== jour) out.push({ jour, evts: [] });
    out[out.length - 1].evts.push(e);
  }
  return out;
}
const salleTxt = s => /juilliott/i.test(s || '') ? 'Juilliottes' : '';
// « sam. 9/01 à 14:30 » (avec la salle quand ce n'est pas le Palais)
export const quandTxt = p => p.le ? fds(p.le) + (p.h ? ' à ' + p.h : '') + (p.home && salleTxt(p.salle) ? ', ' + salleTxt(p.salle) : '') : 'sans date';

/* ---------- résultats d'un week-end ---------- */
const points = m => { const a = +(m.home ? m.scr : m.scv), b = +(m.home ? m.scv : m.scr); return { a, b, r: a > b ? 'v' : a < b ? 'd' : 'n' }; };
// Week-ends qui ont au moins un score, du plus ancien au plus récent
export const weekendsJoues = past => [...new Set(past.filter(m => m.wk && aScore(m)).map(m => m.wk))].sort();
export function resultatsWeekend(wk, past, up, TODAY) {
  const ordre = { v: 0, n: 1, d: 2 };
  const joues = past.filter(m => m.wk === wk && aScore(m)).map(m => ({ m, ...points(m) }))
    .sort((x, y) => ordre[x.r] - ordre[y.r] || (y.a - y.b) - (x.a - x.b));
  const codes = new Set(joues.map(x => x.m.code));
  // matchs du week-end déjà passés mais sans score (la R1, lue sur le site de la fédération, ou une saisie en retard)
  const sans = [...new Map([...past, ...up].filter(m => m.wk === wk && m.dated && m.le < TODAY && !codes.has(m.code)).map(m => [m.code, m])).values()];
  const n = { v: 0, n: 0, d: 0 }; for (const x of joues) n[x.r]++;
  // Match du week-end : une victoire d'un ou deux buts ; sinon la victoire au plus grand écart ; sinon le nul le plus prolifique
  const vic = joues.filter(x => x.r === 'v').sort((x, y) => (x.a - x.b) - (y.a - y.b));
  const serre = vic.find(x => x.a - x.b <= 2) || vic[vic.length - 1] || joues.filter(x => x.r === 'n').sort((x, y) => y.a - x.a)[0];
  return { joues, sans, n, vedette: serre ? { ...serre, bilan: bilanEquipe(serre.m, past) } : null };
}
// Victoires de l'équipe sur ses matchs joués, jusqu'à ce match compris
function bilanEquipe(m, past) {
  const l = past.filter(x => x.team === m.team && aScore(x) && x.le <= m.le);
  return { v: l.filter(x => points(x).r === 'v').length, j: l.length };
}
const court = t => nomCourt(t, { seniors: false });
export function titreVedette(x) {
  const d = x.a - x.b;
  return court(x.m.team) + ' : ' + (x.r === 'n' ? 'match nul' : d === 1 ? 'victoire d\'un but' : 'victoire de ' + d + ' buts');
}
export function texteResultats(titre, R, url) {
  const l = R.joues.map(x => `${x.r === 'v' ? '✅' : x.r === 'n' ? '🟰' : '❌'} ${court(x.m.team)} ${x.m.home ? 'contre' : 'à'} ${x.m.opp} : ${x.a}-${x.b}`);
  return [`Résultats du week-end ${titre} · ASA Maisons-Alfort Handball`, ...l, '', url].join('\n');
}

/* ---------- fiche d'un match ---------- */
const cle = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
// Notre ligne et celle de l'adversaire dans le classement de la poule ; null si l'une manque (coupe, autre poule)
export function positions(m, C) {
  const rows = (C && C.rows) || [], adv = cle(us(m.rec) ? m.vis : m.rec);
  const nous = rows.find(r => r.nous), eux = rows.find(r => !r.nous && cle(r.e) === adv);
  return nous && eux && !/coupe/i.test(m.comp) ? { nous, eux } : null;
}
export function ficheMatch(code, up, past) {
  const m = past.find(x => x.code === code && aScore(x)) || up.find(x => x.code === code) || past.find(x => x.code === code);
  if (!m) return null;
  const derniers = past.filter(x => x.team === m.team && aScore(x) && x.code !== code && (!m.le || x.le <= m.le))
    .sort((a, b) => (b.le + hm(b.t || 0)).localeCompare(a.le + hm(a.t || 0))).slice(0, 5).map(x => ({ m: x, ...points(x) }));
  const memeJour = m.dated && m.home ? [...new Map([...past, ...up].filter(x => x.code !== code && x.dated && x.home && x.le === m.le && !!x.pds === !!m.pds).map(x => [x.code, x])).values()].sort((a, b) => a.t - b.t) : [];
  return { m, score: aScore(m) ? points(m) : null, derniers, memeJour };
}
// Depuis quand l'équipe n'a plus perdu (au moins trois matchs), à partir des derniers résultats du plus ancien au plus récent
export function invaincueDepuis(m, past) {
  const l = past.filter(x => x.team === m.team && aScore(x)).sort((a, b) => a.le.localeCompare(b.le));
  let i = l.length; while (i && points(l[i - 1]).r !== 'd') i--;
  return l.length - i >= 3 ? l[i].le : '';
}


/* ---------- histoire d'un match : imports, démarches et créneaux décidés, sur une ligne de temps ---------- */
export function histoireMatch(code, { evts = [], demandes = [], decides = [] } = {}) {
  const out = [];
  for (const e of evts.filter(x => x.code === code)) {
    const titre = { nouveau: 'Match ajouté', conclu: 'Date fixée', modif: 'Match déplacé', retrait: 'Date retirée' }[e.ty];
    out.push({ at: jourParis(e.at), o: e.at, titre, detail: e.ty === 'retrait' ? 'était prévu ' + quandTxt(e.avant) : quandTxt(e) + (e.home ? '' : ', à l\'extérieur'), avant: e.ty === 'modif' ? quandTxt(e.avant) : '' });
  }
  for (const d of demandes.filter(x => (x.codes || []).includes(code))) {
    const quoi = { inversion: 'Inversion', report: 'Report', juilliottes: 'Juilliottes', mairie: 'Demande à la mairie' }[d.ty] || 'Démarche';
    if (d.env) out.push({ at: d.env, o: d.env, titre: quoi + (d.sens === 'recue' ? ' : demande reçue' : ' : demande envoyée'), detail: d.qui + ' · ' + d.obj });
    if (d.rep) out.push({ at: d.rep, o: d.rep + 'T~', titre: quoi + ' : réponse', detail: d.qui });
    if (d.rel) out.push({ at: d.rel, o: d.rel + 'T~', titre: quoi + ' : relance', detail: d.qui });
    if (d.fin) out.push({ at: d.fin, o: d.fin + 'T~', titre: quoi + ' : ' + ({ acceptee: 'acceptée', refusee: 'refusée', saisie: 'saisie dans Gesthand', annulee: 'annulée' }[d.st] || 'terminée'), detail: d.qui });
  }
  for (const d of decides.filter(x => x.code === code && x.at)) out.push({ at: d.at.slice(0, 10), o: d.at, titre: 'Créneau noté « Décidé »', detail: fds(d.le) + ' à ' + d.h });
  return out.sort((a, b) => a.o.localeCompare(b.o));
}

/* ---------- la saison du club : championnat de chaque équipe, lu dans les classements de la fédération (coupes non comptées) ---------- */
export function saisonClub(equipes = {}) {
  const l = [];
  for (const [team, C] of Object.entries(equipes)) {
    const r = ((C && C.rows) || []).find(x => x.nous);
    if (r) l.push({ team, v: r.g, n: r.n, d: r.d, j: r.j, rang: r.p, sur: C.rows.length, at: C.at || '' });
  }
  const somme = k => l.reduce((t, x) => t + x[k], 0), joue = l.filter(x => x.j);
  return { equipes: l, victoires: somme('v'), matchs: somme('j'), premieres: joue.filter(x => x.rang === 1).length,
    podium: joue.filter(x => x.rang <= 3).length, maxJ: Math.max(1, ...l.map(x => x.j)), at: l.map(x => x.at).sort().pop() || '' };
}

/* ---------- courbe de la saison (dessin du bandeau) : forme du club, toutes équipes confondues, sur ses `n` derniers week-ends joués ----------
   Championnats et brassages, sans les coupes. Victoire 1, nul 0,5, défaite 0 ; chaque valeur est la moyenne des matchs de trois week-ends
   joués (celui du point et les deux d'avant). null avant trois week-ends joués dans la saison. */
export function courbeSaison(past, TODAY, n = 8) {
  const W = new Map();
  for (const m of past) {
    if (!m.le || m.le > TODAY || saisonDe(m.le) !== saisonDe(TODAY) || !aScore(m) || /coupe/i.test(m.comp || '')) continue;
    const k = wkOf(m.le), w = W.get(k) || [0, 0]; w[0] += { v: 1, n: 0.5, d: 0 }[points(m).r]; w[1]++; W.set(k, w);
  }
  const l = [...W.keys()].sort().map(k => W.get(k)); if (l.length < 3) return null;
  return l.map((_, i) => { const t = l.slice(Math.max(0, i - 2), i + 1); return t.reduce((s, w) => s + w[0], 0) / t.reduce((s, w) => s + w[1], 0); }).slice(-n);
}

/* ---------- rétro d'une équipe : ses chiffres de la saison, coupes comprises ; null avant trois matchs joués ---------- */
export function retroEquipe(team, past, TODAY) {
  const l = past.filter(m => m.team === team && aScore(m) && m.le <= TODAY && saisonDe(m.le) === saisonDe(TODAY))
    .sort((a, b) => a.le.localeCompare(b.le)).map(m => ({ m, ...points(m) }));
  if (l.length < 3) return null;
  let serie = 0, max = 0;
  for (const x of l) { serie = x.r === 'd' ? 0 : serie + 1; max = Math.max(max, serie); }
  const large = l.filter(x => x.r === 'v').sort((x, y) => (y.a - y.b) - (x.a - x.b) || y.a - x.a)[0] || null;
  const mois = +TODAY.slice(5, 7);
  return { team, saison: saisonDe(TODAY), titre: mois >= 8 || mois === 1 ? 'La première moitié de saison' : mois === 6 || mois === 7 ? 'La saison' : 'La saison jusqu\'ici',
    j: l.length, v: l.filter(x => x.r === 'v').length, buts: l.reduce((t, x) => t + x.a, 0), large, serie: max };
}
// Les quatre chiffres de l'image : [chiffre, légende]
export function chiffresRetro(R) {
  const s = (n, mot) => mot + (n > 1 ? 's' : '');
  return [[String(R.v), `${s(R.v, 'victoire')} en ${R.j} matchs`], [String(R.buts), 'buts marqués'],
    ...(R.large ? [[`${R.large.a}-${R.large.b}`, `le plus large, ${R.large.m.home ? 'contre' : 'à'} ${R.large.m.opp}`]] : []),
    ...(R.serie > 1 ? [[String(R.serie), 'matchs d\'affilée sans défaite']] : [])];
}
