import { PLAGES, LATE, RULES, CONTRAINTES, COACHS_JOUEURS, ORDRE_AGE, DUR_CONFORT } from './reglages.js';
import { add, dow, monOf, fds, hm, mins, JOURS } from './dates.js';
import { nice, hh } from './texte.js';
// Planification : règles horaires, contraintes des entraîneurs, conflits, créneaux proposés

/* ---------- Contrôles ---------- */
export function ruleOk(m) { if (!m.dated || !RULES[dow(m.le)]) return true; const r = RULES[dow(m.le)][m.k]; return !!r && m.t >= r[0] && m.t <= r[1]; }
export function plageOk(m) { const p = PLAGES[dow(m.le)]; if (!p) return true; return m.t >= p[0] && (m.t + m.dur <= p[1] || (dow(m.le) === 6 && LATE(m.k) && m.t === 1260)); }

/* ---------- Contraintes des entraîneurs (déclarées dans reglages.js) ----------
   eviter  : ne pas programmer l'équipe à domicile en même temps que les matchs d'une autre équipe
             (avant/apres : marge en minutes ; un déplacement de l'autre équipe bloque toute la journée)
   prefere : jour et plage d'heures de début préférés pour les matchs à domicile de l'équipe */
// Coach à consulter avant de conclure : U18 (contraintes des joueurs) et COACHS_JOUEURS (reglages.js)
export const aContacter = m => m.k === 'U18' ? 'Coach à solliciter : il connaît les contraintes de ses joueurs (17h30 ou autre ?)'
  : (COACHS_JOUEURS.includes(m.team) ? 'Coach pouvant jouer en senior : demander son souhait par WhatsApp' : '');
const evite = (c, UP, d, t, dur) => { // vrai si le créneau gêne l'autre équipe
  for (const o of UP) if (o.team === c.avec && o.dated && o.le === d) {
    const ext = !o.home || (!o.pds && c.avantExt != null); // match ailleurs qu'au Palais : il faut compter le trajet
    if (ext && c.avantExt == null) return true;
    const av = ext ? c.avantExt : c.avant, ap = ext ? c.apresExt : c.apres;
    if (t < o.t + o.dur + ap && t + dur > o.t - av) return true;
  }
  return false;
};
const prefOk = (c, d, t) => dow(d) === c.jour && t >= c.de && t <= c.a;

