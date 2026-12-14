import { PLAGES, LATE, RULES, CONTRAINTES, COACHS_JOUEURS } from './reglages.js';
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
  // les équipes avec contraintes passent en premier dans leur semaine, pour avoir le choix des créneaux
  A.todo.sort((a, b) => a.wk.localeCompare(b.wk) || C(b.team).length - C(a.team).length);
  const sug = {};
  for (const m of A.todo) {
    const sat = add(monOf(m.wk), 5), cs = C(m.team), pref = cs.find(c => c.type === 'prefere'), ev = cs.filter(c => c.type === 'eviter');
    const days = pref && pref.jour === 0 ? [add(sat, 1), sat] : [sat, add(sat, 1)];
    let found = null;
    const essai = strict => {
      for (const d of days) {
        if (ind.has(d) || d < TODAY) continue;
        const p = PLAGES[dow(d)], r = (RULES[dow(d)] || {})[m.k]; if (!p || !r) continue;
        const lo = Math.max(p[0], r[0]), hi = Math.min(Math.max(p[1] - m.dur, dow(d) === 6 && LATE(m.k) ? 1260 : 0), r[1]);
        for (let t = lo; t <= hi; t += 15) {
          if ((booked[d] || []).some(b => t < b[1] && t + m.dur > b[0])) continue;
          if (!horsPart(d, t, m.dur)) continue;
          if (ev.some(c => evite(c, UP, d, t, m.dur))) continue;
          if (strict && pref && !prefOk(pref, d, t)) continue;
          return { d, t };
        }
      }
      return null;
    };
    found = essai(true);
    if (found && pref) found.note = 'le ' + pref.libelle + ', comme le préfère l\'entraîneur';
    if (!found && pref) { found = essai(false); if (found) found.note = 'le ' + pref.libelle + ' est complet ou impossible'; }
    if (found) {
      const nf = ev.filter(c => UP.some(o => o.team === c.avec && o.wk === m.wk && !o.dated));
      if (nf.length) found.note = (found.note ? found.note + ' ; ' : '') + 'match ' + nf.map(c => c.avec).join(', ') + ' pas encore fixé cette semaine : à vérifier';
      else if (ev.length) { const os = UP.filter(o => ev.some(c => c.avec === o.team) && o.wk === m.wk && o.dated);
        found.note = (found.note ? found.note + ' ; ' : '') + (os.length ? 'compatible avec ' + os.map(o => o.team + ' ' + fds(o.le) + ' ' + hm(o.t) + (o.home && o.pds ? ' au Palais' : ' à ' + nice(o.ville || o.salle || '?'))).join(', ')
          : ev.map(c => { const last = UP.filter(o => o.team === c.avec).map(o => o.wk).sort().pop() || ''; return m.wk > last ? 'calendrier ' + c.avec + ' pas encore publié pour cette semaine' : 'pas de match ' + c.avec + ' ce week-end'; }).join(' ; ')); }
      (booked[found.d] = booked[found.d] || []).push([found.t, found.t + m.dur, { ...m, sug: 1 }]);
    }
    sug[m.code] = found;
  }
  return { A, clash, sug, booked };
}
