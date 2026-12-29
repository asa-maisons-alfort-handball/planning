import { PLAGES, LATE, RULES, CONTRAINTES, COACHS_JOUEURS, ORDRE_AGE, DUR_CONFORT, HABITUEL, PRIORITAIRES } from './reglages.js';
import { add, dow, monOf, wkOf, fds, hm, fh, mins, JOURS } from './dates.js';
import { nice, hh, nomCourt } from './texte.js';
// Planification : règles horaires, contraintes des entraîneurs, conflits, créneaux proposés

/* ---------- Contrôles ---------- */
export function ruleOk(m) { if (!m.dated || !RULES[dow(m.le)]) return true; const r = RULES[dow(m.le)][m.k]; return !!r && m.t >= r[0] && m.t <= r[1]; }
export function plageOk(m) { const p = PLAGES[dow(m.le)]; if (!p) return true; return m.t >= p[0] && (m.t + m.dur <= p[1] || (dow(m.le) === 6 && LATE(m.k) && m.t === 1260)); }

/* ---------- Contraintes des entraîneurs (déclarées dans reglages.js) ----------
   eviter  : ne pas programmer l'équipe à domicile en même temps que les matchs d'une autre équipe
             (avant/apres : marge en minutes ; un déplacement de l'autre équipe bloque toute la journée)
   prefere : jour et plage d'heures de début préférés pour les matchs à domicile de l'équipe */
