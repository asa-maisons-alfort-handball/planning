// Morceaux d'affichage du site public (haut de page, tuile unique, titres, listes) et quelques pastilles partagées avec l'admin (chip, ICO).
import { pictoSvg, CAT_ORDER, TEAM_CAT_ORDER, CATS, sortTeams, rankTeam, esc, nomCourt, shade, sty, acc, hm, stOf, add, monOf, fd, wkOf, wkLabel, D, JOURS, JOURS_L, MOIS, maj, fdc, rue, ville, nowMin, enCours, rang, aScore, quandTxt, ENCHAINEMENT, prochainsFixes } from './model.js';

const SV = p => `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="${p}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
export const ICO = { ok: SV('M3 8.5l3.2 3L13 4.5'), l: SV('M10 3 5 8l5 5'), r: SV('M6 3l5 5-5 5') };

export const chip = (k, team, texte = team) => { const s = shade(k, team); return `<span class="tm" style="${sty(s)}">${esc(texte)}</span>`; };

/* ---------- dessins au trait du site public ---------- */
const TRAIT = (p, t, e = 2) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const PLOT = '<path d="M10.2 3h3.6L18 21H6z"/><path d="M3 21h18"/>', COUPE = '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.5 5M17 6h3c0 3-1 5-3.5 5M12 15v4M8 20h8"/>';
const CAL = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>';
export const PIC = {
  plot: TRAIT(PLOT, 24, 1.4), coupe: TRAIT(COUPE, 20), cal: TRAIT(CAL, 18), bas: t => TRAIT('<path d="M6 9l6 6 6-6"/>', t), gauche: TRAIT('<path d="M15 5l-7 7 7 7"/>', 18), droite: TRAIT('<path d="M9 5l7 7-7 7"/>', 18),
  loupe: TRAIT('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', 20),
  filtre: TRAIT('<path d="M4 6h16M7 12h10M10 18h4"/>', 18), cloche: TRAIT('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/>', 18), partage: TRAIT('<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M8.2 10.8l6.6-3.6M8.2 13.2l6.6 3.6"/>', 18),
  passe: TRAIT('<path d="M4 5v5h5M4.6 10A8.5 8.5 0 1 1 3.5 13M12 8v5l3 2"/>', 20), info: TRAIT('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>', 20), croix: TRAIT('<path d="M6 6l12 12M18 6L6 18"/>', 18), copie: TRAIT('<rect x="9" y="9" width="11" height="11" rx="1"/><path d="M5 15V5h10"/>', 20), coche: TRAIT('<path d="M5 12l5 5L20 7"/>', 16, 3)
};

/* ---------- lieux et statuts ---------- */
export const salleN2 = m => m.pds ? 'Palais des Sports' : /juilliott/i.test(m.salle || '') ? 'Gymnase des Juilliottes' : m.salleN || 'Palais des Sports';
export const place = m => m.salleN ? (m.pds ? 'Palais des Sports' : (/juilliott/i.test(m.salle || '') ? 'Gymnase des Juilliottes' : m.salleN) + (m.villeN ? ', ' + m.villeN : '')) : (m.home && !m.ext ? 'Palais des Sports' : 'salle à venir');
const ours = m => m.home && !m.ext;
// Nom de salle saisi tout en minuscules dans Gesthand : majuscules remises
export const nomSalle = m => m.salleN && m.salleN === m.salleN.toLowerCase() ? rue(m.salleN) : m.salleN;
const lieuDe = m => ours(m) || (m.home && m.pds) ? salleN2(m) : [nomSalle(m), ville(m.ville)].filter(Boolean).join(', ') || 'salle à venir';
// Adresse d'un match hors du Palais (lien Itinéraire) ; vide au Palais
export const adresseExt = m => m.home && (m.pds || !m.ext) ? '' : [m.salleN, rue(m.adr), [m.cp, ville(m.ville)].filter(Boolean).join(' ')].filter(Boolean).join(', ');
export function score(m) {
  const a = +(m.home ? m.scr : m.scv), b = +(m.home ? m.scv : m.scr);
  const r = !aScore(m) ? '' : a > b ? 'v' : a < b ? 'd' : 'n';
  return { a, b, r, txt: r ? `${a}–${b}` : '' };
}
export const RES = { v: 'victoire', d: 'défaite', n: 'nul' };
const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
export const nbMatchs = n => pl(n, 'match');
const court = t => nomCourt(t, { seniors: false });

/* ---------- haut de page : le même sur toutes les pages (bandeau, puis bande en onglets) ---------- */
// c : couleurs { fond, encre } ; titre et dessin : HTML ; sous : texte
export const bandeauHtml = ({ titre, sous, dessin, c }) => `<div class="bandeau" style="background:${c.fond};color:${c.encre}">${dessin}<h1>${titre}</h1><p>${esc(sous)}</p></div>`;
// Titre de la page d'une ou deux équipes : le nom ouvre le choix des équipes
/* ---------- « Ce qui a changé » : volet derrière la date de mise à jour ---------- */
export const TY_CHANGEMENT = { nouveau: 'Nouveau match', conclu: 'Date fixée', modif: 'Changement', retrait: 'Date retirée' };
function detailChangement(e) {
  const a = e.avant;
  if (e.ty === 'retrait') return a ? `était prévu le ${quandTxt(a)}` : '';
  if (e.ty !== 'modif' || !a) return quandTxt(e);
  if (a.le !== e.le || a.h !== e.h) return `${quandTxt(e)}, au lieu du ${quandTxt(a)}`;
  return `${quandTxt(e)}, ${a.home !== e.home ? (e.home ? 'à domicile' : 'à l\'extérieur') : 'nouvelle salle'}`;
}
export function changementsHtml(groupes) {
  const ligne = e => `<a class="chl" href="#match=${encodeURIComponent(e.code)}"><b style="${sty(shade(e.k, e.team))}">${esc(court(e.team))}</b><span>${e.home ? 'contre' : 'à'} ${esc(e.opp)}<small>${TY_CHANGEMENT[e.ty] || TY_CHANGEMENT.modif} : ${esc(detailChangement(e))}</small></span>${pictoSvg(e.home, 22)}</a>`;
  return `<div class="poignee"></div><div class="feuille-t"><h2>Ce qui a changé</h2><span>matchs à venir</span></div>`
    + groupes.map(g => { const d = D(g.jour); return `<div class="chj"><div><b>${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}</b><span>${g.evts.length} match${g.evts.length > 1 ? 's' : ''}</span></div>${g.evts.map(ligne).join('')}</div>`; }).join('');
}
export const titreEquipes = (teams, { cats, ouvert }) => `<button type="button" class="eqnom" data-menu aria-haspopup="dialog" aria-expanded="${!!ouvert}" aria-controls="eqmenu">${teams.length > 1 ? teams.map(t => `<i style="background:${acc(shade(cats[t] || 'AUT', t))}"></i>${esc(court(t))}`).join('<em>+</em>') : esc(court(teams[0]))}${PIC.bas(28)}</button>`;
const dans = n => n <= 0 ? 'aujourd\'hui' : n === 1 ? 'demain' : `dans ${n} jours`;
// « 1re de sa poule · match dans 17 jours », « 12 matchs à venir · prochain dans 17 jours »
export function sousTitreEquipes(teams, { nx, n, rang: r, TODAY }) {
  const q = nx ? dans(Math.round((D(nx.le) - D(TODAY)) / 864e5)) : '';
  return teams.length > 1 ? [pl(n, 'match') + ' à venir', q && 'prochain ' + q].filter(Boolean).join(' · ')
    : [r ? `${r === 1 ? '1re' : r + 'e'} de sa poule` : '', q ? 'match ' + q : 'aucun match fixé'].filter(Boolean).join(' · ');
}

/* ---------- titres, grilles ---------- */
export const titre = (t, droite = '', fort = false) => `<h2 class="titre"><span>${t}</span>${droite ? `<small${fort ? ' class="fort"' : ''}>${droite}</small>` : ''}</h2>`;
const sousTitre = (t, droite) => `<h3 class="jourt"><span>${t}</span><small>${droite}</small></h3>`;
export const bloc = (t, contenu, droite = '', cls = '') => `<section class="bloc${cls ? ' ' + cls : ''}">${titre(t, droite)}${contenu}</section>`;
export const grille = (html, cls = '') => `<div class="grille${cls ? ' ' + cls : ''}">${html}</div>`;
export const rien = t => `<p class="rien">${t}</p>`;

/* ---------- la tuile unique ---------- */
// Carré à gauche (jour, chiffre en gros, équipe), texte au centre, bande à droite. `prov` : carré blanc entouré d'un ruban à la couleur de l'équipe.
// couleurs : [fond, texte] ; haut, gros, bas, sous, note : texte ; corps, picto : HTML ; bande : classe de la bande de droite
export function tuile({ couleurs, haut = '', gros = '', bas = '', corps, sous = '', note = '', bande = '', picto = '', prov = false, joue = false, flou = false, grand = false, href = '', cls = '' }) {
  const carre = `<span class="tuile-h">${esc(haut)}</span><b>${esc(gros)}</b><span class="tuile-e${bas.length > 8 ? ' long' : ''}">${esc(bas)}</span>`;
  const c = ['tuile', grand && 'grand', prov && 'prov', joue && 'joue', flou && 'flou', cls].filter(Boolean).join(' ');
  return `<${href ? `a href="${esc(href)}"` : 'div'} class="${c}"><span class="tuile-c" style="${prov || joue ? '--c:' + couleurs[0] : sty(couleurs)}">${prov ? `<span class="tuile-r">${carre}</span>` : carre}</span>
  <span class="tuile-t"><span class="tuile-n">${corps}</span>${sous ? `<small>${sous}</small>` : ''}${note}</span>${picto ? `<span class="tuile-b ${bande}">${picto}</span>` : ''}</${href ? 'a' : 'div'}>`;
}
const jourC = d => { const x = D(d); return `${JOURS[x.getUTCDay()]} ${x.getUTCDate()}`; };
// « w.-e. 9-10 » : samedi et dimanche de la semaine d'un match sans date
const weC = k => { const L = wkLabel(k); return `w.-e. ${D(L.sat).getUTCDate()}-${D(L.sun).getUTCDate()}`; };
export const lieuPic = (home, t = 24) => `<span role="img" aria-label="${home ? 'Domicile' : 'Extérieur'}" title="${home ? 'Domicile' : 'Extérieur'}">${pictoSvg(home, t)}</span>`;
export function tuileMatch(m, { past = false, grand = false } = {}) {
  const sc = past || aScore(m) ? score(m) : { r: '' }, sug = !m.dated && !sc.r ? m.sug : null, d = sug ? sug.d : m.le, t = sug ? sug.t : m.t;
  const flou = !sc.r && t == null;
  return tuile({
    couleurs: shade(m.k, m.team), joue: !!sc.r || past, grand, prov: !m.dated && !sc.r, flou, href: m.code ? '#match=' + encodeURIComponent(m.code) : '',
    haut: d ? (sc.r || past ? `${D(d).getUTCDate()} ${MOIS[D(d).getUTCMonth()]}` : jourC(d) + (grand ? ' ' + MOIS[D(d).getUTCMonth()] : '')) : weC(m.wk), gros: sc.r ? `${sc.a}-${sc.b}` : t != null ? hm(t) : d ? 'sans heure' : 'sans date', bas: court(m.team),
    corps: `${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b>`,
    sous: sc.r ? `<b class="r-${sc.r}">${RES[sc.r]}</b>` : flou ? (ours(m) ? 'date et horaire à fixer' : 'date fixée par ' + (m.home ? 'Saint-Maur' : 'l\'adversaire')) : esc(lieuDe(m)),
    note: sug ? '<small class="tuile-p">date et heure provisoires</small>' : past && !sc.r ? '<small>score à venir</small>' : enCours(m) ? '<small class="tuile-v"><i></i>en cours</small>' : '',
    bande: m.home ? 'dom' : 'ext', picto: lieuPic(m.home, grand ? 30 : 24)
  });
}

/* ---------- ordre des matchs ---------- */
// « Pas encore fixés » : les provisoires dans l'ordre chronologique, puis les autres des U11 aux N2
const cmpPending = (a, b) => (b.sug ? 1 : 0) - (a.sug ? 1 : 0) || (a.sug && b.sug ? (a.sug.d + hm(a.sug.t)).localeCompare(b.sug.d + hm(b.sug.t)) : 0)
  || CAT_ORDER.indexOf(a.k) - CAT_ORDER.indexOf(b.k) || rankTeam(b.team) - rankTeam(a.team) || b.team.localeCompare(a.team);
export const sortPending = l => l.slice().sort(cmpPending);
const jourDe = m => m.le || (m.sug ? m.sug.d : ''), heureDe = m => m.t ?? (m.sug ? m.sug.t : 0);

/* ---------- Palais indisponible : une information par week-end ---------- */
export function palaisHtml(wk, matchs, ind) {
  const L = wkLabel(wk), bad = [L.sat, L.sun].filter(d => ind.has(d)); if (!bad.length) return '';
  const h = matchs.filter(m => m.home && bad.includes(m.le)), ail = [...new Set(h.filter(m => !m.pds).map(salleN2))];
  const jours = bad.length > 1 ? `${JOURS[6]} ${D(L.sat).getUTCDate()} et ${fd(L.sun)}` : fd(bad[0]), motif = esc(ind.get(bad[0]));
  return !h.some(m => m.pds) && ail.length ? `<p class="info">Palais des Sports indisponible ${jours} (${motif}) : matchs au <b>${esc(ail.join(', ').replace('Gymnase', 'gymnase'))}</b>.</p>`
    : `<p class="warn">Palais des Sports indisponible ${jours} : ${motif}.</p>`;
}

/* ---------- Calendrier : un titre par week-end, un sous-titre par jour ---------- */
export function weeksHtml(up, past, { TODAY, showPast, ind, tous = up }) {
  const cur = wkOf(TODAY), W = {}, sem = k => (W[k] = W[k] || { up: [], past: [] });
  for (const m of up) if (showPast || !m.dated || m.le >= TODAY) sem(m.wk).up.push(m);
  if (showPast) for (const m of past) sem(m.wk).past.push(m);
  const ks = Object.keys(W).filter(k => k && (showPast || k >= cur)).sort();
  if (!ks.length) return rien('Aucun match pour ce filtre.');
  return ks.map(k => {
    const w = W[k], all = [...w.past.map(m => [m, true]), ...w.up.filter(m => !w.past.some(p => p.code && p.code === m.code)).map(m => [m, false])];
    const n = { joue: 0, done: 0, todo: 0, wait: 0 }; for (const [m, p] of all) n[p ? 'joue' : stOf(m, 0)]++;
    const droite = [n.joue && pl(n.joue, 'joué'), n.done && pl(n.done, 'fixé'), n.todo && pl(n.todo, 'provisoire'), n.wait && n.wait + ' sans date'].filter(Boolean).join(' · ');
    const jours = {}; for (const x of all) { const d = jourDe(x[0]) || 'z'; (jours[d] = jours[d] || []).push(x); }
    return `<section class="bloc week">${titre(esc(wkLabel(k).big), droite)}${palaisHtml(k, tous.filter(m => m.wk === k), ind)}${Object.keys(jours).sort().map(d => {
      const l = jours[d].sort((a, b) => d === 'z' ? cmpPending(a[0], b[0]) : heureDe(a[0]) - heureDe(b[0]));
      return `<div class="jour">${sousTitre(d === 'z' ? 'Sans date' : `${maj(JOURS_L[D(d).getUTCDay()])} ${D(d).getUTCDate()}`, nbMatchs(l.length))}${grille(l.map(([m, p]) => tuileMatch(m, { past: p })).join(''))}</div>`;
    }).join('')}</section>`;
  }).join('');
}
export function legendHtml(up) {
  const cs = TEAM_CAT_ORDER.filter(k => k !== 'AUT' && up.some(m => m.k === k));
  return `<p><span class="lg-c dom">${pictoSvg(true, 18)}</span>à domicile<span class="lg-c ext">${pictoSvg(false, 18)}</span>à l'extérieur</p>
  <p><span class="lg-c plein"></span>date fixée<span class="lg-c ruban"></span>provisoire, ou sans date</p>
  <p>${cs.map(k => `<b>${esc(nomCourt(CATS[k][0]))}</b>${sortTeams(up.filter(m => m.k === k)).map(t => `<i style="background:${acc(shade(k, t.team))}" title="${esc(t.team)}"></i>`).join('')}`).join('')}</p>`;
}

/* ---------- Week-end : jour par jour, domicile puis déplacements ---------- */
export function weekendHtml(list, jour) {
  const col = home => { const l = list.filter(m => m.home === home).sort((a, b) => heureDe(a) - heureDe(b));
    return `<div class="cote${l.length ? '' : ' vide'}"><h3 class="cotet ${home ? 'dom' : 'ext'}">${pictoSvg(home, 20)}${home ? 'À domicile' : 'En déplacement'}</h3>${l.map(m => tuileMatch(m)).join('') || rien('Aucun match')}</div>`; };
  return bloc(esc(fdc(jour)), list.length ? `<div class="cotes">${col(true)}${col(false)}</div>` : '', list.length ? nbMatchs(list.length) : 'aucun match');
}
export const weekendResteHtml = l => l.length ? bloc('Pas encore fixé' + (l.length > 1 ? 's' : ''), grille(l.map(m => tuileMatch(m)).join('')), nbMatchs(l.length)) : '';

/* ---------- Mon équipe, Matchs ---------- */
// Deux matchs d'équipes différentes le même jour, à surveiller (décidé le 20/12/2026) : le second commence avant la fin estimée du
// premier (coup d'envoi + durée de la catégorie) plus une marge, `ENCHAINEMENT` (reglages.js) : 30 min si le premier est à domicile,
// 1 h 30 s'il est à l'extérieur. Même heure : toujours signalé. Les matchs sans date ni heure ne comptent pas.
export function clashes(list) {
  const d = list.filter(m => m.dated && m.t != null), out = [];
  for (let a = 0; a < d.length; a++) for (let b = a + 1; b < d.length; b++) {
    const [x, y] = [d[a], d[b]].sort((p, q) => p.t - q.t);
    if (x.team === y.team || x.le !== y.le) continue;
    if (y.t < x.t + (x.dur || 90) + (x.home ? ENCHAINEMENT.dom : ENCHAINEMENT.ext)) out.push([x, y]);
  }
  return out;
}
export const matchsAVenir = (teams, up, TODAY) => up.filter(m => teams.includes(m.team) && (!m.dated || m.le >= TODAY)).sort((a, b) => rang(a).localeCompare(rang(b)));
// Prochain match fixé des équipes suivies
export const prochainEq = (teams, up, TODAY, now = nowMin()) => prochainsFixes(up.filter(m => teams.includes(m.team)), TODAY, now)[0];
// « Pas de match les 6-7, 13-14 et 20-21 févr. » : le mois n'est écrit qu'une fois quand il ne change pas
export function sansMatch(ks) {
  const l = ks.map(k => wkLabel(k).big), mois = s => s.includes('–') ? '' : s.slice(s.indexOf(' ') + 1);
  const t = l.map((s, i) => mois(s) && l[i + 1] && mois(s) === mois(l[i + 1]) ? s.slice(0, s.indexOf(' ')) : s);
  return 'Pas de match les ' + (t.length > 1 ? t.slice(0, -1).join(', ') + ' et ' : '') + t[t.length - 1];
}
export function joues(teams, past) { return past.filter(m => teams.includes(m.team) && score(m).r).sort((a, b) => (b.le + hm(b.t || 0)).localeCompare(a.le + hm(a.t || 0))); }
// Cinq derniers résultats ; les autres matchs joués se déplient dessous
export function resultatsEq(done, cls = '') {
  if (!done.length) return '';
  const n = r => done.filter(m => score(m).r === r).length, reste = done.slice(5), g = l => grille(l.map(m => tuileMatch(m, { past: true })).join(''), cls);
  return bloc('Derniers résultats', g(done.slice(0, 5)) + (reste.length ? `<details class="suite"><summary>Tous les matchs joués : ${done.length} matchs, ${pl(n('v'), 'victoire')}, ${n('n')} nul${n('n') > 1 ? 's' : ''}, ${pl(n('d'), 'défaite')}</summary>${g(reste)}</details>` : ''), '', 'large');
}
export function teamHtml(teams, up, past, TODAY) {
  const multi = teams.length > 1, fut = matchsAVenir(teams, up, TODAY), done = joues(teams, past);
  if (!fut.length && !done.length) return rien(`Aucun match pour ${multi ? 'ces équipes' : 'cette équipe'}.`);
  const par = new Map(); for (const m of fut) par.set(m.wk, [...(par.get(m.wk) || []), m]);
  const ks = [...par.keys()].sort(), out = []; let vides = [];
  const vider = () => { if (vides.length) out.push(`<p class="rien large">${esc(sansMatch(vides))}</p>`); vides = []; };
  for (let k = ks[0], i = 0; ks.length && k <= ks[ks.length - 1] && i < 60; k = wkOf(add(monOf(k), 7)), i++) {
    const l = par.get(k); if (!l) { vides.push(k); continue; }
    vider();
    l.sort((a, b) => (jourDe(a) || '9').localeCompare(jourDe(b) || '9') || heureDe(a) - heureDe(b));
    const js = l.map(jourDe).filter(Boolean), meme = new Set(js).size < js.length, serre = multi ? clashes(l) : [];
    out.push(`<section class="bloc large">${titre(esc(wkLabel(k).big), multi || l.length > 1 ? nbMatchs(l.length) + (meme ? ' · même jour' : '') : '', l.length > 1)}${serre.map(([a, b]) => `<p class="serre"><b>Enchaînement serré ${esc(fd(a.le))} :</b> ${esc(court(a.team))} à ${hm(a.t)} et ${esc(court(b.team))} à ${hm(b.t)}</p>`).join('')}${grille(l.map(m => tuileMatch(m)).join(''))}</section>`);
  }
  return (out.join('') || rien('Aucun match à venir.')) + resultatsEq(done);
}

/* ---------- Classement de la poule (data/classements.json, lu sur ffhandball.fr) ---------- */
// « DEPARTEMENTALE 3 POULE B » -> « Départementale 3 poule B » (lettres de poule et numéros gardés)
export const pouleTxt = p => String(p).toLowerCase().replace(/departementale/, 'départementale').replace(/regionale/, 'régionale').replace(/\br(\d)m\b/, 'R$1M').replace(/\b([a-z])\b/g, c => c.toUpperCase()).replace(/^./, c => c.toUpperCase());
// L'Entente avec Saint-Maur porte un nom trop long sur le site de la fédération : le même nom court partout (décidé le 23/12/2026)
const nomClassement = r => r.nous && /(ST|SAINT)-MAUR/i.test(r.e) ? 'ENT. MAISONS-ALFORT STELLA' : r.e;
const releve = C => { const d = C && C.at ? new Date(C.at) : null; return d && !isNaN(d) ? d : null; };
export const dateReleve = C => { const d = releve(C); return d ? `${d.getDate()} ${MOIS[d.getMonth()]}` : ''; };
export function classementHtml(team, k, C) {
  const nom = esc(court(team));
  if (!C || !C.rows || !C.rows.length) return bloc(nom, rien('Classement pas encore disponible pour cette équipe.'));
  const s = shade(k, team), d = releve(C);
  // Lecture ratée à la dernière publication (`panne`) : classement figé, bandeau d'explication
  const panne = C.panne ? `<p class="info">Le site de la fédération est momentanément indisponible. Ce classement est figé${d ? ' au ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : ''} et se mettra à jour tout seul dès que possible.</p>` : '';
  return bloc(nom, `${panne}<ol class="cla">${C.rows.map(r => `<li${r.nous ? ` class="nous" style="--c:${s[0]};--t:${s[1]}"` : ''}><b class="cla-p">${r.p}</b><span class="cla-e"><b>${esc(nomClassement(r))}</b><small>${r.g} V · ${r.n} N · ${r.d} D · diff. ${r.diff > 0 ? '+' : ''}${r.diff}</small></span><span class="cla-n"><b>${r.pts}</b><small>pts</small></span></li>`).join('')}</ol>`, C.poule ? esc(pouleTxt(C.poule)) : '');
}
export function sourceClassement(liste) {
  const l = liste.filter(C => C && C.rows && C.rows.length); if (!l.length) return '';
  return `<p class="petit">Source : ${l.map((C, i) => `<a href="${esc(C.url)}" target="_blank" rel="noopener">${i ? 'seconde poule' : 'site de la fédération'}</a>`).join(' et ')}${dateReleve(l[0]) ? ', relevé le ' + dateReleve(l[0]).replace('.', '') : ''}. Victoire 3 points, nul 2, défaite 1.</p>`;
}
