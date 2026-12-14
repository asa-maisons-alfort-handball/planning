// Logique partagée par le site public, la page d'administration et la construction des agendas.
// Aucune dépendance au navigateur : ce fichier est aussi lu par scripts/build.mjs (Node).

/* ---------- Réglages (Gilles, 06/12/2026) ---------- */
export const PLAGES = { 6: [9 * 60, 22 * 60 + 30], 0: [9 * 60, 18 * 60] }; // samedi 9h-22h30, dimanche 9h-18h
export const LATE = k => k === 'SEN' || k === 'N2';                       // samedi : jusqu'à 23h si un match senior commence à 21h
export const DUR = { U11: 60, U13: 75, U15: 90, U18: 120, SEN: 120, N2: 120 }; // durée de créneau (tableau Planification)
export const RULES = {                                                    // heures de début autorisées, en minutes
  6: { U11: [840, 1050], U13: [840, 1035], U15: [840, 1110], U18: [840, 1110], SEN: [1080, 1260], N2: [1080, 1260] },
  0: { U11: [600, 990], U13: [600, 990], U15: [600, 990], U18: [600, 990], SEN: [600, 990], N2: [840, 960] }
};
// Une teinte par catégorie, 3 nuances : équipe 1 foncée, 2 moyenne, 3 claire. [fond, texte]
// Orange, rouge et vert sont réservés à l'état des conclusions.
export const CATS = {
  U11: ['U11'], U13: ['U13'], U15: ['U15'], U18: ['U18'], SEN: ['Seniors'], N2: ['N2 (Entente)'], AUT: ['Autre']
};
export const CAT_ORDER = Object.keys(CATS);
// ordre d'affichage des équipes, partout : de la N2 aux U11 (seniors : R1, D1, D3 ; puis équipes 1, 2, 3)
export const TEAM_CAT_ORDER = ['N2', 'SEN', 'U18', 'U15', 'U13', 'U11', 'AUT'];

