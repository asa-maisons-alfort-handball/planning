// Morceaux d'affichage communs au site public et à la page d'administration.
import { CAT_ORDER, rankTeam, CATS, esc, shade, sty, acc, fds, hm, stOf, add, monOf, fd, wkOf, wkLabel, dow, D, JOURS_L, MOIS, rue, ville, today, nowMin, enCours, rang, aVenir } from './model.js';

const SV = p => `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="${p}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
export const ICO = { h: SV('M2 8 8 2.5 14 8M3.5 7v6.5h9V7'), a: SV('M2 8h11M9 4l4 4-4 4'), ok: SV('M3 8.5l3.2 3L13 4.5'), l: SV('M10 3 5 8l5 5'), r: SV('M6 3l5 5-5 5') };

export const chip = (k, team) => { const s = shade(k, team); return `<span class="tm" style="${sty(s)}">${esc(team)}</span>`; };
export const ha = m => m.home ? `<span class="ha h">${ICO.h}Domicile</span>` : `<span class="ha a">${ICO.a}Extérieur</span>`;
const short = team => team.replace(' · équipe ', ' éq. ');
export const salleN2 = m => m.pds ? 'Palais des Sports' : /juilliott/i.test(m.salle || '') ? 'Gymnase des Juilliottes' : m.salleN || 'Palais des Sports';
export const place = m => m.salleN ? (m.pds ? 'Palais des Sports' : (/juilliott/i.test(m.salle || '') ? 'Gymnase des Juilliottes' : m.salleN) + (m.villeN ? ', ' + m.villeN : '')) : (m.home && !m.ext ? 'Palais des Sports' : 'salle à venir');
// Deux états pour un match pas encore fixé : « Provisoire » (domicile, le club a un créneau en tête, à valider dans Gesthand)
// et « À venir » (l'adversaire, ou Saint-Maur pour la R1, fixe la date : on attend son information)
export const HG = '<svg class="hg" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="1" width="11" height="2.2" rx="1" fill="currentColor"/><rect x="2.5" y="12.8" width="11" height="2.2" rx="1" fill="currentColor"/><path d="M4.6 3.2c0 2.8 2.6 3.6 2.6 4.8s-2.6 2-2.6 4.8M11.4 3.2c0 2.8-2.6 3.6-2.6 4.8s2.6 2 2.6 4.8" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.6 4.2h4.8c-.4 1.4-1.6 2.2-2.4 2.8-.8-.6-2-1.4-2.4-2.8z" fill="currentColor" opacity=".55"/></svg>';
const byWho = m => m.home ? 'fixée par Saint-Maur' : "fixée par l'adversaire";
const DJ = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const ours = m => m.home && !m.ext;
// Ordre des « pas encore fixés » : les provisoires dans l'ordre chronologique, puis les autres des U11 aux N2
const cmpPending = (a, b) => (b.sug ? 1 : 0) - (a.sug ? 1 : 0) || (a.sug && b.sug ? (a.sug.d + pad4(a.sug.t)).localeCompare(b.sug.d + pad4(b.sug.t)) : 0)
  || CAT_ORDER.indexOf(a.k) - CAT_ORDER.indexOf(b.k) || rankTeam(b.team) - rankTeam(a.team) || b.team.localeCompare(a.team);
const pad4 = t => String(t).padStart(4, '0');
export const sortPending = l => l.slice().sort(cmpPending);
// Liseré du Planning : un dégradé unique du rouge clair (U11 éq. 3) au rouge très foncé (N2), dans l'ordre hiérarchique des équipes
let RAMP = new Map();
export function setRamp(teams) {
  const num = t => +((t.match(/équipe (\d)/) || [])[1] || 1);
  const l = [...new Set(teams)].sort((a, b) => (CAT_ORDER.indexOf(a.k) - CAT_ORDER.indexOf(b.k)) || (a.k === 'SEN' ? rankTeam(b.team) - rankTeam(a.team) : num(b.team) - num(a.team)));
  const n = Math.max(l.length - 1, 1);
  RAMP = new Map(l.map((x, i) => [x.team, `hsl(356 ${Math.round(70 + 12 * i / n)}% ${Math.round(80 - 66 * i / n)}%)`]));
}
const barC = m => RAMP.get(m.team) || acc(shade(m.k, m.team));
const jourL = s => { const d = D(s), j = JOURS_L[d.getUTCDay()]; return j[0].toUpperCase() + j.slice(1) + ' ' + d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; };
const LIVE = '<span class="tag t-live"><i class="ld"></i>En cours</span>', LIVEQ = '<span class="sq q-live" title="En cours" aria-label="En cours"><i class="ld"></i></span>';
export function statusTag(m, past, clash) {
  if (past) return '';
  if (enCours(m)) return LIVE;
  if (clash && clash.has(m.code)) return '<span class="tag t-bad">Chevauchement</span>';
  if (!m.dated) return ours(m) ? (m.sug ? '<span class="tag t-prov">Provisoire</span>' : '<span class="tag t-todo">À fixer</span>') : `<span class="tag t-av">${HG}À venir</span>`;
  return `<span class="tag t-ok">${ICO.ok}Fixé</span>`;
}
export function score(m) {
  const a = +(m.home ? m.scr : m.scv), b = +(m.home ? m.scv : m.scr);
  const r = String(m.scr).trim() === '' ? '' : a > b ? 'v' : a < b ? 'd' : 'n';
  return { a, b, r, txt: r ? `${a}–${b}` : '' };
}

const RES = { v: 'Victoire', d: 'Défaite', n: 'Nul' };
// Résultat écrit au-dessus du score, le tout centré dans une colonne de largeur fixe
export const resHtml = sc => `<span class="wres r-${sc.r}"><span>${RES[sc.r]}</span><b>${sc.txt}</b></span>`;

/* ---------- Planning : tableau d'affichage ---------- */
function mrow(m, past, clash) {
  const s = shade(m.k, m.team), sc = past ? score(m) : null;
  const right = past ? (sc.r ? resHtml(sc) : '<span class="note">score à venir</span>') : statusTag(m, past, clash);
  const dx = `<span class="dx ${m.home ? 'h' : 'a'}">${m.home ? 'DOM' : 'EXT'}</span>`;
  const pv = !past && !m.dated && m.sug, sd = pv ? D(m.sug.d) : null;
  return `<div class="mrow s-${clash && clash.has(m.code) && !past ? 'clash' : stOf(m, past)}${m.home && m.pds ? ' pds' : ''}${pv ? ' prov' : ''}"><span class="bar" style="background:${barC(m)}"></span>
  <span class="tm2">${m.dated ? hm(m.t) : pv ? `<span class="pt">${hm(m.sug.t)}</span>` : ours(m) ? '<span class="fx">À fixer</span>' : `<span class="fxa">${HG}</span>`}</span>
  <div class="mid"><span class="vs2"><b class="mt2">${esc(short(m.team))}</b> ${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b></span><span class="meta">${dx}<span><span class="mt3">${esc(short(m.team))}</span>${past && !m.salleN && !m.home ? '' : '<span class="sep"> · </span>' + (pv ? `provisoire · ${DJ[sd.getUTCDay()]} ${sd.getUTCDate()} ${MOIS[sd.getUTCMonth()]} · Palais des Sports` : esc(m.dated || ours(m) ? place(m) : 'date à venir, ' + byWho(m)))}</span></span></div>
  <span class="rt">${dx.replace('class="dx', 'class="dxr dx')}${right}</span></div>`;
}
export function weekHead(k, cur, counts, tag = 'h2') {
  const L = wkLabel(k), c = counts || {};
  return `<${tag} class="wkh"><span class="big">${L.big}</span><small>${L.small}${k === cur ? ' · cette semaine' : ''}</small>${c.done ? `<span class="wc ok">${c.done} fixé${c.done > 1 ? 's' : ''}</span>` : ''}${c.todo ? `<span class="wc td">${c.todo} provisoire${c.todo > 1 ? 's' : ''}</span>` : ''}${c.wait ? `<span class="wc wt">${c.wait} à venir</span>` : ''}</${tag}>`;
}
export function weeksHtml(up, past, { TODAY, showPast, ind, clash }) {
  const cur = wkOf(TODAY), W = {};
  for (const m of up) { if (!showPast && m.dated && m.le < TODAY) continue; (W[m.wk] = W[m.wk] || { up: [], past: [] }).up.push(m); }
  if (showPast) for (const m of past) (W[m.wk] = W[m.wk] || { up: [], past: [] }).past.push(m);
  const ks = Object.keys(W).filter(k => k && (showPast || k >= cur)).sort();
  if (!ks.length) return '<p class="empty">Aucun match pour ce filtre.</p>';
  return ks.map(k => {
    const w = W[k], L = wkLabel(k);
    const all = [...w.past.map(m => [m, 1]), ...w.up.filter(m => !w.past.some(p => p.code && p.code === m.code)).map(m => [m, 0])];
    const c = { todo: 0, wait: 0, done: 0 }; for (const [m, p] of all) if (!p) c[stOf(m, 0)]++;
    const days = {}; for (const x of all) { const key = x[0].dated ? x[0].le : x[0].sug ? x[0].sug.d : 'z'; (days[key] = days[key] || []).push(x); }
    const bad = [L.sat, L.sun].filter(d => ind.has(d));
    // Chaque jour est un bloc repliable : sur téléphone seul le premier est ouvert, sur ordinateur tout reste ouvert
    const dots = l => l.map(([m]) => `<i style="background:${barC(m)}"></i>`).join('');
    return `<div class="week">${weekHead(k, cur, c)}
  ${bad.length ? (() => { const hm2 = all.filter(([m, p]) => !p && m.home && bad.includes(m.le)), stay = hm2.some(([m]) => m.pds), ail = [...new Set(hm2.filter(([m]) => !m.pds).map(([m]) => salleN2(m)))];
    return !stay && ail.length ? `<p class="info">Palais des Sports indisponible ${bad.map(fd).join(' et ')} (${esc(ind.get(bad[0]))}) : matchs au <b>${esc(ail.join(', ').replace('Gymnase', 'gymnase'))}</b>.</p>` : `<p class="warn">Palais des Sports indisponible ${bad.map(fd).join(' et ')} : ${esc(ind.get(bad[0]))}</p>`; })() : ''}
  ${Object.keys(days).sort().map(d => `<details class="dgrp" data-d="${d}" open><summary class="day"><span class="dl">${d === 'z' ? 'Pas encore fixés' : jourL(d)}</span><span class="dd">${dots(days[d])}<b>${days[d].length}</b></span></summary>` + (d === 'z' ? days[d].sort((a, b) => cmpPending(a[0], b[0])) : days[d].sort((a, b) => (a[0].t ?? a[0].sug?.t ?? 0) - (b[0].t ?? b[0].sug?.t ?? 0))).map(([m, p]) => mrow(m, p, clash)).join('') + '</details>').join('')}</div>`;
  }).join('');
}
// Date d'un match mis en avant : fixée, sinon créneau provisoire du club, sinon seulement le week-end
export function quand(m, TODAY = today()) {
  const d = m.dated ? m.le : m.sug ? m.sug.d : add(monOf(m.wk), 5), x = D(d), n = Math.round((x - D(TODAY)) / 864e5);
  const flou = !m.dated && !m.sug, big = flou ? wkLabel(m.wk).big : '';
  // week-end à cheval sur deux mois : la date seule, pour tenir sur une ligne
  const wk = flou ? (big.includes('–') ? big : 'week-end ' + big) : '';
  return {
    jour: flou ? wk : `${JOURS_L[x.getUTCDay()]} ${x.getUTCDate()} ${MOIS[x.getUTCMonth()]}`,
    big,
    court: flou ? 'Week-end ' + big : `${['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][x.getUTCDay()]} ${x.getUTCDate()} ${MOIS[x.getUTCMonth()]}`,
    heure: m.dated ? hm(m.t) : m.sug ? hm(m.sug.t) : '',
    etat: m.dated ? '' : m.sug ? 'horaire provisoire' : 'horaire à venir',
    cpt: flou && n <= 0 ? 'Ce week-end' : n <= 0 ? "Aujourd'hui" : n === 1 ? 'Demain' : 'J-' + n
  };
}
const lieuDe = m => m.home && (m.pds || !m.ext) ? (m.pds || m.sug ? 'Palais des Sports' : m.salleN || 'Palais des Sports') + ', Maisons-Alfort' : [m.salleN, ville(m.ville)].filter(Boolean).join(', ') || place(m);
// Ligne du bas et mention du haut d'une tuile : chacune doit tenir sur une ligne de téléphone (la tuile garde sa hauteur)
const lieuTuile = m => m.dated || m.sug ? lieuDe(m) : !m.salleN && !(m.home && !m.ext) ? 'horaire et salle à venir' : 'horaire à venir · ' + lieuDe(m);
const mention = m => !m.dated && m.sug ? 'provisoire' : m.home ? 'domicile' : 'extérieur';
export function nextCard(m, label, extra = '') {
  if (!m) return '';
  const s = shade(m.k, m.team), { jour, heure, big, cpt } = quand(m), flou = !m.dated && !m.sug;
  // Téléphone : carte blanche existante ; ordinateur : tuile aux couleurs de l'équipe, comme « Mon équipe »
  return `<div class="next" style="border-top-color:${acc(s)}"><div class="nwhen"><span>${flou ? 'week-end' : jour}</span><b>${flou ? big : heure}</b></div>
  <div class="nwhat"><span class="lbl">${esc(label || 'Prochain match')}</span><span class="nvs">${m.home ? 'contre' : 'à'} ${esc(m.opp)}</span><span class="nmeta">${chip(m.k, m.team)} ${ha(m)} <span class="note">${esc(flou ? lieuTuile(m) : !m.dated ? 'horaire provisoire' : place(m))}</span></span></div></div>
  <div class="nhero" style="${sty(s)}"><div class="nh1"><span class="lbl">${esc(label || 'Prochain match')} · ${mention(m)}</span><span class="nhd"><b>${jour}</b><span>${heure}</span></span></div>
  <div class="nh2"><span class="nhv">${m.home ? 'contre' : 'à'} ${esc(m.opp)}</span><span class="nhp"><b>${esc(m.team)}</b>${esc(lieuTuile(m))}${extra}</span></div><span class="jcount">${cpt}</span></div>
`;
}

/* ---------- Week-end : agenda par colonnes ---------- */
function pack(list) { // place les matchs simultanés côte à côte dans une colonne
  const L = list.slice().sort((a, b) => a.t - b.t), out = []; let group = [], end = -1;
  const flush = () => { const cols = []; for (const m of group) { let i = cols.findIndex(e => e <= m.t); if (i < 0) { i = cols.length; cols.push(0); } cols[i] = m.t + m.dur; m._c = i; } for (const m of group) { m._n = cols.length; out.push(m); } group = []; };
  for (const m of L) { if (m.t >= end && group.length) flush(); group.push(m); end = Math.max(end, m.t + m.dur); }
  if (group.length) flush(); return out;
}
// Bandeau d'un jour où le Palais est indisponible : affiché au-dessus des onglets des jours
export function weekendWarn(list, day, ind, label) {
  if (!ind.has(day)) return '';
  const Hh = list.filter(m => m.home), atP = Hh.some(m => m.pds), ail = [...new Set(Hh.filter(m => !m.pds).map(salleN2))];
  const d = label ? `<b>${esc(label)}</b> · ` : '';
  return !atP && ail.length ? `<p class="info wwarn">${d}Palais des Sports indisponible : les matchs ont lieu ${ail.length === 1 && /^Gymnase/.test(ail[0]) ? 'au ' + esc(ail[0]) : 'à ' + esc(ail.join(', '))} ce jour-là.</p>`
    : `<p class="warn wwarn">${d}Palais des Sports indisponible : ${esc(ind.get(day))}.</p>`;
}
export function weekendHtml(list, day, ind, PX = 64) {
  const Hh = list.filter(m => m.home), atP = Hh.some(m => m.pds), ail = [...new Set(Hh.filter(m => !m.pds).map(salleN2))], warn = '';
  if (!list.length) return warn + '<p class="empty">Aucun match ce jour-là.</p>';
  const lo = Math.floor(Math.min(...list.map(m => m.t)) / 60) * 60, hi = Math.ceil(Math.max(...list.map(m => m.t + m.dur)) / 60) * 60;
  const y = t => (t - lo) / 60 * PX;
  let grid = ''; for (let h = lo; h <= hi; h += 60) grid += `<div class="hr" style="top:${y(h)}px"><span>${h / 60}h</span></div>`;
  const lane = (ms, side) => pack(ms).map(m => { const s = shade(m.k, m.team), w = 100 / m._n;
    return `<div class="blk2${m.home ? '' : ' away'}${m.k === 'N2' ? ' n2' : ''}${m.prop ? ' prov' : ''}" style="top:${y(m.t) + 1}px;height:${m.dur / 60 * PX - 2}px;left:${m._c * w}%;width:${w}%;--bc:${acc(s)};background-color:${s[0]};color:${s[1]}${s[2] ? ';box-shadow:inset 0 0 0 2px ' + s[2] : ''}" title="${esc(hm(m.t) + (m.prop ? ' (provisoire) ' : ' ') + m.team + (m.home ? ' contre ' : ' à ') + m.opp)}">${m.home ? '' : '<span class="xb xd">EXT</span>'}${m.prop ? '<span class="pb">provisoire</span>' : ''}<b>${hm(m.t)} · ${esc(short(m.team).replace(' ans', ''))}</b><span>${m.home ? '' : '<i class="xb xm">EXT</i>à '}${esc(m.opp)}${m.home && !m.pds && atP ? ' · ' + esc(salleN2(m)) : ''}</span>${!m.home && m.villeN ? `<em class="vl">${esc(ville(m.ville) || m.villeN)}</em>` : ''}</div>`; }).join('');
  const H = list.filter(m => m.home), A = list.filter(m => !m.home);
  return warn + `<div class="cal2"><div class="lanes"><span></span><span class="ln">${ICO.h}<span class="lnt">${esc(!ail.length ? 'Palais des Sports' : !atP && ail.length === 1 ? ail[0].replace(/^Gymnase des /, 'Les ') : 'À domicile')}</span></span><span class="ln"><span class="xb xl">EXT</span>En déplacement</span></div>
  <div class="tl" style="height:${y(hi) + 8}px">${grid}<div class="lane l1">${lane(H)}</div><div class="lane l2">${lane(A)}</div></div></div>`;
}

/* ---------- Mon équipe ---------- */
const FRISE = ['#b9b9b3', '#f2a7ab', '#e5585e', '#c4161c'];
// Deux matchs du même jour à surveiller : à domicile, seulement s'ils se chevauchent (même salle, rien à faire sinon) ;
// si l'un est à l'extérieur, moins de 4 h 30 entre les débuts
export function clashes(list) {
  const d = list.filter(m => m.dated && m.t != null), out = [];
  for (let a = 0; a < d.length; a++) for (let b = a + 1; b < d.length; b++) {
    const [x, y] = [d[a], d[b]].sort((p, q) => p.t - q.t);
    if (x.team === y.team || x.le !== y.le) continue;
    if (x.home && y.home ? y.t < x.t + (x.dur || 90) : y.t - x.t < 270) out.push([x, y]);
  }
  return out;
}
export function teamHtml(teams, up, past, TODAY, links, now = nowMin()) {
  if (typeof teams === 'string') teams = [teams];
  const multi = teams.length > 1, inT = m => teams.includes(m.team);
  const mine = up.filter(inT), done = past.filter(m => inT(m) && score(m).r).sort((a, b) => (b.le + hm(b.t)).localeCompare(a.le + hm(a.t)));
  if (!mine.length && !done.length) return `<p class="empty">Aucun match pour ${multi ? 'ces équipes' : 'cette équipe'}.</p>`;
  const tc = m => multi ? chipS(m) + ' ' : '';
  const fut = mine.filter(m => !m.dated || m.le >= TODAY).sort((a, b) => rang(a).localeCompare(rang(b)));
  const nx = fut.find(m => aVenir(m, TODAY, now)), suite = fut; // la tuile met en avant le prochain match, fixé ou non ; le calendrier, lui, reprend tous les matchs à venir, une ou deux équipes
  const nx2 = multi && nx ? fut.find(m => aVenir(m, TODAY, now) && m.team !== nx.team) : null; // prochain match de l'autre équipe
  const s = nx ? shade(nx.k, nx.team) : shade((mine[0] || done[0]).k, teams[0]);
  const addr = nx ? [nx.salleN, rue(nx.adr), [nx.cp, ville(nx.ville)].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
  const nq = nx && quand(nx, TODAY);
  const cpt = nx ? `<span class="jcount">${nq.cpt}</span>` : '';
  const hero = nx ? `<span class="lbl">Prochain match · ${mention(nx)}</span>
    <h2 class="hday">${nq.jour}</h2><span class="htime">${nq.heure}</span>
    <span class="hvs">${multi ? `<span class="htm">${esc(nx.team)}</span>` : ''}${nx.home ? 'contre' : 'à'} ${esc(nx.opp)}</span><span class="hplace">${esc(lieuTuile(nx))}</span>`
    : `<span class="lbl">Prochain match</span><h2 class="hday">Aucun match à venir</h2>`;
  const puis = nx2 ? (() => { const q = quand(nx2, TODAY); return `<div class="puis"><span class="pl">Puis</span>${chipS(nx2)}<span class="pd"><b>${q.court}${q.heure ? ' ' + q.heure : ''}</b> <span class="pv">${nx2.home ? 'contre' : 'à'} ${esc(nx2.opp)}${nx2.dated ? '' : ' (' + q.etat + ')'}</span></span><span class="pj">${q.cpt}</span></div>`; })() : '';
  // lien Itinéraire pour un match à l'extérieur
  const itin = m => { const a = m.home && (m.pds || !m.ext) ? '' : [m.salleN, rue(m.adr), [m.cp, ville(m.ville)].filter(Boolean).join(' ')].filter(Boolean).join(', '); return a ? ` · <a href="${esc('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a))}" target="_blank" rel="noopener">Itinéraire</a>` : ''; };
  const cl = multi ? clashes(fut) : [], hot = new Set(cl.flat());
  const alerts = cl.map(([a, b]) => { const d = D(a.le); return `<div class="clash"><span class="ci">!</span><span class="ct"><b>Deux matchs très rapprochés, à surveiller</b><span class="cd">${['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} : ${esc(short2(a.team))} à ${hm(a.t)} et ${esc(short2(b.team))} à ${hm(b.t)}</span></span></div>`; }).join('');
  const v = done.slice(0, 4);
  const QM = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 8a4 4 0 1 1 5.5 3.7c-1 .4-1.5 1.3-1.5 2.3v.5"/><path d="M12 19v.01"/></svg>';
  const CK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
  // ordinateur : étiquette en toutes lettres ; téléphone : petit carré à symbole
  const tagOf = m => enCours(m) ? LIVE + LIVEQ : m.dated ? `<span class="tag t-ok">${ICO.ok}Fixé</span><span class="sq q-ok" title="Fixé" aria-label="Fixé">${CK}</span>`
    : m.sug ? `<span class="tag t-prov">Provisoire</span><span class="sq q-prov" title="Horaire provisoire" aria-label="Horaire provisoire">${hm(m.sug.t).replace(':00', 'h').replace(':', 'h')}</span>`
    : ours(m) ? `<span class="tag t-todo">À fixer</span><span class="sq q-todo" title="À fixer" aria-label="À fixer">${QM}</span>`
    : `<span class="tag t-av">${HG}À venir</span><span class="sq q-av" title="Date à venir, ${byWho(m)}" aria-label="Date à venir">${HG.replace('class="hg', 'class="hg hgl')}</span>`;
  return `<div class="hero" style="${sty(s)}">${hero}
   <div class="hacts">${cpt}
   ${addr && (!nx.home || (nx.ext && !nx.pds)) ? `<a class="btn hb2" href="${esc('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(addr))}" target="_blank" rel="noopener">Itinéraire</a>` : ''}</div></div>
  ${puis}<div class="dsk">${nx ? nextCard(nx, 'Prochain match', itin(nx)) : ''}${nx2 ? nextCard(nx2, 'Puis', itin(nx2)) : ''}</div>${alerts}
  ${v.length ? `<div class="resbox"><div class="sec"><h3>Derniers résultats</h3></div><div class="frise" style="--n:${v.length}">${v.slice().reverse().map((m, i, a) => { const r = score(m), c = FRISE[FRISE.length - a.length + i], d = D(m.le); return `<div class="fc" style="--c:${c}"><i></i><span class="fd">${['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}</span><div class="rc">${multi ? (sh => `<span class="tm rtm" style="${sty(sh)}">${esc(short2(m.team))}</span>`)(shade(m.k, m.team)) : ''}${resHtml(r)}<span>${esc(m.opp)}</span></div></div>`; }).join('')}</div></div>` : ''}
  <div class="upbox"><div class="sec"><h3>Calendrier</h3><span class="note">${suite.length} match${suite.length > 1 ? 's' : ''} à venir${multi ? ' · 2 équipes' : ''}</span></div>
  ${(() => { // regroupé par mois puis par week-end (numéro de semaine + filet) ; les week-ends sans match restent visibles
    const MOISL = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    if (!suite.length) return '';
    const MQ = window.matchMedia ? window.matchMedia('(max-width:699px)') : { matches: false }, pds = t => MQ.matches ? t.replace('Palais des Sports', 'PDS') : t; // abrégé sur téléphone
    const row = m => { const d = m.dated ? D(m.le) : null; return `<div class="up${hot.has(m) ? ' hot' : ''}${multi ? ' mt' : ''}${multi && m === nx ? ' nxt' : ''}">${!d && m.sug ? (x => `<div class="ud uw ud-prov"><span>${DJ[x.getUTCDay()]}</span><b>${String(x.getUTCDate()).padStart(2, '0')}</b></div>`)(D(m.sug.d)) : d ? `<div class="ud"><span>${['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][d.getUTCDay()]}</span><b>${String(d.getUTCDate()).padStart(2, '0')}</b></div>` : (() => { const L = wkLabel(m.wk), sp = L.big.indexOf(' '); return `<div class="ud uw"><b>${esc(L.big.slice(0, sp))}</b><span>week-end</span></div>`; })()}
   <div class="mid"><span class="vs2">${tc(m)}${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b></span><span class="meta"><span class="dx ${m.home ? 'h' : 'a'}">${m.home ? 'DOM' : 'EXT'}</span><span class="mt2t">${m.dated ? hm(m.t) + ' · ' + esc(pds(place(m))) : m.sug ? `<i class="pt">${hm(m.sug.t)} provisoire</i> · ${pds('Palais des Sports')}` : ours(m) ? '<i>non défini</i>' : `<i>date à venir, ${byWho(m)}</i>`}</span></span></div>${tagOf(m)}</div>`; };
    const byWk = new Map(); for (const m of suite) { if (!byWk.has(m.wk)) byWk.set(m.wk, []); byWk.get(m.wk).push(m); } for (const l of byWk.values()) l.sort((a, b) => { const x = a.dated ? a.le + hm(a.t) : a.sug ? a.sug.d + hm(a.sug.t) : '~', y = b.dated ? b.le + hm(b.t) : b.sug ? b.sug.d + hm(b.sug.t) : '~'; return x < y ? -1 : x > y ? 1 : 0; });
    const ks = [...byWk.keys()].sort(), last = ks[ks.length - 1], wks = [];
    for (let k = ks[0], i = 0; k <= last && i < 60; k = wkOf(add(monOf(k), 7)), i++) wks.push(k);
    const grp = []; for (const k of wks) { const mo = add(monOf(k), 5).slice(0, 7); if (!grp.length || grp[grp.length - 1][0] !== mo) grp.push([mo, []]); grp[grp.length - 1][1].push(k); }
    return grp.map(([mo, kk]) => { const n = kk.reduce((t, k) => t + (byWk.get(k) || []).length, 0);
      return `<div class="mois"><span class="mn">${MOISL[+mo.slice(5, 7) - 1]}</span><span class="mc">${n ? n + ' match' + (n > 1 ? 's' : '') : 'pas de match'}</span><i></i></div>`
        + kk.map(k => { const ms = byWk.get(k); return `<div class="wkg${ms ? '' : ' e'}"><div class="wn" title="Semaine ${+k.slice(5)}"><b>${+k.slice(5)}</b><i></i></div><div class="wl">${ms ? ms.map(row).join('') : `<div class="we"><b>${esc(wkLabel(k).big)}</b><span class="sep">·</span><i>pas de match</i></div>`}</div></div>`; }).join(''); }).join('');
  })() || '<p class="empty">Aucun match à venir.</p>'}</div>`;
}
const short2 = t => t.replace(' · équipe ', ' · ').replace(' (Entente)', '').replace(/^Seniors /, '');
const chipS = m => { const sh = shade(m.k, m.team); return `<span class="tm" style="${sty(sh)}">${esc(short2(m.team))}</span>`; };

export function legendHtml(up) {
  const cs = Object.keys(CATS).filter(k => k !== 'AUT' && up.some(m => m.k === k));
  return `<div class="lgpair"><div class="lgrow"><b class="lgt">Lieu</b><span><span class="dx h">DOM</span> à domicile</span><span><span class="dx a">EXT</span> à l'extérieur</span></div><div class="lgrow"><b class="lgt">Date</b><span><i class="sw o"></i>date fixée</span><span><i class="sw t"></i><b>provisoire</b> : horaire prévu par le club, pas encore validé</span></div><div class="lgrow"><b class="lgt"></b><span><i class="sw w"></i><b>à venir</b> : date fixée par l'adversaire</span></div></div>`
    + `<div class="lgrow lgteams"><b class="lgt">Équipes</b>` + cs.map(k => { const tn = [...new Set(up.filter(m => m.k === k).map(m => m.team))].sort();
      return `<span><b>${CATS[k][0]}</b>${tn.map(t => `<i class="sw" style="${k === 'U11' ? `background:transparent;border:2px solid ${acc(shade(k, t))}` : `background:${acc(shade(k, t))}`}" title="${esc(t)}"></i>`).join('')}</span>`; }).join('') + `</div>`;
}
