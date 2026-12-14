import { prochains, enCours, analyse, CATS, CAT_ORDER, rankTeam, acc, esc, withExt, enrich, today, wkOf, wkLabel, stOf, slug, sortTeams, fds, hm, D, JOURS_L, MOIS, shade, catShade } from './model.js';
import { weekendWarn, sortPending, chip, weeksHtml, legendHtml, nextCard, quand, weekendHtml, teamHtml, statusTag, ICO } from './ui.js';

const $ = s => document.querySelector(s);
const TODAY = today(), CUR = wkOf(TODAY);
let UP = [], PAST = [], IND = new Map(), META = {}, GCAL = {};
const store = { get(k) { try { return JSON.parse(localStorage.getItem('asa-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('asa-' + k, JSON.stringify(v)); } catch { } } };
const F = Object.assign({ cat: 'ALL', team: 'ALL', loc: 'ALL', st: 'ALL', past: false }, store.get('filtres') || {});
const W = { wk: null, day: null };
const MOB = window.matchMedia('(max-width:699px)');
// Mes équipes : deux au plus, retenues sur l'appareil (ancien réglage à une équipe repris)
let MY = (() => { const v = store.get('equipes'); if (Array.isArray(v)) return v.slice(0, 2); const o = store.get('equipe'); return o ? [o] : []; })();
const saveMy = () => store.set('equipes', MY);

/* ---------- liens d'agenda ---------- */
function links(s) {
  const https = new URL('ics/' + s + '.ics', location.href).href, webcal = https.replace(/^https?:/, 'webcal:');
  const google = GCAL[s] ? 'https://calendar.google.com/calendar/u/0?cid=' + encodeURIComponent(btoa(GCAL[s])) : 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(webcal);
  return { https, webcal, google };
}

/* ---------- en-tête ---------- */
function head() {
  const L = wkLabel(CUR), we = UP.filter(m => m.dated && (m.le === L.sat || m.le === L.sun));
  const fut = UP.filter(m => !m.dated || m.le >= TODAY);
  $('#wkline').textContent = `Ce week-end : ${L.big} (${L.small})`;
  $('#figs').innerHTML = `<div class="fig1"><b class="red">${we.length}</b><span>matchs ce week-end<br class="dbr"> dont ${we.filter(m => m.home).length} à domicile</span></div>
  <div class="fig1"><b>${fut.filter(m => m.dated).length}</b><span>matchs à venir<br class="dbr"> avec date et horaire</span></div>
  <div class="fig1"><b>${fut.filter(m => !m.dated).length}</b><span>matchs<br class="dbr"> pas encore fixés</span></div>`;
  // Bandeau de mise à jour : « aujourd'hui à 10:36 », « hier à 18:12 », sinon « le 30 novembre à 09:05 »
  if (META.importedAt) {
    const d = new Date(META.importedAt), now = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
    const n = Math.round((day(now) - day(d)) / 864e5), h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const quand = n <= 0 ? `aujourd'hui à ${h}` : n === 1 ? `hier à ${h}` : `le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) })} à ${h}`;
    const court = n <= 0 ? `maj ${h}` : n === 1 ? `maj hier ${h}` : 'maj ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    $('#freshTxt').innerHTML = `<span class="lg">Mis à jour ${quand}</span><span class="sh">${court}</span>`;
    $('#fresh').classList.toggle('old', n > 1); $('#fresh').hidden = false;
    // ordinateur : la même mention, à côté du titre
    $('#fresh2').innerHTML = `<span class="fdot"></span>Mis à jour ${quand}`;
    $('#fresh2').classList.toggle('old', n > 1); $('#fresh2').hidden = false;
  }
}

/* ---------- Planning ---------- */
const okf = (m, past) => (F.cat === 'ALL' || m.k === F.cat) && (F.team === 'ALL' || m.team === F.team)
  && (F.loc === 'ALL' || (F.loc === 'H') === m.home) && (F.st === 'ALL' || stOf(m, past) === F.st);
function bars() {
  const ks = ['ALL', ...Object.keys(CATS).filter(k => UP.some(m => m.k === k))];
  $('#catBar').innerHTML = ks.map(k => `<button class="chip" data-c="${k}" aria-pressed="${F.cat === k}">${k === 'ALL' ? 'Toutes' : `<i class="sw" style="background:${acc(catShade(k))}"></i>${CATS[k][0]}`}</button>`).join('');
  const teams = sortTeams(UP.filter(m => F.cat === 'ALL' || m.k === F.cat));
  if (F.team !== 'ALL' && !teams.some(t => t.team === F.team)) F.team = 'ALL';
  $('#team').innerHTML = `<option value="ALL">Toutes</option>` + teams.map(t => `<option ${t.team === F.team ? 'selected' : ''}>${esc(t.team)}</option>`).join('');
  const base = UP.filter(m => (F.cat === 'ALL' || m.k === F.cat) && (F.team === 'ALL' || m.team === F.team) && (F.loc === 'ALL' || (F.loc === 'H') === m.home) && (!m.dated || m.le >= TODAY));
  const n = { done: 0, todo: 0, wait: 0 }; for (const m of base) n[stOf(m, 0)]++;
  const b = (a, v, l) => `<button class="chip" data-${a}="${v}" aria-pressed="${F[a] === v}">${l}</button>`;
  $('#locBar').innerHTML = b('loc', 'ALL', 'Tous') + b('loc', 'H', 'Domicile') + b('loc', 'A', 'Extérieur');
  const lb = (l, c) => `<span class="lg">${l}</span><span class="sh">${c}</span>`;
  $('#dateBar').innerHTML = b('st', 'ALL', 'Toutes') + b('st', 'done', 'Fixée (' + n.done + ')') + b('st', 'todo', 'Provisoire (' + n.todo + ')') + b('st', 'wait', 'À venir (' + n.wait + ')');
  const o = (v, l, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${l}</option>`;
  $('#locSel').innerHTML = o('ALL', 'Tous', F.loc) + o('H', 'Domicile', F.loc) + o('A', 'Extérieur', F.loc);
  $('#stSel').innerHTML = o('ALL', 'Toutes', F.st) + o('done', 'Fixée (' + n.done + ')', F.st) + o('todo', 'Provisoire (' + n.todo + ')', F.st) + o('wait', 'À venir (' + n.wait + ')', F.st);
  $('#fPast').checked = F.past;
  $('#lgd').innerHTML = legendHtml(UP);
}
function nextTile() {
  const nx = prochains(UP.filter(m => okf(m, 0)), TODAY)[0];
  $('#nextc').innerHTML = nextCard(nx, F.team !== 'ALL' ? 'Prochain match de l\'équipe' : F.cat !== 'ALL' ? 'Prochain match ' + CATS[F.cat][0] : 'Prochain match du club');
}
function planning() {
  nextTile();
  $('#weeks').innerHTML = weeksHtml(UP.filter(m => okf(m, 0)), PAST.filter(m => okf(m, 1)), { TODAY, showPast: F.past, ind: IND });
  // Téléphone : seuls les tiroirs du prochain week-end (ou de celui en cours) sont ouverts, « date à fixer » de cette semaine compris ; ordinateur : tout reste ouvert
  const gs = [...document.querySelectorAll('#weeks .dgrp')], we = d => d !== 'z' && d >= TODAY && [0, 6].includes(D(d).getUTCDay());
  const wkd = gs.find(g => we(g.dataset.d))?.closest('.week');
  const ouv = wkd ? [...wkd.querySelectorAll('.dgrp')].filter(g => g.dataset.d === 'z' || we(g.dataset.d)) : gs.filter(g => g.dataset.d === 'z' || g.dataset.d >= TODAY).slice(0, 1);
  for (const g of gs) g.open = !MOB.matches || ouv.includes(g);
  const nf = (F.cat !== 'ALL') + (F.team !== 'ALL') + (F.loc !== 'ALL') + (F.st !== 'ALL') + F.past;
  $('#fn').textContent = nf || ''; $('#fn').hidden = !nf;
  // Ordinateur : tuile d'un filtre actif mise en évidence, bouton « Réinitialiser » visible dès qu'un filtre est appliqué
  [['#team', F.team], ['#locSel', F.loc], ['#stSel', F.st], ['#fPast', F.past ? 'x' : 'ALL']].forEach(([s, v]) => $(s).closest('.bar').classList.toggle('on', v !== 'ALL'));
  $('#fresetd').hidden = !nf;
  const nm = UP.filter(m => okf(m, 0) && (!m.dated || m.le >= TODAY)).length;
  $('#fgo').textContent = `Voir ${nm} match${nm > 1 ? 's' : ''}`;
}

/* ---------- Week-end ---------- */
const weeks = () => [...new Set(UP.filter(m => m.wk >= CUR).map(m => m.wk))].sort();
// Le jour d'un week-end : matchs fixés + créneaux provisoires (tuiles en pointillés)
const dayList = d => UP.filter(m => m.dated && m.le === d).concat(UP.filter(m => !m.dated && m.sug && m.sug.d === d).map(m => ({ ...m, le: d, t: m.sug.t, dated: true, prop: true })));
const nTxt = (l, sh) => { const f = l.filter(m => !m.prop).length, q = l.length - f, s = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const t = (f ? s(f, 'match') : sh ? 'aucun' : 'aucun match') + (q ? ' · ' + s(q, sh ? 'prov.' : 'provisoire').replace('prov.s', 'prov.') : '');
  return sh ? t : '(' + t + ')'; };
function weekend() {
  const ws = weeks(); if (!ws.length) { $('#wCal').innerHTML = '<p class="empty">Aucun match à venir.</p>'; return; }
  if (!W.wk || !ws.includes(W.wk)) W.wk = ws.includes(CUR) ? CUR : ws[0];
  const L = wkLabel(W.wk), i = ws.indexOf(W.wk);
  // Match en semaine (rare) : le jour devient un onglet de plus, et une colonne de plus sur ordinateur
  const DAYS = [...new Set(UP.filter(m => m.wk === W.wk && m.dated && m.le !== L.sat && m.le !== L.sun).map(m => m.le))].sort().concat([L.sat, L.sun]);
  if (!DAYS.includes(W.day)) W.day = null;
  if (!W.day) W.day = dayList(L.sat).length || !dayList(L.sun).length ? L.sat : L.sun;
  $('#wTitle').textContent = L.big; $('#wSub').textContent = L.small + (W.wk === CUR ? ' · cette semaine' : '');
  $('#wPrev').innerHTML = ICO.l; $('#wNext').innerHTML = ICO.r;
  $('#wPrev').disabled = i <= 0; $('#wNext').disabled = i >= ws.length - 1;
  const lab = d => { const x = D(d), j = JOURS_L[x.getUTCDay()]; return j[0].toUpperCase() + j.slice(1) + ' ' + x.getUTCDate() + ' ' + MOIS[x.getUTCMonth()]; };
  const sh = DAYS.length > 2, labS = d => { const x = D(d); return ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][x.getUTCDay()] + ' ' + x.getUTCDate(); };
  $('#wDays').classList.toggle('many', sh); $('#wDays').style.gridTemplateColumns = sh ? `repeat(${DAYS.length},minmax(0,1fr))` : '';
  $('#wDays').innerHTML = DAYS.map(d => `<button data-day="${d}" aria-pressed="${W.day === d}">${sh ? labS(d) : lab(d)}<span class="n2">${nTxt(dayList(d), sh)}</span></button>`).join('');
  // Sur ordinateur, samedi et dimanche côte à côte ; sur téléphone, le jour choisi
  $('#wWarn').innerHTML = DAYS.map(d => weekendWarn(dayList(d), d, IND, DAYS.filter(x => IND.has(x)).length > 1 ? lab(d) : '')).join('');
  $('#wCal').innerHTML = `<div class="wd2">${DAYS.map((d, i) => `${i === DAYS.length - 2 && i % 2 ? '<div class="wfill"></div>' : ''}<div class="wdc${d === W.day ? ' sel' : ''}"><h3 class="day">${lab(d)}</h3>${weekendHtml(dayList(d), d, IND, MOB.matches ? 47 : 64)}</div>`).join('')}</div>`;
  const all = UP.filter(m => m.wk === W.wk), todo = all.filter(m => !m.dated), nP = todo.filter(m => m.sug).length, rest = sortPending(todo.filter(m => !m.sug));
  $('#wSum').innerHTML = `${(() => { const H = all.filter(m => m.dated && m.home), P = H.filter(m => m.pds).length, O = H.length - P; return P || !O ? `<span><b>${P}</b> au Palais des Sports</span>` + (O ? `<span><b>${O}</b> aux Juilliottes</span>` : '') : `<span><b>${O}</b> aux Juilliottes</span>`; })()}<span><b>${all.filter(m => m.dated && !m.home).length}</b> en déplacement</span>${todo.length ? (nP ? `<span class="o"><b>${nP}</b> provisoire${nP > 1 ? 's' : ''}</span>` : '') + (rest.length ? `<span class="av"><b>${rest.length}</b> ${rest.some(m => m.home && !m.ext) ? 'pas encore fixé' + (rest.length > 1 ? 's' : '') : 'à venir'}</span>` : '') : '<span class="g">Tout est fixé</span>'}`;
  $('#wTodo').innerHTML = rest.length ? `<h3 class="day">Match du week-end pas encore fixés</h3>` + rest.map(m => `<div class="up wtr"><span class="wtc">${chip(m.k, m.team.replace(' · équipe ', ' éq. '))}<span class="dx ${m.home ? 'h' : 'a'}">${m.home ? 'DOM' : 'EXT'}</span></span><span class="wto">${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b></span>${statusTag(m, 0)}</div>`).join('') : '';
}

/* ---------- Mon équipe ---------- */
function equipe() {
  // du plus bas niveau au plus haut : U11 éq. 3 … U11 éq. 1, U13 éq. 2, …, Seniors D3, D1, R1, puis N2
  const num = t => +((t.match(/équipe (\d)/) || [])[1] || 1);
  const ts = sortTeams([...UP, ...PAST]).sort((a, b) => CAT_ORDER.indexOf(a.k) - CAT_ORDER.indexOf(b.k) || (a.k === 'SEN' ? rankTeam(b.team) - rankTeam(a.team) : num(b.team) - num(a.team)));
  MY = MY.filter(x => ts.some(t => t.team === x));
  const full = MY.length >= 2;
  $('#tpills').innerHTML = ts.map(t => { const sh = shade(t.k, t.team), on = MY.includes(t.team); return `<button type="button" class="tp${!on && full ? ' off' : ''}" data-team="${esc(t.team)}" aria-pressed="${on}"${!on && full ? ' aria-disabled="true" title="Deux équipes au plus : retire d\'abord une équipe"' : ''} style="--b:${sh[0]};--f:${sh[1]}">${esc(t.team.replace(' · équipe ', ' · ').replace(' (Entente)', ''))}</button>`; }).join('');
  $('#tcount').textContent = MY.length ? `${MY.length} sur 2 choisie${MY.length > 1 ? 's' : ''}` : 'touche une équipe';
  const sel = $('#tpills .tp[aria-pressed=true]'); if (sel && MOB.matches) $('#tpills').scrollLeft = sel.offsetLeft - 64;
  pillArrows();
  $('#teamv').innerHTML = MY.length ? teamHtml(MY, UP, PAST, TODAY, links(slug(MY[0]))) : '<p class="empty">Choisis ton équipe, ou deux si tu joues et coaches : cet appareil s\'en souviendra pour tes prochaines visites.</p>';
}
// Flèches de défilement de la rangée d'équipes (téléphone)
function pillArrows() {
  const r = $('#tpills'); if (!r) return;
  const max = r.scrollWidth - r.clientWidth - 2;
  $('#tpR').hidden = !(max > 0 && r.scrollLeft < max);
  $('#tpL').hidden = !(r.scrollLeft > 2);
}

/* ---------- Agendas ---------- */
const COPY = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function agendas() {
  const card = (team, k, list, s) => {
    const nx = prochains(list, TODAY)[0], L = links(s);
    const d = nx && (nx.dated ? nx.le : nx.sug?.d), q = nx && quand(nx, TODAY);
    const qd = !nx ? '' : d ? `${fds(d)} à ${q.heure}${nx.dated ? '' : ' (provisoire)'}` : `week-end ${q.big}`;
    return `<div class="card"><h3 style="font-size:19px">${k ? (team.includes(' · équipe ') ? `<span class="lg">${chip(k, team)}</span><span class="sh">${chip(k, team).replace(' · équipe ', ' · ')}</span>` : chip(k, team)) : esc(team)}</h3><p>${list.length} match${list.length > 1 ? 's' : ''}${nx ? ` · prochain ${qd} ${nx.home ? 'contre' : 'à'} ${esc(nx.opp)}` : ''}</p>
    <div class="acts"><a class="btn pri b-ios" href="${esc(L.webcal)}"><span class="lg">S'abonner sur iPhone</span><span class="sh">＋ Agenda</span></a><a class="btn b-desk" href="${esc(L.google)}" target="_blank" rel="noopener"><span class="lg">Ajouter à Google Agenda</span><span class="sh">＋ Agenda</span></a><button class="btn ico b-desk" data-copy="${esc(L.https)}" aria-label="Copier l'adresse de l'agenda (autres applications)" title="Copier l'adresse de l'agenda (autres applications)">${COPY}</button></div></div>`;
  };
  // L'agenda de tout le club en premier, puis une catégorie par ligne, de la N2 aux U11
  const ts = sortTeams(UP), ordre = ['N2', 'SEN', 'U18', 'U15', 'U13', 'U11', 'AUT'];
  $('#cals').innerHTML = `<div class="catrow"><h3>Tout le club</h3><p class="note" style="margin:8px 0 0">Un seul agenda avec les matchs de toutes les équipes : inutile d'ajouter ensuite chaque équipe.</p><div class="cards">${card('Tous les matchs du club', '', UP, 'club')}</div></div>`
    + ordre.filter(k => ts.some(t => t.k === k)).map(k => `<div class="catrow"><h3>${esc(CATS[k][0])}</h3><div class="cards">${ts.filter(t => t.k === k).map(t => card(t.team, t.k, UP.filter(m => m.team === t.team), slug(t.team))).join('')}</div></div>`).join('');
}

/* ---------- navigation ---------- */
const VIEWS = ['calendrier', 'week-end', 'mon-equipe', 'agendas'];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'calendrier';
  for (const x of VIEWS) $('#v-' + x).hidden = x !== v;
  document.body.dataset.view = v; closeSheet();
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-current', t.dataset.v === v ? 'page' : 'false'));
}
const save = () => store.set('filtres', F);
/* ---------- téléphone : feuille de filtres, blocs repliables ---------- */
function openSheet() { $('#fsheet').classList.add('open'); $('#fscrim').hidden = false; $('#fab').setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; $('#fgo').focus({ preventScroll: true }); }
function closeSheet() { if (!$('#fsheet').classList.contains('open')) return; $('#fsheet').classList.remove('open'); $('#fscrim').hidden = true; $('#fab').setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; }
$('#fab').addEventListener('click', openSheet);
$('#fscrim').addEventListener('click', closeSheet);
{
  const sh = $('#fsheet'), g = $('#fsheet .fgrab'); let y0 = null, dy = 0;
  g.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; sh.style.transition = 'none'; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; });
  const end = () => { if (y0 === null) return; y0 = null; sh.style.transition = ''; sh.style.transform = ''; if (dy > 70 || dy < 6) closeSheet(); };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
}
$('#fgo').addEventListener('click', () => { closeSheet(); window.scrollTo({ top: 0 }); });
const resetF = () => { Object.assign(F, { cat: 'ALL', team: 'ALL', loc: 'ALL', st: 'ALL', past: false }); save(); bars(); planning(); };
$('#freset').addEventListener('click', resetF);
$('#fresetd').addEventListener('click', () => { resetF(); $('#catBar .chip').focus({ preventScroll: true }); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); $('#fab').focus({ preventScroll: true }); } });
const folds = () => document.querySelectorAll('.foldbox').forEach(d => { d.open = !MOB.matches; });
(MOB.addEventListener ? MOB.addEventListener.bind(MOB) : MOB.addListener.bind(MOB))('change', () => { closeSheet(); folds(); planning(); weekend(); });
folds();
document.addEventListener('click', e => {
  const t = e.target.closest('.tp'); if (!t) return;
  const x = t.dataset.team;
  if (MY.includes(x)) MY = MY.filter(y => y !== x); else if (MY.length < 2) MY = [...MY, x]; else return;
  saveMy(); const keep = $('#tpills').scrollLeft; equipe(); $('#tpills').scrollLeft = keep; pillArrows();
});
$('#tpills').addEventListener('scroll', pillArrows, { passive: true });
$('#tpR').addEventListener('click', () => $('#tpills').scrollBy({ left: $('#tpills').clientWidth * .7, behavior: 'smooth' }));
$('#tpL').addEventListener('click', () => $('#tpills').scrollBy({ left: -$('#tpills').clientWidth * .7, behavior: 'smooth' }));
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-c],[data-loc],[data-st],[data-copy],[data-day]'); if (!t) return;
  if (t.dataset.copy) {
    try { await navigator.clipboard.writeText(t.dataset.copy); if (t.classList.contains('ico')) { const h = t.innerHTML; t.innerHTML = ICO.ok; t.classList.add('done'); setTimeout(() => { t.innerHTML = h; t.classList.remove('done'); }, 1600); } else t.textContent = 'Adresse copiée'; }
    catch { prompt('Adresse de l\'agenda :', t.dataset.copy); }
    return;
  }
  if (t.dataset.day) { W.day = t.dataset.day; weekend(); return; }
  if (t.dataset.c) { F.cat = t.dataset.c; F.team = 'ALL'; } else if (t.dataset.loc) F.loc = t.dataset.loc; else F.st = t.dataset.st;
  save(); bars(); planning();
});
$('#team').addEventListener('change', e => { F.team = e.target.value; save(); bars(); planning(); });
$('#locSel').addEventListener('change', e => { F.loc = e.target.value; save(); bars(); planning(); });
$('#stSel').addEventListener('change', e => { F.st = e.target.value; save(); bars(); planning(); });
// Légende (ordinateur) : se referme au clic ailleurs ou sur Échap
document.addEventListener('click', e => { const l = $('.lgdbox'); if (l && l.open && !MOB.matches && !l.contains(e.target)) l.open = false; });
document.addEventListener('keydown', e => { const l = $('.lgdbox'); if (e.key === 'Escape' && l && l.open && !MOB.matches) l.open = false; });
$('#fPast').addEventListener('change', e => { F.past = e.target.checked; save(); planning(); });
$('#wPrev').addEventListener('click', () => { const ws = weeks(), i = ws.indexOf(W.wk); if (i > 0) { W.wk = ws[i - 1]; W.day = null; weekend(); } });
$('#wNext').addEventListener('click', () => { const ws = weeks(), i = ws.indexOf(W.wk); if (i < ws.length - 1) { W.wk = ws[i + 1]; W.day = null; weekend(); } });
window.addEventListener('hashchange', route);
route();
// Appareil : chacun ne voit que les boutons d'agenda qui fonctionnent chez lui
{
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/i.test(ua);
  document.body.classList.add(ios ? 'ios' : android ? 'android' : 'desk');
  if (android) $('#androidTip').hidden = false;
}