/* ---------- Texte ---------- */
// code de rencontre : seuls lettres, chiffres et tirets sont gardés (il sert d'identifiant partout)
export const cleanCode = v => String(v ?? '').replace(/[^A-Za-z0-9-]/g, '');
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Dates (chaînes AAAA-MM-JJ, calculs en UTC) ---------- */
export const pad = n => String(n).padStart(2, '0');
export const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const S = d => d.toISOString().slice(0, 10);
export const add = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return S(d); };
export const dow = s => D(s).getUTCDay();
export const today = () => { const n = new Date(); return n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate()); };
export const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
// match pas encore commencé : le « prochain match » passe au suivant dès l'heure du coup d'envoi (le match en cours reste dans le calendrier)
export const notStarted = (m, TODAY, now = nowMin()) => m.le > TODAY || (m.le === TODAY && m.t > now);
// « Prochain match », fixé ou non : rang dans le temps (date fixée, sinon créneau provisoire, sinon fin du samedi de sa semaine)
export const rang = m => m.dated ? m.le + hm(m.t) : m.sug ? m.sug.d + hm(m.sug.t) : add(monOf(m.wk), 5) + '~';
// à venir : fixé et pas commencé, ou pas encore fixé et week-end pas terminé
export const aVenir = (m, TODAY, now = nowMin()) => m.dated ? notStarted(m, TODAY, now) : !!m.wk && add(monOf(m.wk), 6) >= TODAY;
export const prochains = (list, TODAY, now = nowMin()) => list.filter(m => aVenir(m, TODAY, now)).sort((a, b) => rang(a).localeCompare(rang(b)));
// match en cours : coup d'envoi passé, durée prévue pas encore écoulée
export const enCours = (m, TODAY = today(), now = nowMin()) => !!m.dated && m.le === TODAY && m.t <= now && now < m.t + (m.dur || 90);
export const wkOf = s => { const d = D(s); const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day); const y = d.getUTCFullYear(); return y + '-' + pad(Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)); };
export const monOf = k => { const [y, w] = k.split('-').map(Number); const j = new Date(Date.UTC(y, 0, 4)); const day = j.getUTCDay() || 7; j.setUTCDate(j.getUTCDate() - (day - 1) + (w - 1) * 7); return S(j); };
export const normWk = s => { const m = String(s || '').match(/(\d{4})\D+(\d{1,2})/); return m ? m[1] + '-' + pad(+m[2]) : ''; };
export const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
export const JOURS_C = JOURS.map(j => j[0].toUpperCase() + j.slice(1)); // « Sam. »
export const JOURS_L = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const fd = s => { const d = D(s); return JOURS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; };
export const fdl = s => { const d = D(s); return JOURS_L[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; };
// « Samedi 16 janv. »
export const fdc = s => { const d = D(s), j = JOURS_L[d.getUTCDay()]; return j[0].toUpperCase() + j.slice(1) + ' ' + d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; };
export const fds = s => { const d = D(s); return JOURS[d.getUTCDay()] + ' ' + pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1); };
export const mn = h => { const m = String(h || '').match(/(\d{1,2})[:h](\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
// « 14:30 » -> 870 (minutes) ; « 14 » -> 840
export const mins = s => { const [h, mi] = String(s).split(':').map(Number); return h * 60 + (mi || 0); };
export const hm = t => pad(Math.floor(t / 60)) + ':' + pad(t % 60);
// Date du week-end en grand, numéro de semaine en petit : « 16-17 janv. » et « sem. 2 »
const dn = d => d === 1 ? '1er' : String(d);
export function wkLabel(k) {
  const sat = add(monOf(k), 5), a = D(sat), b = D(add(sat, 1));
  const big = a.getUTCMonth() === b.getUTCMonth() ? `${dn(a.getUTCDate())}-${dn(b.getUTCDate())} ${MOIS[a.getUTCMonth()]}` : `${dn(a.getUTCDate())} ${MOIS[a.getUTCMonth()]} – ${dn(b.getUTCDate())} ${MOIS[b.getUTCMonth()]}`;
  return { big, small: 'sem. ' + +k.slice(5), sat, sun: add(sat, 1) };
}
// « HBC CHOISY-LE-ROI » -> « HBC Choisy-le-Roi »
const SIGLES = new Set(['HB', 'HBC', 'US', 'AS', 'CA', 'ES', 'EC', 'JS', 'SCO', 'ASV', 'CSA', 'ASM', 'CHB', 'RSC', 'AC', 'ASA', 'SC', 'CS', 'N2', 'PSG', 'USM', 'CSM', 'AAS', 'ACBB', 'UMS', 'MJC']);
const PETITS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'sur', 'en', 'et', 'aux', 'au', 'sous']);
// adresses : « 56  avenue francois vincent raspail » -> « 56 Avenue François Vincent Raspail », « LE KREMLIN BICETRE » -> « Le Kremlin-Bicêtre »
const ACCENTS = { edouard: 'Édouard', francois: 'François', jaures: 'Jaurès', gery: 'Géry', allee: 'Allée', general: 'Général', marechal: 'Maréchal', republique: 'République', leon: 'Léon', emile: 'Émile', frederic: 'Frédéric', etienne: 'Étienne', gerard: 'Gérard', andre: 'André', rene: 'René', helene: 'Hélène', genevieve: 'Geneviève', eglise: 'Église', ecole: 'École', ecoles: 'Écoles', bicetre: 'Bicêtre', chennevieres: 'Chennevières', creteil: 'Créteil', ivry: 'Ivry', hay: 'Haÿ', valerie: 'Valérie', celestin: 'Célestin', aime: 'Aimé', cesaire: 'Césaire', theodore: 'Théodore', clement: 'Clément', pere: 'Père', fontenay: 'Fontenay', champigny: 'Champigny', orly: 'Orly', mande: 'Mandé', thiais: 'Thiais', cachan: 'Cachan', jeanjacques: 'Jean-Jacques', fosses: 'Fossés' };
const ABREV = { av: 'avenue', ave: 'avenue', bd: 'boulevard', bld: 'boulevard', bvd: 'boulevard', rte: 'route', pl: 'place', imp: 'impasse', ch: 'chemin', st: 'saint', ste: 'sainte' };
const mot = w => ACCENTS[w] || (w.charAt(0).toUpperCase() + w.slice(1));
export function rue(s) {
  const ws = String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().split(' ').filter(Boolean).map(w => ABREV[w] || w);
  for (let i = ws.length - 2; i >= 0; i--) if (/^sainte?$/.test(ws[i])) ws.splice(i, 2, ws[i] + '-' + ws[i + 1]);
  return ws.map((w, i) => /^\d/.test(w) ? w : (i > 0 && !/^\d/.test(ws[i - 1]) && PETITS.has(w)) ? w
    : w.split('-').map(p => p.replace(/^(l'|d')?(.+)$/, (m0, ap, r) => (ap ? (ap === "l'" ? "l'" : "d'") : '') + mot(r))).join('-')).join(' ');
}
export function ville(s) {
  const ws = String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().split(/[ -]/).filter(Boolean);
  if (!ws.length) return '';
  if ((ws[0] === 'l' || ws[0] === 'd') && ws.length > 1) ws.splice(0, 2, ws[0] + "'" + ws[1]);
  const art = /^(le|la|les)$/.test(ws[0]) && ws.length > 1 ? mot(ws.shift()) + ' ' : '';
  return art + ws.map((w, i) => i > 0 && PETITS.has(w) ? w : w.replace(/^(l'|d')?(.+)$/, (m0, ap, r) => (ap ? ap[0].toUpperCase() + "'" : '') + mot(r))).join('-');
}
export function nice(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (!s || s !== s.toUpperCase()) return s;
  const ws = s.split(' ');
  return ws.map((w, i) => {
    if (SIGLES.has(w.replace(/[.,()]/g, '')) || /^\(?\d/.test(w)) return w;
    const start = i === 0 || ws[i - 1] === '/';
    return w.toLowerCase().split('-').map((p, j) => (!(start && j === 0) && PETITS.has(p)) ? p
      : p.replace(/^(l'|d')?(.)/, (m0, ap, c) => (ap === "l'" ? "L'" : ap || '') + c.toUpperCase())).join('-');
  }).join(' ');
}

export const fh = t => Math.floor(t / 60) + 'h' + (t % 60 ? pad(t % 60) : '');

/* ---------- Rencontres ---------- */
export const us = s => /MAISONS/i.test(s || '');
export function cat(c) {
  c = (c || '').toLowerCase();
  if (/nationale 2|coupe de france/.test(c)) return 'N2';
  if (/-\s?11/.test(c)) return 'U11';
  if (/-\s?13/.test(c)) return 'U13';
  if (/-\s?15/.test(c)) return 'U15';
  if (/-\s?18/.test(c)) return 'U18';
  if (/\+16|departemental|senior/.test(c)) return 'SEN';
  return 'AUT';
}
export function enrich(m) {
  const k = cat(m.comp), home = us(m.rec), mine = home ? m.rec : m.vis, opp = home ? m.vis : m.rec;
  let team;
  if (k === 'N2') team = 'N2 (Entente)';
  // Coupes : c'est toujours l'équipe 1 de la catégorie qui joue (Gilles, 09/12/2026) ; chez les seniors, c'est la D1
  // R1 (ex-Pré-Nat) : équipe de l'Entente programmée par Saint-Maur, lue sur ffhandball.fr (m.ext)
  else if (k === 'SEN') team = /regionale 1/i.test(m.comp) ? 'Seniors R1' : /departemental 3/i.test(m.comp) ? 'Seniors D3' : 'Seniors D1';
  else team = CATS[k][0] + ' · équipe ' + ((String(mine).match(/HB\s*(\d)\s*$/) || [0, '1'])[1]);
  const t = mn(m.h), dated = !!(m.le && t != null);
  const wk = m.le ? wkOf(m.le) : normWk(m.sem);
  const pds = home && (/palais des sports/i.test(m.salle || '') || (!m.salle && !m.ext));
  const kind = /coupe/i.test(m.comp) ? 'Coupe' : /delayage/i.test(m.comp) ? 'Brassage' : 'Championnat';
  return { ...m, k, home, opp: nice(opp) || '?', salleN: nice(m.salle), villeN: nice(m.ville), team, t, dated, wk, pds, kind, dur: DUR[k] || 90 };
}
// Ajoute les matchs lus sur ffhandball.fr (data/ffhb.json) à ceux de Gesthand, sans doublon
export const withExt = (p, x) => { const have = new Set([...(p.up || []), ...(p.past || [])].map(m => m.code)), add2 = l => (l || []).filter(m => !have.has(m.code));
  return { ...p, up: [...(p.up || []), ...add2(x && x.up)], past: [...(p.past || []), ...add2(x && x.past)] }; };
export const tnOf = team => { const n = String(team).match(/équipe (\d)/); return n ? +n[1] : (/D3/.test(team) ? 2 : /R1/.test(team) ? 3 : 1); };
export const rankTeam = team => /R1/.test(team) ? 0 : /D1/.test(team) ? 1 : /D3/.test(team) ? 2 : 0;
// Palette du club, validée le 14/12/2026 : un type de rouge par catégorie (corail → lie-de-vin),
// plus clair pour l'équipe 3, plus foncé pour l'équipe 1. Seniors : D3, D1 puis R1.
const PALETTE = {
  U11: ['#feb4a1', '#f4a490', '#e69783'], U13: ['#f36e53', '#e76348', '#db583e'], U15: ['#e42b21', '#d91b14', '#ce0002'],
  U18: ['#be0e29', '#ab0221', '#97001b'], SEN: ['#82082c', '#710023', '#5e001b'], N2: ['#470c20', '#470c20', '#470c20']
};
// [fond, texte] : texte blanc pour toutes les équipes à partir des U13
export function shade(k, team) {
  if (k === 'AUT') return ['#5b6776', '#fff'];
  const n = k === 'SEN' ? rankTeam(team) + 1 : tnOf(team);
  const fond = PALETTE[k][3 - Math.min(Math.max(n, 1), 3)];
  return [fond, k === 'U11' ? '#230508' : '#fff'];
}
export const catShade = k => shade(k, k === 'SEN' ? 'Seniors D1' : k === 'N2' ? 'N2 (Entente)' : CATS[k][0] + ' · équipe 1');
// style d'une pastille ou d'un bloc d'équipe (fond, texte) ; acc : couleur d'accent (barres, points)
export const sty = s => `background:${s[0]};color:${s[1]}`;
export const acc = s => s[0];
// Adresse stable des agendas : « U11 · équipe 1 » donne toujours moins-11-ans-equipe-1
export const slug = team => team.replace(/^U(\d+)\b/, '-$1 ans').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^-/, 'moins-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const stOf = (m, past) => past ? 'done' : !m.dated ? (m.home && !m.ext ? 'todo' : 'wait') : 'done';
export const sortTeams = list => [...new Set(list.map(m => m.team))].map(team => ({ team, k: list.find(m => m.team === team).k }))
  .sort((a, b) => TEAM_CAT_ORDER.indexOf(a.k) - TEAM_CAT_ORDER.indexOf(b.k) || rankTeam(a.team) - rankTeam(b.team) || a.team.localeCompare(b.team));

/* ---------- Contrôles ---------- */
export function ruleOk(m) { if (!m.dated || !RULES[dow(m.le)]) return true; const r = RULES[dow(m.le)][m.k]; return !!r && m.t >= r[0] && m.t <= r[1]; }
export function plageOk(m) { const p = PLAGES[dow(m.le)]; if (!p) return true; return m.t >= p[0] && (m.t + m.dur <= p[1] || (dow(m.le) === 6 && LATE(m.k) && m.t === 1260)); }

/* ---------- Contraintes des entraîneurs ----------
   eviter  : ne pas programmer l'équipe à domicile en même temps que les matchs d'une autre équipe
             (avant/apres : marge en minutes ; un déplacement de l'autre équipe bloque toute la journée)
   prefere : jour et plage d'heures de début préférés pour les matchs à domicile de l'équipe */
export const CONTRAINTES = [
  { team: 'U11 · équipe 1', type: 'eviter', avec: 'N2 (Entente)', avant: 90, apres: 30, raison: "l'entraîneur des U11 éq. 1 joue en N2" },
  // avantExt / apresExt : marge autour d'un déplacement de l'autre équipe (trajet compris) ; sans elles, le déplacement bloque toute la journée
  { team: 'U13 · équipe 1', type: 'eviter', avec: 'Seniors R1', avant: 90, apres: 30, avantExt: 120, apresExt: 90, raison: "l'entraîneur des U13 éq. 1 joue en R1" },
  { team: 'U11 · équipe 3', type: 'prefere', jour: 0, de: 600, a: 660, libelle: 'dimanche matin', raison: "l'entraîneur des U11 éq. 3 préfère le dimanche matin" }
];
// Équipes dont le coach est à consulter avant de conclure (conseil de Gilles, 10/12/2026) : les coachs qui peuvent jouer en senior, par WhatsApp, et les U18 (contraintes des joueurs)
export const aContacter = m => m.k === 'U18' ? 'Coach à solliciter : il connaît les contraintes de ses joueurs (17h30 ou autre ?)'
  : (['U11 · équipe 1', 'U11 · équipe 3', 'U13 · équipe 1'].includes(m.team) ? 'Coach pouvant jouer en senior : demander son souhait par WhatsApp' : '');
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
export const hh = s => s.replace(':00', 'h').replace(':', 'h');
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

/* ---------- Différences entre deux imports ---------- */
export function diff(oldUp, newUp, oldPast, newPast) {
  const O = new Map(oldUp.map(m => [m.code, m])), items = [];
  for (const n of newUp.map(enrich)) {
    if (!n.code) continue; const o = O.get(n.code);
    const when = n.dated ? `${fds(n.le)} à ${hm(n.t)}${n.home ? ' · ' + (n.salle || 'Palais des Sports') : ''}` : '';
    const base = { k: n.k, team: n.team, opp: n.opp, home: n.home };
    if (!o) { if (n.dated) items.push({ ty: 'nouveau', ...base, txt: when }); }
    else if (!o.le && n.le) items.push({ ty: 'conclu', ...base, txt: when });
    else if (o.le && (o.le !== n.le || o.h !== n.h)) items.push({ ty: 'modif', ...base, txt: n.dated ? when + ` (avant : ${fds(o.le)} à ${o.h})` : 'date retirée, à reconclure' });
  }
  const P = new Set(oldPast.map(m => m.code)), results = [];
  if (newPast) for (const n of newPast.map(enrich)) if (n.code && !P.has(n.code) && aScore(n)) {
    const a = n.home ? n.scr : n.scv, b = n.home ? n.scv : n.scr;
    results.push({ k: n.k, team: n.team, opp: n.opp, home: n.home, txt: `${a} – ${b}` });
  }
  return { items, results };
}
export function waText(CH, url) {
  if (!CH || !CH.at) return 'Le message sera prêt après le prochain import.';
  const g = ty => CH.items.filter(x => x.ty === ty), b = a => a.map(x => `• ${x.team} ${x.home ? 'contre' : 'à'} ${x.opp} : ${x.txt}`).join('\n');
  let t = `*Calendrier ASA Handball – mise à jour du ${new Date(CH.at).toLocaleDateString('fr-FR')}*`;
  if (g('conclu').length) t += '\n\n*Nouvelles conclusions*\n' + b(g('conclu'));
  if (g('modif').length) t += '\n\n*Changements*\n' + b(g('modif'));
  if (g('nouveau').length) t += '\n\n*Nouveaux matchs*\n' + b(g('nouveau'));
  if ((CH.results || []).length) t += '\n\n*Résultats*\n' + b(CH.results);
  if (!CH.items.length && !(CH.results || []).length) t += '\n\nPas de changement depuis la dernière mise à jour.';
  return t + '\n\nCalendrier complet et agendas : ' + (url || '');
}

/* ---------- Agendas (.ics et Google) ---------- */
// Score du point de vue du club : « Victoire 38–34 »
// score connu : les deux valeurs renseignées (un match reporté peut être « passé » sans score)
export const aScore = m => String(m.scr ?? '').trim() !== '' && String(m.scv ?? '').trim() !== '';
export function resultat(m) {
  if (!aScore(m)) return '';
  const a = +(m.home ? m.scr : m.scv), b = +(m.home ? m.scv : m.scr);
  return `${a > b ? 'Victoire' : a < b ? 'Défaite' : 'Nul'} ${a}–${b}`;
}
export const evTitle = m => `${m.team} ${m.home ? 'contre' : 'à'} ${m.opp}` + (resultat(m) ? ' · ' + resultat(m) : m.dated ? '' : ' (date à confirmer)');
export const evDesc = (m, site) => `${resultat(m) ? resultat(m) + '\n' : ''}${m.home ? 'Domicile' : 'Extérieur'} · ${m.kind} · ${m.comp} · ${m.poule}\nCode rencontre : ${m.code}${site ? '\n\nCalendrier complet : ' + site : ''}`;
// L'export des rencontres passées n'a pas la salle : on la garde depuis l'ancienne liste des rencontres à venir
export function keepPlaces(oldUp, oldPast, newPast) {
  const src = new Map([...oldPast, ...oldUp].filter(m => m.code && m.salle).map(m => [m.code, m]));
  return newPast.map(m => m.salle || !src.has(m.code) ? m : { ...m, salle: src.get(m.code).salle, adr: src.get(m.code).adr, cp: src.get(m.code).cp, ville: src.get(m.code).ville });
}
// Rencontres à mettre dans les agendas : à venir et passées (les passées gardent leur score)
export function agendaList(up, past) {
  const P = new Map(past.filter(m => m.code).map(m => [m.code, m]));
  const U = up.filter(m => m.code).map(m => P.has(m.code) ? { ...m, ...P.get(m.code), salle: m.salle, adr: m.adr, cp: m.cp, ville: m.ville } : m);
  return [...U, ...[...P.values()].filter(m => !U.some(u => u.code === m.code))];
}
const ie = s => String(s || '').replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r\n?|\n/g, '\\n');
const enc = new TextEncoder();
const fold = l => { // lignes de 75 octets au plus (norme iCalendar)
  const out = []; let cur = '', n = 0;
  for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 75) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; }
  out.push(cur); return out.join('\r\n');
};
const st = d => d.replace(/-/g, '');
export function ics(list, name, stamp) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ASA Maisons-Alfort Handball//Planning//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:' + ie('ASA Handball – ' + name), 'X-WR-TIMEZONE:Europe/Paris', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Paris', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
  for (const m of list) {
    if (!m.code || !m.wk) continue;
    const sum = evTitle(m);
    L.push('BEGIN:VEVENT', 'UID:' + String(m.code).replace(/[^A-Za-z0-9-]/g, '') + '@asa-maisons-alfort-handball', 'DTSTAMP:' + stamp);
    if (m.dated) { const e = Math.min(m.t + m.dur, 1439); L.push('DTSTART;TZID=Europe/Paris:' + st(m.le) + 'T' + hm(m.t).replace(':', '') + '00', 'DTEND;TZID=Europe/Paris:' + st(m.le) + 'T' + hm(e).replace(':', '') + '00'); }
    else { const sat = add(monOf(m.wk), 5); L.push('DTSTART;VALUE=DATE:' + st(sat), 'DTEND;VALUE=DATE:' + st(add(sat, 2)), 'TRANSP:TRANSPARENT'); }
    L.push('SUMMARY:' + ie(sum), 'LOCATION:' + ie([m.salle, m.adr, m.cp, m.ville].filter(Boolean).join(', ')),
      'DESCRIPTION:' + ie(evDesc(m)), 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

/* ---------- demandes en cours : inversions, reports, Juilliottes, mairie (settings.json, clé demandes) ----------
   Une demande : { id, ty, qui, obj, codes: [codes des matchs], was: { code: état du match à la création }, env, rel, st, fin, note }.
   Sans réponse, on relance chaque semaine (procédures, 09/12/2026). Le dépôt est public : aucun nom de personne ni adresse personnelle. */
export const DEM_TY = { inversion: 'Inversion', report: 'Report', juilliottes: 'Juilliottes', mairie: 'Mairie', autre: 'Autre' };
export const DEM_ST = { attente: 'En attente', acceptee: 'Acceptée', refusee: 'Refusée', saisie: 'Saisie dans Gesthand' };
export const RELANCE = 7;
export const dernierContact = d => [d.env, d.rel].filter(Boolean).sort().pop() || '';
export const aRelancer = (d, TODAY) => d.st === 'attente' && !!dernierContact(d) && add(dernierContact(d), RELANCE) <= TODAY;
// une inversion ou un report accepté reste en cours : il reste à le saisir dans Gesthand
export const demEnCours = d => d.st === 'attente' || (d.st === 'acceptee' && (d.ty === 'inversion' || d.ty === 'report'));
// état d'un match tel que Gesthand le décrit : date et heure (ou semaine), et qui reçoit
export const etatMatch = m => !m ? '' : (m.dated ? m.le + ' ' + hm(m.t) : 'sem. ' + m.wk) + (m.home ? ' dom.' : ' ext.');
export const etatLisible = m => !m ? 'plus dans les matchs à venir' : (m.dated ? fds(m.le) + ' ' + hm(m.t) : 'semaine ' + m.wk.slice(5) + ', non fixé') + (m.home ? ', à domicile' : ', à l\'extérieur');
// matchs de la demande modifiés dans Gesthand depuis sa création (date, heure, ou inversion) : signe que la demande a abouti
export const demChange = (d, UP) => (d.codes || []).filter(c => d.was && c in d.was).map(c => ({ c, m: UP.find(m => m.code === c) || null })).filter(x => etatMatch(x.m) !== d.was[x.c]);
// démarches terminées : gardées jusqu'à la fin de la saison (31 juillet), pour le bilan
export const demGarder = (l, TODAY) => l.filter(d => demEnCours(d) || !d.fin || d.fin >= debutSaison(TODAY));

/* ---------- saisons et bilan ---------- */
// Une saison va du 1er août au 31 juillet : « 2026-2027 »
export const saisonDe = d => { const a = +d.slice(0, 4) - (+d.slice(5, 7) >= 8 ? 0 : 1); return a + '-' + (a + 1); };
export const debutSaison = d => saisonDe(d).slice(0, 4) + '-08-01';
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
    demandes: demandes.filter(d => ici(d.env)).map(d => ({ ty: d.ty, st: d.st, n: (d.codes || []).length }))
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
    return { ty, total: l.length, ok: l.filter(d => d.st === 'acceptee' || d.st === 'saisie').length, non: l.filter(d => d.st === 'refusee').length, attente: l.filter(d => d.st === 'attente').length }; }).filter(x => x.total);
  return {
    total: M.length, sansSalle: M.filter(m => !m.salle).length,
    lieux: compte(M, lieuDe),
    equipes: sortTeams(M).map(({ team }) => { const l = M.filter(m => m.team === team); return { team, total: l.length, ...compte(l, lieuDe) }; }),
    creneaux, sansHeure: M.length - heures.length,
    weekends: [...we.values()], semaine, prets: s.prets || [], demandes
  };
}

/* ---------- Vacances scolaires (zone C) et jours fériés, affichés sur le PDF du calendrier (repris du PDF de Gilles) ----------
   À compléter chaque saison : l'admin le rappelle à partir du 1er juillet (rappelConges). */
export const CONGES = [
  { du: '2026-10-17', au: '2026-11-01', m: 'Vacances de la Toussaint' },
  { du: '2026-12-19', au: '2027-01-03', m: 'Vacances de Noël' },
  { du: '2027-02-06', au: '2027-02-21', m: "Vacances d'hiver" },
  { du: '2027-04-03', au: '2027-04-18', m: 'Vacances de printemps' },
  { du: '2027-03-29', au: '2027-03-29', m: 'Lundi de Pâques' },
  { du: '2027-05-01', au: '2027-05-01', m: 'Fête du travail' },
  { du: '2027-05-06', au: '2027-05-06', m: 'Ascension' },
  { du: '2027-05-08', au: '2027-05-08', m: 'Victoire 1945' },
  { du: '2027-05-17', au: '2027-05-17', m: 'Pentecôte' }
];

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