// Repère conflits, horaires hors règles, matchs sur indisponibilités et contraintes d'entraîneurs,
// et propose un créneau au Palais des Sports pour chaque match à domicile sans date.
// Entraînements (data/entrainements.json) : matchs qui tombent sur un entraînement de l'équipe, de son entraîneur, ou au Palais pendant l'entraînement d'une autre équipe
export const crTxt = (c, ENT) => JOURS[c.j] + ' ' + hh(c.de) + '-' + hh(c.a) + ' · ' + ((ENT && ENT.salles) || {})[c.s];
export function entConflits(UP, ENT, TODAY) {
  const out = [], eq = (ENT && ENT.equipes) || [];
  for (const m of UP) {
    if (!m.dated || m.le < TODAY || dow(m.le) === 0) continue;
    const j = dow(m.le), a0 = m.t - (m.home ? 0 : 60), a1 = m.t + m.dur, mine = eq.find(e => e.team === m.team), cs = (mine && mine.coachs) || [];
    for (const e of eq) for (const c of e.cr) {
      if (c.j !== j || !(a0 < mins(c.a) && a1 > mins(c.de))) continue;
      const nm = e.label + ' (' + (e.coachs.join(', ') || '—') + ')';
      if (e === mine) out.push([m, 'pendant son entraînement : ' + crTxt(c, ENT)]);
      else if (cs.length && e.coachs.some(x => cs.includes(x))) out.push([m, 'pendant l\'entraînement ' + nm + ', même entraîneur : ' + crTxt(c, ENT)]);
      else if (m.pds && c.s === 'PDS') out.push([m, 'Palais occupé par l\'entraînement ' + nm + ' : ' + crTxt(c, ENT)]);
    }
  }
  return out;
}
// Clé de tri chronologique d'un créneau proposé ; sans créneau : à la fin
export const rangCreneau = s => s ? s.d + String(s.t).padStart(4, '0') : '9';
export function analyse(UP, IND, TODAY, ENT) {
  // indisponibilité sur toute la journée (sans heures) ou sur un créneau (de / à, « à » facultatif = jusqu'au soir)
  const ind = new Set(IND.filter(i => !i.de).map(i => i.d)), part = IND.filter(i => i.de).map(i => [i.d, mins(i.de), i.a ? mins(i.a) : 24 * 60]);
  const horsPart = (d, t, dur) => !part.some(([pd, a, b]) => pd === d && t < b && t + dur > a);
  const booked = {}, clash = new Set(), A = { todo: [], wait: [], clash: [], rule: [], plage: [], ind: [], coach: [] };
  const C = team => CONTRAINTES.filter(c => c.team === team);
  for (const m of UP.filter(m => m.pds && m.dated && m.le >= TODAY)) (booked[m.le] = booked[m.le] || []).push([m.t, m.t + m.dur, m]);
  for (const d in booked) {
    const L = booked[d].sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (L[j][0] < L[i][1]) { clash.add(L[i][2].code); clash.add(L[j][2].code); A.clash.push([L[i][2], L[j][2]]); }
  }
  for (const m of UP) {
    if (!m.dated) { if (!m.ext) (m.home ? A.todo : A.wait).push(m); continue; } // m.ext : programmé par un autre club
    if (m.le < TODAY) continue;
    if (m.home && !m.ext && !ruleOk(m)) A.rule.push(m);
    if (m.pds && !plageOk(m)) A.plage.push(m);
    if (m.pds && (ind.has(m.le) || !horsPart(m.le, m.t, m.dur))) A.ind.push(m);
    if (m.home && !m.ext) for (const c of C(m.team)) {
      if (c.type === 'eviter' && evite(c, UP, m.le, m.t, m.dur)) A.coach.push([m, 'en même temps qu\'un match ' + c.avec + ' : ' + c.raison]);
      if (c.type === 'prefere' && !prefOk(c, m.le, m.t)) A.coach.push([m, 'pas le ' + c.libelle + ' : ' + c.raison]);
    }
  }
  if (ENT) A.coach.push(...entConflits(UP, ENT, TODAY));
  A.wait.sort((a, b) => a.wk.localeCompare(b.wk));
  // Ordre de service dans une semaine (Gilles, 19/12/2026) : des plus jeunes aux plus vieux (U11C, U11B, U11A, U13B, U13A…), donc les plus jeunes ont les premiers créneaux.
  // Repli : si cet ordre laisse une équipe sans créneau ou sur un repli, on essaie l'ancien ordre (équipes avec contraintes d'abord) et on garde le meilleur des deux.
  const age = m => { const i = ORDRE_AGE.indexOf(m.k); return i < 0 ? ORDRE_AGE.length : i; };
  const parAge = (a, b) => age(a) - age(b) || b.team.localeCompare(a.team);
  const parContrainte = (a, b) => C(b.team).length - C(a.team).length || parAge(a, b);
  A.todo.sort((a, b) => a.wk.localeCompare(b.wk) || parAge(a, b));
  const sug = {};
  const placer = m => {
    const sat = add(monOf(m.wk), 5), cs = C(m.team), pref = cs.find(c => c.type === 'prefere'), ev = cs.filter(c => c.type === 'eviter');
    const days = pref && pref.jour === 0 ? [add(sat, 1), sat] : [sat, add(sat, 1)];
    let found = null;
    // Au sein d'une journée : créneau de confort d'abord, puis le minimum incompressible si rien n'est possible (le samedi passe avant le dimanche, comme avant)
    const durs = (DUR_CONFORT[m.k] || m.dur) > m.dur ? [DUR_CONFORT[m.k], m.dur] : [m.dur];
    const essai = strict => {
      for (const d of days) {
        if (ind.has(d) || d < TODAY) continue;
        const p = PLAGES[dow(d)], r = (RULES[dow(d)] || {})[m.k]; if (!p || !r) continue;
        for (const dur of durs) {
          const lo = Math.max(p[0], r[0]), hi = Math.min(Math.max(p[1] - dur, dow(d) === 6 && LATE(m.k) ? 1260 : 0), r[1]);
          for (let t = lo; t <= hi; t += 15) {
            if ((booked[d] || []).some(b => t < b[1] && t + dur > b[0])) continue;
            if (!horsPart(d, t, dur)) continue;
            if (ev.some(c => evite(c, UP, d, t, dur))) continue;
            if (strict && pref && !prefOk(pref, d, t)) continue;
            return { d, t, dur };
          }
        }
      }
      return null;
    };
    found = essai(true);
    if (found && pref) found.note = 'le ' + pref.libelle + ', comme le préfère l\'entraîneur';
    if (!found && pref) { found = essai(false); if (found) { found.note = 'le ' + pref.libelle + ' est complet ou impossible'; found.sv = found.repli = true; } }
    if (found) {
      // sv : le créneau demande un contrôle avant de conclure (repli sur un autre jour, match d'une équipe de l'entraîneur pas encore fixé ou publié) ; inc : équipes dont l'horaire est encore inconnu
      const inc = [];
      const nf = ev.filter(c => UP.some(o => o.team === c.avec && o.wk === m.wk && !o.dated));
      if (nf.length) { found.note = (found.note ? found.note + ' ; ' : '') + 'match ' + nf.map(c => c.avec).join(', ') + ' pas encore fixé cette semaine : à vérifier'; inc.push(...nf.map(c => c.avec)); }
      else if (ev.length) { const os = UP.filter(o => ev.some(c => c.avec === o.team) && o.wk === m.wk && o.dated);
        found.note = (found.note ? found.note + ' ; ' : '') + (os.length ? 'compatible avec ' + os.map(o => o.team + ' ' + fds(o.le) + ' ' + hm(o.t) + (o.home && o.pds ? ' au Palais' : ' à ' + nice(o.ville || o.salle || '?'))).join(', ')
          : ev.map(c => { const last = UP.filter(o => o.team === c.avec).map(o => o.wk).sort().pop() || ''; if (m.wk > last) inc.push(c.avec); return m.wk > last ? 'calendrier ' + c.avec + ' pas encore publié pour cette semaine' : 'pas de match ' + c.avec + ' ce week-end'; }).join(' ; ')); }
      found.inc = [...new Set(inc)]; found.team = m.team; found.sv = !!(found.sv || found.inc.length);
      (booked[found.d] = booked[found.d] || []).push([found.t, found.t + found.dur, { ...m, sug: 1, sv: found.sv }]);
    }
    return found;
  };
  const copie = () => Object.fromEntries(Object.entries(booked).map(([k, v]) => [k, v.slice()]));
  const restaure = c => { for (const k in booked) delete booked[k]; Object.assign(booked, c); };
  const essaiSemaine = (L, cmp) => { const r = [...L].sort(cmp).map(m => [m, placer(m)]); return { r, mal: r.filter(([, f]) => !f).length * 100 + r.filter(([, f]) => f && f.repli).length }; };
  const semaines = [...new Set(A.todo.map(m => m.wk))].sort();
  for (const wk of semaines) {
    const L = A.todo.filter(m => m.wk === wk), avant = copie();
    let best = essaiSemaine(L, parAge);
    if (best.mal) { const apresAge = copie(); restaure(avant); const alt = essaiSemaine(L, parContrainte); if (alt.mal < best.mal) best = alt; else restaure(apresAge); }
    for (const [m, f] of best.r) sug[m.code] = f;
  }
  // Créneaux à soumettre au coach : la proposition, puis un second qui tient aussi compte des autres propositions (même jour de préférence, sinon l'autre jour).
  // Deux coachs d'une même semaine ne reçoivent jamais le même créneau : les matchs sont servis l'un après l'autre (`donnes`).
  // `pris` : créneaux déjà décidés pour d'autres matchs, [{ code, le, h }]
  const choix = (m, pris = []) => {
    const donnes = [];
    for (const o of A.todo.filter(x => x.wk === m.wk)) {
      const l = choixUn(o, pris, donnes); if (o.code === m.code) return l;
      if (!pris.some(x => x.code === o.code)) donnes.push(...l.map(c => [c.d, c.t, c.t + c.dur]));
    }
    return [];
  };
  const choixUn = (m, pris, donnes) => {
    const s = sug[m.code]; if (!s) return [];
    const sat = add(monOf(m.wk), 5), ev = C(m.team).filter(c => c.type === 'eviter'), dureeDe = new Map(UP.map(o => [o.code, o.dur]));
    const occ = pris.filter(x => x.code !== m.code).map(x => [x.le, mins(x.h), mins(x.h) + (dureeDe.get(x.code) || 120)]).concat(donnes);
    const libre = (d, t) => !(booked[d] || []).some(b => b[2].code !== m.code && t < b[1] && t + s.dur > b[0]) && !occ.some(([od, a, b]) => od === d && t < b && t + s.dur > a);
    const L = [];
    for (const d of [s.d, s.d === sat ? add(sat, 1) : sat]) {
      const p = PLAGES[dow(d)], r = RULES[dow(d)][m.k]; if (ind.has(d) || d < TODAY || !r) continue;
      const hi = Math.min(Math.max(p[1] - s.dur, dow(d) === 6 && LATE(m.k) ? 1260 : 0), r[1]);
      for (let t = Math.max(p[0], r[0]); t <= hi; t += 15) if (libre(d, t) && horsPart(d, t, s.dur) && !ev.some(c => evite(c, UP, d, t, s.dur))) L.push({ d, t, dur: s.dur });
    }
    const un = libre(s.d, s.t) ? { d: s.d, t: s.t, dur: s.dur } : L[0]; if (!un) return [];
    const deux = L.find(x => x.d === un.d && x.t >= un.t + un.dur) || L.find(x => x.d === un.d && x.t + x.dur <= un.t) || L.find(x => x.d !== un.d);
    return deux ? [un, deux] : [un];
  };
  // affichage de « À conclure » : ordre chronologique du créneau proposé (U11B 14h, U13A 15h, puis U11C le dimanche) ; sans créneau à la fin de la semaine
  const quand = m => rangCreneau(sug[m.code]);
  A.todo.sort((a, b) => a.wk.localeCompare(b.wk) || quand(a).localeCompare(quand(b)) || parAge(a, b));
  return { A, clash, sug, booked, choix };
}