(async () => {
  try {
    // les téléchargements sont lancés dès le <head> (voir index.html) pour ne pas attendre le chargement des scripts
    const pre = window.__pre || {}, j = (k, u) => (pre[k] || fetch(u, { cache: 'no-cache' })).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const [p0, s, gc, x] = await Promise.all([(pre.p || fetch('data/planning.json', { cache: 'no-cache' })).then(r => r.json()), j('s', 'data/settings.json'), j('g', 'data/google.json'), j('f', 'data/ffhb.json')]);
    const p = withExt(p0, x);
    UP = (p.up || []).map(enrich); PAST = (p.past || []).map(enrich); META = p; GCAL = gc || {};
    // Créneaux provisoires : les mêmes propositions que dans l'admin, pour les matchs à domicile pas encore fixés
    try { const A = analyse(UP, s.indispos || [], TODAY); for (const m of UP) if (!m.dated && m.home && !m.ext && A.sug[m.code]) m.sug = A.sug[m.code]; } catch (e) { /* sans propositions */ }
    IND = new Map((s.indispos || []).map(i => [i.d, i.m + (i.de ? ' (' + i.de.replace(':00', 'h') + (i.a ? '-' + i.a.replace(':00', 'h') : ' et après') + ')' : '')]));
    head(); bars(); planning(); weekend(); equipe(); agendas();
    // la page peut rester ouverte : à chaque coup d'envoi, la tuile « Prochain match » passe au suivant
    const etat = () => prochains(UP, TODAY)[0]?.code + '|' + UP.filter(m => enCours(m)).map(m => m.code).join(',');
    let vu = etat();
    setInterval(() => { const k = etat(); if (k === vu) return; vu = k; planning(); weekend(); equipe(); }, 30000);
  } catch (err) {
    $('#weeks').innerHTML = '<p class="empty">Le calendrier n\'a pas pu être chargé. Réessaie dans un instant.</p>';
  }
})();

// mémorise si la dernière action vient de la souris ou du clavier (le liseré de focus des filtres ne sert qu'au clavier)
for (const [ev, v] of [['pointerdown', 'mouse'], ['keydown', 'key']]) document.addEventListener(ev, () => { document.documentElement.dataset.input = v; }, true);
document.addEventListener('change', e => { if (e.target.matches('.filters select') && document.documentElement.dataset.input === 'mouse') e.target.blur(); });
