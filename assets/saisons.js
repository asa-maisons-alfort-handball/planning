import { CONGES } from './reglages.js';
import { add, dow, hm, saisonDe } from './dates.js';
import { us, enrich, sortTeams } from './rencontres.js';
import { DEM_TY } from './demarches.js';
// Saisons : archive (data/bilans.json), chiffres du bilan, rappels de fin de saison

const CHAMPS = ['code', 'le', 'h', 'comp', 'rec', 'vis', 'salle'];
// Archive des saisons (data/bilans.json), complétée à chaque enregistrement. Seule la saison en cours est modifiée :
// les précédentes restent telles quelles, même quand Gesthand ne contient plus leurs matchs.
// Matchs : joués à domicile et programmés par le club (pas ceux lus sur ffhandball.fr) ; un match déjà archivé n'est jamais retiré.
export function majArchive(arch, { past = [], indispos = [], prets = [], demandes = [] }, TODAY) {
  const nom = saisonDe(TODAY), ici = d => !!d && saisonDe(d) === nom;
  const saisons = { ...((arch && arch.saisons) || {}) }, avant = saisons[nom] || {};
  const M = new Map((avant.matchs || []).map(m => [m.code, m]));
  for (const m of past) {
    if (!m.code || m.ext || !us(m.rec) || !ici(m.le) || m.le > TODAY) continue;
    const n = Object.fromEntries(CHAMPS.map(k => [k, m[k] || '']));
    if (!n.salle && M.has(m.code)) n.salle = M.get(m.code).salle;
    M.set(m.code, n);
  }
  const s = {
    matchs: [...M.values()].sort((a, b) => (a.le + a.h + a.code).localeCompare(b.le + b.h + b.code)),
    indispos: indispos.filter(i => ici(i.d)),
    prets: prets.filter(i => ici(i.d)),
    demandes: demandes.filter(d => ici(d.env) && d.st !== 'annulee').map(d => ({ ty: d.ty, st: d.st, n: (d.codes || []).length, ...(d.sens === 'recue' ? { sens: d.sens } : {}) }))
  };
  if (s.matchs.length || s.indispos.length || s.prets.length || s.demandes.length) saisons[nom] = s;
  return { saisons };
}
export const LIEUX = { pds: 'Palais des Sports', jui: 'Gymnase des Juilliottes', autre: 'Autre salle' };
const lieuDe = m => /juilliott/i.test(m.salle || '') ? 'jui' : !m.salle || /palais des sports/i.test(m.salle) ? 'pds' : 'autre';
const compte = (l, cle) => l.reduce((o, x) => { const k = cle(x); o[k] = (o[k] || 0) + 1; return o; }, {});
// Chiffres d'une saison archivée
export function bilan(s = {}) {
  const M = (s.matchs || []).map(enrich);
  const heures = M.filter(m => m.t != null);
  const creneaux = Object.entries(compte(heures, m => dow(m.le) + '|' + hm(m.t))).map(([k, n]) => { const [j, h] = k.split('|'); return { j: +j, h, n }; })
    .sort((a, b) => ((a.j || 7) - (b.j || 7)) || a.h.localeCompare(b.h));
  const we = new Map(), semaine = [];
  for (const i of [...(s.indispos || [])].sort((a, b) => a.d.localeCompare(b.d))) {
    const j = dow(i.d);
    if (j !== 6 && j !== 0) { semaine.push(i); continue; }
    const sam = j === 6 ? i.d : add(i.d, -1);
    const w = we.get(sam) || { sam, jours: [], motifs: [] };
    w.jours.push(i.d); if (i.m && !w.motifs.includes(i.m)) w.motifs.push(i.m);
    we.set(sam, w);
  }
  const demandes = Object.keys(DEM_TY).map(ty => { const l = (s.demandes || []).filter(d => d.ty === ty);
    return { ty, total: l.length, ok: l.filter(d => d.st === 'acceptee' || d.st === 'saisie').length, non: l.filter(d => d.st === 'refusee').length, attente: l.filter(d => d.st === 'attente' || d.st === 'repondre').length, recues: l.filter(d => d.sens === 'recue').length }; }).filter(x => x.total);
  return {
    total: M.length, sansSalle: M.filter(m => !m.salle).length,
    lieux: compte(M, lieuDe),
    equipes: sortTeams(M).map(({ team }) => { const l = M.filter(m => m.team === team); return { team, total: l.length, ...compte(l, lieuDe) }; }),
    samedi: M.filter(m => dow(m.le) === 6).length,
    // début des matchs du samedi, par heure pleine (14h30 compte dans 14h)
    heuresSamedi: compte(heures.filter(m => dow(m.le) === 6), m => Math.floor(m.t / 60)),
    creneaux, sansHeure: M.length - heures.length,
    weekends: [...we.values()], semaine, prets: s.prets || [], demandes
  };
}
/* ---------- rappels techniques (admin) ---------- */
// vacances de la saison qui commence dans le mois (à partir du 1er juillet : la suivante) absentes de CONGES : nom de la saison, sinon null
export const rappelConges = (jour, conges = CONGES) => { const s = saisonDe(add(jour, 31)); return conges.some(c => saisonDe(c.du) === s) ? null : s; };
// null tant qu'on est à plus d'un mois de l'expiration (date ISO), sinon { debut, expire }
export function rappelJeton(jour, expiration) {
  const [y, mo, d] = expiration.split('-').map(Number);
  // même quantième le mois précédent, ou dernier jour de ce mois (31 décembre → 30 novembre)
  const q = Math.min(d, new Date(Date.UTC(y, mo - 1, 0)).getUTCDate());
  const debut = new Date(Date.UTC(y, mo - 2, q)).toISOString().slice(0, 10);
  return jour < debut ? null : { debut, expire: jour > expiration };
}
// date (ISO) de la dernière sauvegarde réussie, ou null si elle n'a jamais été signalée : en retard au-delà de 8 jours
export const sauvegardeEnRetard = (jour, date) => !date || (Date.parse(jour) - Date.parse(date)) / 86400000 > 8;