// Coach à consulter quand le créneau est à surveiller : U18 (contraintes des joueurs) et COACHS_JOUEURS (reglages.js)
export const aContacter = m => m.k === 'U18' ? 'Coach à solliciter : il connaît les contraintes de ses joueurs'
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
// Écart d'un horaire avec les horaires habituels de sa catégorie (0 : dedans, ou catégorie sans horaire habituel) ; sert à classer les créneaux d'un même jour
export const ecartHabituel = (k, d, t) => { const h = HABITUEL[k]; return h && dow(d) === h.jour ? Math.max(h.de - t, t - h.a, 0) : 0; };
const priorite = (k, d, t) => { const L = (PRIORITAIRES[k] || {})[dow(d)] || [], i = L.indexOf(t); return i < 0 ? L.length : i; };
// classe deux horaires d'un même jour : au plus près de l'horaire habituel de la catégorie, puis les heures prioritaires
export const comparerHoraires = (k, d, a, b) => ecartHabituel(k, d, a) - ecartHabituel(k, d, b) || priorite(k, d, a) - priorite(k, d, b);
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
// `DEC` : créneaux décidés (settings.json, clé `decides`) ou essayés dans Planification, [{ code, le, h, essai }]. Ils sont placés avant tout le reste :
// les autres propositions se calent autour.
export function analyse(UP, IND, TODAY, ENT, DEC = []) {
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
  // Les catégories à horaires habituels (U18) réservent leur créneau avant tout le monde, quel que soit l'ordre
  const reserve = cmp => (a, b) => !!HABITUEL[b.k] - !!HABITUEL[a.k] || cmp(a, b);
  A.todo.sort((a, b) => a.wk.localeCompare(b.wk) || parAge(a, b));
  const sug = {}, occupe = (d, t, dur) => (booked[d] || []).some(b => t < b[1] && t + dur > b[0]);
  const epingles = DEC.map(x => ({ x, m: A.todo.find(m => m.code === x.code) })).filter(e => e.m && e.x.le && e.x.h);
  for (const { x, m } of epingles) (booked[x.le] = booked[x.le] || []).push([mins(x.h), mins(x.h) + m.dur, { ...m, sug: 1, pin: 1, essai: !!x.essai }]);
  // Matchs des équipes où joue l'entraîneur (N2 pour les U11A, R1 pour les U13A) la semaine `wk` : phrase à afficher, et équipes dont l'horaire est encore inconnu
  const infoAutres = (ev, wk) => {
    const nf = ev.filter(c => UP.some(o => o.team === c.avec && o.wk === wk && !o.dated));
    if (nf.length) return { txt: 'match ' + nf.map(c => c.avec).join(', ') + ' pas encore fixé cette semaine : à vérifier', inc: nf.map(c => c.avec) };
    if (!ev.length) return { txt: '', inc: [] };
    const os = UP.filter(o => ev.some(c => c.avec === o.team) && o.wk === wk && o.dated), inc = [];
    return { inc, txt: os.length ? 'compatible avec ' + os.map(o => o.team + ' ' + fds(o.le) + ' ' + hm(o.t) + (o.home && o.pds ? ' au Palais' : ' à ' + nice(o.ville || o.salle || '?'))).join(', ')
      : ev.map(c => { const last = UP.filter(o => o.team === c.avec).map(o => o.wk).sort().pop() || ''; if (wk > last) inc.push(c.avec); return wk > last ? 'calendrier ' + c.avec + ' pas encore publié pour cette semaine' : 'pas de match ' + c.avec + ' ce week-end'; }).join(' ; ') };
  };
  // Contrôle d'un horaire précis au Palais pour un match à domicile. non : ce qui l'empêche ; sv : ce qui reste à vérifier ;
  // gene : l'entraîneur ou un entraînement est réellement gêné. Les autres propositions ne comptent pas (elles se recalent), les créneaux décidés ou essayés si.
  const verifier = (m, d, t) => {
    const non = [], sv = [], j = dow(d), p = PLAGES[j], r = (RULES[j] || {})[m.k], x = { ...m, le: d, t, dated: true, home: true, pds: true };
    if (d < TODAY) non.push('date passée');
    if (ind.has(d) || !horsPart(d, t, m.dur)) non.push('Palais des Sports indisponible' + (i => i && i.m ? ' (' + i.m + ')' : '')(IND.find(i => i.d === d)));
    if (!plageOk(x)) non.push('hors des plages du Palais (' + fh(p[0]) + '-' + fh(p[1]) + ')');
    if (!ruleOk(x)) non.push('hors règlement' + (r ? ' (début de ' + fh(r[0]) + ' à ' + fh(r[1]) + ')' : ''));
    for (const [a, b, o] of booked[d] || []) if (o.code !== m.code && (!o.sug || o.pin) && t < b && t + m.dur > a) non.push('chevauche ' + nomCourt(o.team) + ' à ' + hm(a));
    const cs = C(m.team), ev = cs.filter(c => c.type === 'eviter');
    for (const c of ev) if (evite(c, UP, d, t, m.dur)) sv.push('en même temps qu\'un match ' + c.avec + ' : ' + c.raison);
    if (ENT) sv.push(...entConflits([x], ENT, TODAY).map(e => e[1]));
    const gene = sv.length > 0, info = infoAutres(ev, wkOf(d));
    for (const c of cs) if (c.type === 'prefere' && !prefOk(c, d, t)) sv.push('pas le ' + c.libelle + ' : ' + c.raison);
    if (info.inc.length) sv.push(info.txt);
    return { non, sv, gene, inc: info.inc, info: info.txt };
  };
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
          const heuresDe = [];
          for (let t = lo; t <= hi; t += 15) heuresDe.push(t);
          heuresDe.sort((a, b) => comparerHoraires(m.k, d, a, b)); // à égalité, le plus tôt d'abord
          for (const t of heuresDe) {
            if (occupe(d, t, dur)) continue;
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
      const hab = HABITUEL[m.k];
      if (hab) {
        const plage = fh(hab.de) + '-' + fh(hab.a);
        if (dow(found.d) !== hab.jour) { found.sv = true; found.note = 'le samedi est complet ou impossible'; }
        else found.note = (ecartHabituel(m.k, found.d, found.t) ? 'hors de l\'horaire habituel' : 'horaire habituel') + ' des ' + m.k + ' (' + plage + ')';
      }
      const { txt, inc } = infoAutres(ev, m.wk);
      if (txt) found.note = (found.note ? found.note + ' ; ' : '') + txt;
      found.inc = [...new Set(inc)]; found.team = m.team; found.sv = !!(found.sv || found.inc.length);
      (booked[found.d] = booked[found.d] || []).push([found.t, found.t + found.dur, { ...m, sug: 1, sv: found.sv }]);
    }
    return found;
  };
  const copie = () => Object.fromEntries(Object.entries(booked).map(([k, v]) => [k, v.slice()]));
  const restaure = c => { for (const k in booked) delete booked[k]; Object.assign(booked, c); };
  const essaiSemaine = (L, cmp) => { const r = [...L].sort(cmp).map(m => [m, placer(m)]); return { r, mal: r.filter(([, f]) => !f).length * 100 + r.filter(([, f]) => f && f.repli).length }; };
  // Samedi trop chargé : un match envoyé au dimanche parce qu'une catégorie à horaires habituels (U18) garde son samedi est à surveiller, pour arbitrage
  const signalerDecales = wk => {
    const sat = add(monOf(wk), 5), reserves = (booked[sat] || []).filter(b => b[2].wk === wk && HABITUEL[b[2].k]);
    if (!reserves.length) return;
    for (const m of A.todo.filter(x => x.wk === wk && !HABITUEL[x.k])) {
      const s = sug[m.code];
      if (!s || s.pin || dow(s.d) !== 0 || C(m.team).some(c => c.type === 'prefere' && c.jour === 0)) continue;
      // le samedi aurait-il été possible sans ce créneau réservé ?
      const r = (RULES[6] || {})[m.k], ev = C(m.team).filter(c => c.type === 'eviter'), autres = (booked[sat] || []).filter(b => !reserves.includes(b));
      let possible = false;
      for (let t = r[0]; t <= r[1] && !possible; t += 15) possible = !ind.has(sat) && horsPart(sat, t, m.dur) && plageOk({ le: sat, t, dur: m.dur, k: m.k })
        && !autres.some(b => t < b[1] && t + m.dur > b[0]) && !ev.some(c => evite(c, UP, sat, t, m.dur));
      if (!possible) continue;
      const motif = 'décalé au dimanche : les ' + [...new Set(reserves.map(b => b[2].k))].join(', ') + ' gardent le samedi';
      s.sv = true; s.note = s.note ? motif + ' ; ' + s.note : motif;
      for (const b of booked[s.d]) if (b[2].code === m.code) b[2].sv = true;
    }
  };
  // créneaux décidés ou essayés : durée de confort si rien ne la gêne, puis contrôle
  for (const { x, m } of epingles) {
    const t = mins(x.h), b = booked[x.le].find(e => e[2].code === m.code), conf = DUR_CONFORT[m.k] || m.dur;
    if (!booked[x.le].some(e => e !== b && t < e[1] && t + conf > e[0])) b[1] = t + Math.max(conf, m.dur);
    const v = verifier(m, x.le, t);
    b[2].sv = v.sv.length > 0; b[2].non = v.non.length > 0;
    sug[m.code] = { d: x.le, t, dur: b[1] - b[0], pin: true, essai: !!x.essai, non: v.non, sv: v.sv.length > 0, inc: v.inc, team: m.team, note: [...v.non, ...v.sv].join(' ; ') || v.info };
  }
  const libresTodo = A.todo.filter(m => !sug[m.code]);
  const semaines = [...new Set(libresTodo.map(m => m.wk))].sort();
  for (const wk of semaines) {
    const L = libresTodo.filter(m => m.wk === wk), avant = copie();
    let best = essaiSemaine(L, reserve(parAge));
    if (best.mal) { const apresAge = copie(); restaure(avant); const alt = essaiSemaine(L, reserve(parContrainte)); if (alt.mal < best.mal) best = alt; else restaure(apresAge); }
    for (const [m, f] of best.r) sug[m.code] = f;
    signalerDecales(wk);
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
    L.sort((a, b) => (a.d === s.d ? 0 : 1) - (b.d === s.d ? 0 : 1) || comparerHoraires(m.k, a.d, a.t, b.t));
    const un = libre(s.d, s.t) ? { d: s.d, t: s.t, dur: s.dur } : L[0]; if (!un) return [];
    const deux = L.find(x => x.d === un.d && x.t >= un.t + un.dur) || L.find(x => x.d === un.d && x.t + x.dur <= un.t) || L.find(x => x.d !== un.d);
    return deux ? [un, deux] : [un];
  };
  // Tous les horaires possibles d'un match sur les jours donnés, sans déplacer aucun autre match ni aucune autre proposition : [{ d, t, dur, sv }]
  const libres = (m, jours) => {
    const out = [], conf = Math.max(DUR_CONFORT[m.k] || 0, m.dur);
    for (const d of jours) {
      const r = (RULES[dow(d)] || {})[m.k]; if (!r) continue;
      const pris = (booked[d] || []).filter(b => b[2].code !== m.code), gene = (t, dur) => pris.some(b => t < b[1] && t + dur > b[0]);
      for (let t = r[0]; t <= r[1]; t += 15) {
        if (gene(t, m.dur)) continue;
        const v = verifier(m, d, t); if (v.non.length || v.gene) continue;
        out.push({ d, t, dur: gene(t, conf) ? m.dur : conf, sv: v.sv });
      }
    }
    return out;
  };
  // Autres créneaux à proposer pour un match à conclure : ceux qui demandent le moins de vérifications, espacés d'une durée de match
  const autres = (m, n = 4) => {
    const s = sug[m.code], sat = add(monOf(m.wk), 5), choisis = s ? [s] : [], loin = c => choisis.every(x => x.d !== c.d || Math.abs(x.t - c.t) >= m.dur);
    const L = libres(m, [sat, add(sat, 1)]).sort((a, b) => a.sv.length - b.sv.length || a.d.localeCompare(b.d) || comparerHoraires(m.k, a.d, a.t, b.t)), out = [];
    for (const c of L) if (out.length < n && loin(c)) { out.push(c); choisis.push(c); }
    return out.sort((a, b) => rangCreneau(a).localeCompare(rangCreneau(b)));
  };
  // affichage de « À conclure » : ordre chronologique du créneau proposé (U11B 14h, U13A 15h, puis U11C le dimanche) ; sans créneau à la fin de la semaine
  const quand = m => rangCreneau(sug[m.code]);
  A.todo.sort((a, b) => a.wk.localeCompare(b.wk) || quand(a).localeCompare(quand(b)) || parAge(a, b));
  return { A, clash, sug, booked, choix, verifier, libres, autres };
}