/* ---------- Entraînements : mise à plat et placement (vues Par salle, Par jour et Vue globale de l'admin) ---------- */
// Un créneau par ligne : { team, label, coachs, j (1 = lundi … 6 = samedi), de, a, s (clé de salle), n (note), t0, t1 }, trié par jour puis heure
export function crPlat(ENT) {
  const out = [];
  for (const e of (ENT && ENT.equipes) || []) for (const c of e.cr) out.push({ team: e.team, label: e.label, coachs: e.coachs || [], j: c.j, de: c.de, a: c.a, s: c.s, n: c.n || '', t0: mins(c.de), t1: mins(c.a) });
  return out.sort((x, y) => x.j - y.j || x.t0 - y.t0 || x.t1 - y.t1 || x.label.localeCompare(y.label));
}
export const crChevauche = (x, y) => x !== y && x.j === y.j && x.s === y.s && x.t0 < y.t1 && y.t0 < x.t1;
// Pour des créneaux d'une même salle et d'un même jour : ajoute col (colonne, à partir de 0) et cols (nombre de colonnes du groupe de créneaux qui se chevauchent), pour les afficher côte à côte
export function crColonnes(list) {
  const L = [...list].sort((x, y) => x.t0 - y.t0 || x.t1 - y.t1), out = [];
  let groupe = [], fin = -1;
  const clore = () => { const n = Math.max(0, ...groupe.map(g => g.col + 1)); groupe.forEach(g => { g.cols = n; }); out.push(...groupe); groupe = []; };
  for (const c of L) {
    if (groupe.length && c.t0 >= fin) { clore(); fin = -1; }
    const pris = new Set(groupe.filter(g => g.t1 > c.t0).map(g => g.col)); let col = 0; while (pris.has(col)) col++;
    groupe.push({ ...c, col }); fin = Math.max(fin, c.t1);
  }
  clore();
  return out;
}
// Fenêtre d'heures entières [début, fin] (en minutes) qui contient tous les créneaux, ou null s'il n'y en a pas
export function crFenetre(list) {
  if (!list.length) return null;
  return [Math.floor(Math.min(...list.map(c => c.t0)) / 60) * 60, Math.ceil(Math.max(...list.map(c => c.t1)) / 60) * 60];
}
// Créneaux de deux équipes (ou plus) sur la même salle au même moment : [[a, b, début, fin], …]
export function crSimultanes(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) for (let k = i + 1; k < list.length; k++) if (crChevauche(list[i], list[k])) out.push([list[i], list[k], Math.max(list[i].t0, list[k].t0), Math.min(list[i].t1, list[k].t1)]);
  return out;
}