// Site public : créneau provisoire de chaque match à domicile pas encore fixé (`sug`, résultat d'analyse). Un créneau décidé un autre week-end
// que celui de Gesthand range le match à sa vraie semaine ; un créneau décidé dont la date est passée n'est plus annoncé.
export function avecCreneaux(UP, sug, TODAY) {
  return UP.map(m => { const s = !m.dated && m.home && !m.ext && sug[m.code]; return s && s.d >= TODAY ? { ...m, sug: s, wk: wkOf(s.d) } : m; });
}

/* ---------- Entraînements : mise à plat et placement (vues Par salle, Par jour et Vue globale de l'admin) ---------- */
// Un créneau par ligne : { team, label, coachs, j (1 = lundi … 6 = samedi), de, a, s (clé de salle), n (note), t0, t1 }, trié par jour puis heure
export function crPlat(ENT) {
  const out = [];
  for (const e of (ENT && ENT.equipes) || []) for (const c of e.cr) out.push({ team: e.team, label: e.label, coachs: e.coachs || [], j: c.j, de: c.de, a: c.a, s: c.s, n: c.n || '', t0: mins(c.de), t1: mins(c.a) });
  return out.sort((x, y) => x.j - y.j || x.t0 - y.t0 || x.t1 - y.t1 || x.label.localeCompare(y.label));
}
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
