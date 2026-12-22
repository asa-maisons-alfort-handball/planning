import { prochains, prochainsFixes, enCours, analyse, avecCreneaux, nomCourt, nomActuel, CATS, TEAM_CAT_ORDER, acc, esc, withExt, enrich, today, wkOf, wkLabel, stOf, slug, sortTeams, fds, fdc, D, JOURS_C, JOURS_L, MOIS, shade, catShade, changementsRecents, sty, dow, nowMin, hh, ancre, deEquipe, ics, weekendsJoues, resultatsWeekend, texteResultats, retroEquipe, saisonDe } from './model.js';
import { dessinerRetro, fichierRetro } from './retro.js';
import { ficheHtml, resultatsHtml, saisonHtml } from './pages-matchs.js';
import { weekendWarn, sortPending, chip, weeksHtml, legendHtml, nextCard, quand, weekendHtml, weekendListeHtml, teamHtml, statusTag, dxp, ICO, enteteHtml, statsEquipes, prochainEq, classementHtml } from './ui.js';
import { vuesEntr, VUES_ENTR } from './entrainements-vues.js';
import { CONGES, CONTACT, SITE, JOURS_CHANGEMENTS } from './reglages.js';
import qrcode from './vendor/qrcode.js';

const $ = s => document.querySelector(s);
const TODAY = today(), CUR = wkOf(TODAY);
let UP = [], PAST = [], IND = new Map(), META = {}, GCAL = {}, ENT = null, CLS = {}, CHG = {};
const store = { get(k) { try { return JSON.parse(localStorage.getItem('asa-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('asa-' + k, JSON.stringify(v)); } catch { } } };
const F = Object.assign({ cat: 'ALL', team: 'ALL', loc: 'ALL', st: 'ALL', past: false }, store.get('filtres') || {});
const W = { wk: null, day: null };
const MOB = window.matchMedia('(max-width:699px)');
// Mes équipes : deux au plus, retenues sur l'appareil (ancien réglage à une équipe et anciens noms « U13 · équipe 1 » repris)
let MY = (() => { const v = store.get('equipes'); if (Array.isArray(v)) return v.slice(0, 2).map(nomActuel); const o = store.get('equipe'); return o ? [nomActuel(o)] : []; })();
const saveMy = () => store.set('equipes', MY);
if (JSON.stringify(MY) !== JSON.stringify(store.get('equipes'))) saveMy();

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
// Barre de filtres resserrée : « Seniors R1 » s'écrit « R1 » dans la liste des équipes
const ETROIT = matchMedia('(min-width:700px) and (max-width:1014px)');
const okf = (m, past) => (F.cat === 'ALL' || m.k === F.cat) && (F.team === 'ALL' || m.team === F.team)
  && (F.loc === 'ALL' || (F.loc === 'H') === m.home) && (F.st === 'ALL' || stOf(m, past) === F.st);
function bars() {
  const ks = ['ALL', ...TEAM_CAT_ORDER.filter(k => UP.some(m => m.k === k))];
  // Équipe choisie : l'onglet de sa catégorie se remplit aussi (la liste des équipes reste complète)
  const cat = F.cat === 'ALL' && F.team !== 'ALL' ? (UP.find(m => m.team === F.team) || { k: 'ALL' }).k : F.cat;
  $('#catBar').innerHTML = ks.map(k => {
    const [c, t] = k === 'ALL' ? ['#1f1f1f', '#fff'] : catShade(k);
    const nom = k === 'ALL' ? 'Toutes' : `<i class="sw" style="background:${c}"></i><span>${nomCourt(CATS[k][0])}${CATS[k][0] === nomCourt(CATS[k][0]) ? '' : '<span class="ent">' + CATS[k][0].slice(nomCourt(CATS[k][0]).length) + '</span>'}</span>`;
    return `<button class="chip" data-c="${k}" style="--c:${c};--t:${t}" aria-pressed="${cat === k}">${nom}</button>`;
  }).join('');
  const teams = sortTeams(UP.filter(m => F.cat === 'ALL' || m.k === F.cat));
  if (F.team !== 'ALL' && !teams.some(t => t.team === F.team)) F.team = 'ALL';
  $('#team').innerHTML = `<option value="ALL">Toutes</option>` + teams.map(t => `<option value="${esc(t.team)}" ${t.team === F.team ? 'selected' : ''}>${esc(ETROIT.matches ? nomCourt(t.team, { seniors: false }) : t.team)}</option>`).join('');
  // Ordinateur : la case Équipe prend la couleur de l'équipe choisie
  const eq = teams.find(t => t.team === F.team), [ec, et] = eq ? shade(eq.k, eq.team) : ['', ''], fe = $('#team').closest('.bar');
  fe.style.setProperty('--c', ec); fe.style.setProperty('--t', et);
  const base = UP.filter(m => (F.cat === 'ALL' || m.k === F.cat) && (F.team === 'ALL' || m.team === F.team) && (F.loc === 'ALL' || (F.loc === 'H') === m.home) && (!m.dated || m.le >= TODAY));
  const n = { done: 0, todo: 0, wait: 0 }; for (const m of base) n[stOf(m, 0)]++;
  const b = (a, v, l) => `<button class="chip" data-${a}="${v}" aria-pressed="${F[a] === v}">${l}</button>`;
  $('#locBar').innerHTML = b('loc', 'ALL', 'Tous') + b('loc', 'H', 'Domicile') + b('loc', 'A', 'Extérieur');
  $('#dateBar').innerHTML = b('st', 'ALL', 'Tous') + b('st', 'done', 'Fixés (' + n.done + ')') + b('st', 'todo', 'Provisoires (' + n.todo + ')') + b('st', 'wait', 'Sans date (' + n.wait + ')');
  const o = (v, l, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${l}</option>`;
  $('#locSel').innerHTML = o('ALL', 'Tous', F.loc) + o('H', 'Domicile', F.loc) + o('A', 'Extérieur', F.loc);
  // La case fermée n'affiche pas le nombre (place comptée) : il reste dans la liste, pour les autres choix
  const oc = (v, l) => o(v, F.st === v ? l : l + ' (' + n[v] + ')', F.st);
  $('#stSel').innerHTML = o('ALL', 'Tous', F.st) + oc('done', 'Fixés') + oc('todo', 'Provisoires') + oc('wait', 'Sans date');
  $('#fPast').checked = F.past;
  $('#lgd').innerHTML = legendHtml(UP);
}
function nextTile() {
  const nx = prochainsFixes(UP.filter(m => okf(m, 0)), TODAY)[0];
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
  $('#fsheet').classList.toggle('filt', nf > 0);
  const nm = UP.filter(m => okf(m, 0) && (!m.dated || m.le >= TODAY)).length;
  $('#fgo').textContent = `Voir ${nm} match${nm > 1 ? 's' : ''}`;
}

/* ---------- Week-end ---------- */
// Week-ends passés (leurs résultats), puis semaine en cours et suivantes (les horaires)
const weeks = () => [...new Set([...weekendsJoues(PAST).filter(w => w < CUR), ...UP.filter(m => m.wk >= CUR).map(m => m.wk)])].sort();
// Le jour d'un week-end : matchs fixés + créneaux provisoires (tuiles en pointillés)
const dayList = d => UP.filter(m => m.dated && m.le === d).concat(UP.filter(m => !m.dated && m.sug && m.sug.d === d).map(m => ({ ...m, le: d, t: m.sug.t, dated: true, prop: true })));
const nTxt = (l, sh) => { const f = l.filter(m => !m.prop).length, q = l.length - f, s = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const t = (f ? s(f, 'match') : sh ? 'aucun' : 'aucun match') + (q ? ' · ' + s(q, sh ? 'prov.' : 'provisoire').replace('prov.s', 'prov.') : '');
  return sh ? t : '(' + t + ')'; };
function weekend() {
  const ws = weeks(); if (!ws.length) { $('#wCal').innerHTML = '<p class="empty">Aucun match à venir.</p>'; return; }
  if (!W.wk || !ws.includes(W.wk)) W.wk = ws.find(w => w >= CUR) || ws[ws.length - 1];
  const L = wkLabel(W.wk), i = ws.indexOf(W.wk);
  $('#wTitle').textContent = L.big; $('#wSub').textContent = L.small + (W.wk === CUR ? ' · cette semaine' : W.wk < CUR ? ' · résultats' : '');
  $('#wPrev').innerHTML = ICO.l; $('#wNext').innerHTML = ICO.r;
  $('#wPrev').disabled = i <= 0; $('#wNext').disabled = i >= ws.length - 1;
  const passe = W.wk < CUR;
  for (const s of ['#wWarn', '#wDays', '#wCal', '#wSum', '#wTodo']) $(s).hidden = passe;
  $('#wRes').hidden = !passe; $('#wRes').innerHTML = passe ? resultatsHtml(W.wk, { up: UP, past: PAST, TODAY }) : '';
  if (passe) return;
  // Match en semaine (rare) : le jour devient un onglet de plus, et une colonne de plus sur ordinateur
  const DAYS = [...new Set(UP.filter(m => m.wk === W.wk && m.dated && m.le !== L.sat && m.le !== L.sun).map(m => m.le))].sort().concat([L.sat, L.sun]);
  if (!DAYS.includes(W.day)) W.day = null;
  if (!W.day) W.day = dayList(L.sat).length || !dayList(L.sun).length ? L.sat : L.sun;
  const lab = fdc;
  const sh = DAYS.length > 2, labS = d => { const x = D(d); return JOURS_C[x.getUTCDay()] + ' ' + x.getUTCDate(); };
  $('#wDays').classList.toggle('many', sh); $('#wDays').style.gridTemplateColumns = sh ? `repeat(${DAYS.length},minmax(0,1fr))` : '';
  $('#wDays').innerHTML = DAYS.map(d => `<button data-day="${d}" aria-pressed="${W.day === d}">${sh ? labS(d) : lab(d)}<span class="n2">${nTxt(dayList(d), sh)}</span></button>`).join('');
  // Sur ordinateur, samedi et dimanche côte à côte ; sur téléphone, le jour choisi
  $('#wWarn').innerHTML = DAYS.map(d => weekendWarn(dayList(d), d, IND, DAYS.filter(x => IND.has(x)).length > 1 ? lab(d) : '')).join('');
  $('#wCal').innerHTML = `<div class="wd2">${DAYS.map((d, i) => `${i === DAYS.length - 2 && i % 2 ? '<div class="wfill"></div>' : ''}<div class="wdc${d === W.day ? ' sel' : ''}"><h3 class="day">${lab(d)}</h3>${MOB.matches ? weekendListeHtml(dayList(d)) : weekendHtml(dayList(d), d, IND, 64)}</div>`).join('')}</div>`;
  const all = UP.filter(m => m.wk === W.wk), todo = all.filter(m => !m.dated), nP = todo.filter(m => m.sug).length, rest = sortPending(todo.filter(m => !m.sug));
  $('#wSum').innerHTML = `${(() => { const H = all.filter(m => m.dated && m.home), P = H.filter(m => m.pds).length, O = H.length - P; return P || !O ? `<span><b>${P}</b> au Palais des Sports</span>` + (O ? `<span><b>${O}</b> aux Juilliottes</span>` : '') : `<span><b>${O}</b> aux Juilliottes</span>`; })()}<span><b>${all.filter(m => m.dated && !m.home).length}</b> en déplacement</span>${todo.length ? (nP ? `<span class="o"><b>${nP}</b> provisoire${nP > 1 ? 's' : ''}</span>` : '') + (rest.length ? `<span class="av"><b>${rest.length}</b> ${rest.some(m => m.home && !m.ext) ? 'pas encore fixé' + (rest.length > 1 ? 's' : '') : 'sans date'}</span>` : '') : '<span class="g">Tout est fixé</span>'}`;
  $('#wTodo').innerHTML = rest.length ? `<h3 class="day">${rest.length > 1 ? 'Matchs du week-end pas encore fixés' : 'Match du week-end pas encore fixé'}</h3>` + rest.map(m => `<div class="up wtr"><span class="wtc">${chip(m.k, m.team, nomCourt(m.team))}${dxp(m.home)}</span><span class="wto">${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b></span>${statusTag(m, 0)}</div>`).join('') : '';
}

/* ---------- Mon équipe : page d'équipe (première visite : choix de l'équipe) ---------- */
// Code court d'une équipe, pour l'onglet, les pastilles et le lien partagé (…/#U13A, #R1, #N2)
const code = t => nomCourt(t, { seniors: false });
const teamsAll = () => sortTeams([...UP, ...PAST]);
let MENU = false, SUB = ['matchs', 'classement', 'infos'].includes(store.get('sous')) ? store.get('sous') : 'matchs';
function tabLabel() { $('#tabEq').textContent = MY.length > 1 ? 'Mes équipes' : MY.length ? code(MY[0]) : 'Mon équipe'; }
// Première visite : tuiles pleines aux couleurs des équipes
function pickerHtml(ts) {
  const grp = (titre, l) => l.length ? `<h3 class="pkh">${titre}</h3><div class="pkg">${l.map(t => `<button type="button" class="pk" data-pick="${esc(t.team)}" aria-pressed="false" style="${sty(shade(t.k, t.team))}">${esc(code(t.team))}</button>`).join('')}</div>` : '';
  return `<h2 class="pkt">Quelle équipe suivez-vous ?</h2>
  <p class="pkp">Le site s'ouvrira ensuite directement sur elle, sur cet appareil. Vous pourrez en suivre deux.</p>
  ${grp('Seniors', ts.filter(t => t.k === 'N2' || t.k === 'SEN'))}${grp('Jeunes', ts.filter(t => t.k !== 'N2' && t.k !== 'SEN'))}
  <div class="pka"><a class="btn" href="#calendrier">Voir tout le club</a></div>`;
}
// Ensuite : liste à cocher sous le nom de l'équipe (feuille qui monte du bas sur téléphone), Seniors puis Jeunes, deux équipes au plus
const CK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
function menuHtml(ts) {
  const full = MY.length >= 2, grp = (titre, l) => l.length ? `<p class="eqmg">${titre}</p>` + l.map(t => { const on = MY.includes(t.team), off = !on && full;
    return `<button type="button" class="eqmi${off ? ' off' : ''}" data-pick="${esc(t.team)}" aria-pressed="${on}"${off ? ' aria-disabled="true"' : ''}><span class="eqcb" aria-hidden="true">${on ? CK : ''}</span><span class="eqdot" style="background:${acc(shade(t.k, t.team))}"></span>${esc(code(t.team))}</button>`; }).join('') : '';
  return `<div class="eqgrab" data-grab></div><p class="eqmt">Mes équipes <span>deux au plus</span></p>${grp('Seniors', ts.filter(t => t.k === 'N2' || t.k === 'SEN'))}${grp('Jeunes', ts.filter(t => t.k !== 'N2' && t.k !== 'SEN'))}<a class="eqmi eqall" href="#calendrier">Voir tout le club</a>`;
}
const VACS = CONGES.filter(c => /^Vacances/.test(c.m));
const croix = id => `<button type="button" class="infox" data-lu="${esc(id)}" aria-label="Masquer cette information" title="Masquer">×</button>`;
function alertesEq(teams) {
  const out = [], lus = store.get('lus') || [], v = VACS.find(c => c.du <= TODAY && TODAY <= c.au);
  if (v && !lus.includes('vac|' + v.du)) { const d = D(v.au); out.push(`<p class="info">${esc(v.m)} jusqu'au ${JOURS_L[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} : vérifiez les entraînements auprès du coach.${croix('vac|' + v.du)}</p>`); }
  // derniers changements du calendrier de l'équipe : import de JOURS_CHANGEMENTS jours au plus, match pas encore passé, pas masqué par le visiteur (✕, mémorisé sur cet appareil)
  const TY = { nouveau: 'nouveau match', conclu: 'date fixée', modif: 'changement' };
  for (const c of changementsRecents(CHG, teams, TODAY, JOURS_CHANGEMENTS, lus)) { const d = D(c.at);
    out.push(`<p class="info"><span class="infod">[${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}]</span> <b>${esc(TY[c.ty] || 'changement')}</b>${teams.length > 1 ? ' · ' + esc(code(c.team)) : ''} ${c.home ? 'contre' : 'à'} ${esc(c.opp)} : ${esc(String(c.txt || '').replace(/ · .*$/, ''))}${croix(c.id)}</p>`); }
  return out.join('');
}
// ✕ : mémorise l'information comme lue sur cet appareil (60 derniers identifiants gardés)
function masquer(id) { store.set('lus', [...new Set([...(store.get('lus') || []), id])].slice(-60)); equipe(); }
// Après un changement de sous-onglet, la page repart du haut de l'équipe si les sous-onglets étaient collés en haut (44 px : barre d'onglets figée sur ordinateur)
const haut = () => { const r = $('#eqpage').getBoundingClientRect(), h = MOB.matches ? 0 : 44; if (r.top < h) window.scrollTo({ top: scrollY + r.top - h }); };
// Équipes suivies dans l'ordre d'affichage (N2, Seniors, U18, U13, U11 ; A puis B puis C)
const suivies = ts => MY.slice().sort((a, b) => ts.findIndex(t => t.team === a) - ts.findIndex(t => t.team === b));
// Bandeau (couleur de l'équipe, bleu ardoise pour deux équipes), liste à cocher et sous-onglets, qui prennent les mêmes couleurs
function entete(ts) {
  const teams = suivies(ts), multi = teams.length > 1, cats = Object.fromEntries(ts.map(t => [t.team, t.k]));
  const s = multi ? ['#3d4b61', '#fff'] : shade(cats[teams[0]], teams[0]);
  $('#eqpage').style.setProperty('--eqbg', s[0]); $('#eqpage').style.setProperty('--eqfg', s[1]);
  $('#eqb').className = 'eqb' + (multi ? ' mult' : '');
  $('#eqb').innerHTML = enteteHtml(teams, multi ? null : prochainEq(teams, UP, TODAY), TODAY, { cats, code, open: MENU, stats: statsEquipes(teams, UP, TODAY) });
  $('#eqmenu').innerHTML = menuHtml(ts); $('#eqmenu').hidden = !MENU; $('#eqscrim').hidden = !MENU;
  document.body.style.overflow = MENU && MOB.matches ? 'hidden' : '';
  return { teams, cats };
}
// Referme la liste des équipes et rend le défilement à la page
function fermerMenu() { if (!MENU) return; MENU = false; entete(teamsAll()); }
function equipe() {
  const ts = teamsAll();
  MY = MY.filter(x => ts.some(t => t.team === x));
  tabLabel();
  const pick = !MY.length;
  if (pick) { MENU = false; $('#eqmenu').hidden = true; $('#eqscrim').hidden = true; if (!$('#fsheet').classList.contains('open')) document.body.style.overflow = ''; }
  $('#eqpick').hidden = !pick; $('#eqpage').hidden = pick;
  if (pick) { $('#eqpick').innerHTML = pickerHtml(ts); return; }
  const { teams, cats } = entete(ts);
  $('#eqalerts').innerHTML = alertesEq(teams);
  document.querySelectorAll('#eqsub [data-sub]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.sub === SUB)));
  $('#eqalerts').hidden = SUB === 'classement';
  $('#eqm').hidden = SUB !== 'matchs'; $('#eqc').hidden = SUB !== 'classement'; $('#eqi').hidden = SUB !== 'infos';
  if (SUB === 'matchs') $('#eqm').innerHTML = teamHtml(teams, UP, PAST, TODAY, nowMin());
  if (SUB === 'classement') $('#eqc').innerHTML = teams.map(t => classementHtml(t, cats[t], (CLS.equipes || {})[t])).join('') + '<p class="saisonlien"><a href="#saison">La saison du club : bilan et rang de chaque équipe →</a></p>';
  if (SUB === 'infos') { $('#eqinfos').innerHTML = infosHtml(teams, cats); retros(cats); }
}
// Infos de l'équipe : entraînements, agenda, partage (lien et QR code)
function creneauxHtml(team, k, multi) {
  const e = ENT && ENT.equipes.find(x => x.team === team); if (!e || !e.cr.length) return '';
  return `${multi ? `<div class="crt">${chip(k, team, code(team))}</div>` : ''}${e.cr.slice().sort((a, b) => a.j - b.j || a.de.localeCompare(b.de)).map(c => `<div class="crl"><b>${JOURS_C[c.j]}</b><span class="crh">${hh(c.de)}-${hh(c.a)}</span><span class="crs">${esc(ENT.salles[c.s] || c.s)}${c.n ? ' · ' + esc(c.n) : ''}</span></div>`).join('')}`;
}
const lienEq = t => SITE + '#' + encodeURIComponent(code(t));
function qrSvg(text, px) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  return `<svg class="qr" width="${px}" height="${px}" viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="QR code"><rect width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#10223a"/></svg>`;
}
function infosHtml(teams, cats) {
  const multi = teams.length > 1, cr = teams.map(t => creneauxHtml(t, cats[t], multi)).join('');
  const ent = `<div class="ibox"><h3 class="ih">${TI.ent}Entraînements</h3>${cr || '<p class="note">Créneaux pas encore publiés pour cette équipe.</p>'}<p class="note">Créneaux habituels de la saison${ENT && ENT.maj ? ` (mis à jour le ${fds(ENT.maj).slice(5)})` : ''}. <a href="#entrainements">Tous les entraînements du club</a></p></div>`;
  const ag = `<div class="ibox"><h3 class="ih">${TI.ag}Dans mon agenda</h3><p>Les matchs ${multi ? 'des deux équipes' : 'de l\'équipe'} s'ajoutent à l'agenda du téléphone et se mettent à jour tout seuls.</p><div class="cards">${teams.map(t => card(t, cats[t], UP.filter(m => m.team === t), slug(t))).join('')}</div></div>`;
  const pt = teams.map(t => `<div class="ibox"><h3 class="ih">${TI.pa}Partager ${multi ? esc(code(t)) : 'l\'équipe'}</h3><p>Ce lien ouvre directement la page ${esc(deEquipe(code(t)))} : à coller dans le groupe de l'équipe ou à imprimer en QR code.</p>
   <div class="shr">${qrSvg(lienEq(t), 112)}<div class="shb"><span class="shl">${esc(lienEq(t).replace(/^https?:\/\//, ''))}</span><button type="button" class="btn pri" data-copy="${esc(lienEq(t))}">Copier le lien</button>${navigator.share ? `<button type="button" class="btn" data-share="${esc(t)}">Partager…</button>` : ''}<button type="button" class="btn" data-printqr="${esc(t)}">Imprimer le QR code</button></div></div></div>`).join('');
  return `<div class="igrid">${ent}${ag}${pt}${teams.map(t => retroHtml(t, multi)).join('')}</div>`;
}
const SVGI = p => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const TI = { ent: SVGI('<path d="M10.2 3h3.6L18 18H6z"/><path d="M8.4 9.5h7.2M7.2 13.8h9.6M3 18h18v2.5H3z"/>'), ag: SVGI('<path d="M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0"/>'), pa: SVGI('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/>') };
// QR code imprimé seul (une page), pour l'entrée du gymnase ou le tableau d'affichage
function printQr(t) {
  let el = $('#pqr'); if (!el) { el = document.createElement('div'); el.id = 'pqr'; document.body.appendChild(el); }
  el.innerHTML = `<p class="pqc">ASA Maisons-Alfort Handball</p><h2>${esc(code(t))}</h2><p>Matchs, classement et entraînements de l'équipe</p>${qrSvg(lienEq(t), 420)}<p class="pqu">${esc(lienEq(t).replace(/^https?:\/\//, ''))}</p>`;
  document.body.classList.add('pqr'); const fin = () => { document.body.classList.remove('pqr'); removeEventListener('afterprint', fin); };
  addEventListener('afterprint', fin); window.print(); setTimeout(fin, 1500);
}

// Rétro de l'équipe : image souvenir avec ses chiffres de la saison (à partir de trois matchs joués)
function retroHtml(t, multi) {
  if (!retroEquipe(t, PAST, TODAY)) return '';
  return `<div class="ibox"><h3 class="ih">${TI.pa}La rétro ${multi ? esc(code(t)) : 'de l\'équipe'}</h3><p>Les chiffres de la saison en une image, à envoyer dans le groupe.</p>
   <canvas class="retro" data-retro="${esc(t)}" width="1080" height="1350" role="img" aria-label="Rétro ${esc(deEquipe(code(t)))}"></canvas><div class="rtb">${navigator.canShare ? `<button type="button" class="btn pri" data-rtpartage="${esc(t)}">Partager l'image…</button>` : ''}<button type="button" class="btn" data-rtdl="${esc(t)}">Télécharger l'image</button></div></div>`;
}
function retros(cats) { for (const cv of document.querySelectorAll('canvas[data-retro]')) dessinerRetro(cv, retroEquipe(cv.dataset.retro, PAST, TODAY), cats[cv.dataset.retro]); }
function imageRetro(t, partage) {
  const cv = document.querySelector('canvas[data-retro="' + CSS.escape(t) + '"]'), nom = fichierRetro(retroEquipe(t, PAST, TODAY));
  cv.toBlob(b => {
    const f = new File([b], nom, { type: 'image/png' });
    if (partage && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(() => { }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}

/* ---------- Entraînements (tout le club, équipes suivies en évidence) ---------- */
const PE = { vue: VUES_ENTR.includes(store.get('vue-entr')) ? store.get('vue-entr') : MOB.matches ? 'jour' : 'equipe', jour: dow(TODAY) >= 1 ? dow(TODAY) : 1, salle: '' };
function entrPub() {
  document.querySelectorAll('#pEntSel [data-pvue]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.pvue === PE.vue)));
  $('#pEntMine').hidden = !MY.length; $('#pEntMineT').textContent = 'Mettre en évidence : ' + suivies(teamsAll()).map(code).join(' et ');
  if (!ENT) { $('#pEntr').innerHTML = '<p class="empty">Planning des entraînements indisponible.</p>'; return; }
  const mine = MY.length && $('#pEntMineC').checked ? new Set(MY) : null;
  $('#pEntr').innerHTML = vuesEntr(ENT, PE, { coachs: false, mine }) + `<p class="note">Créneaux habituels de la saison. * selon disponibilité.</p>`;
}

/* ---------- Agendas : une carte par équipe (Mon équipe, Infos) et celle de tout le club (Calendrier) ---------- */
const COPY = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function card(team, k, list, s) {
  const nx = prochains(list, TODAY)[0], L = links(s);
  const d = nx && (nx.dated ? nx.le : nx.sug?.d), q = nx && quand(nx, TODAY);
  const qd = !nx ? '' : d ? `${fds(d)} à ${q.heure}${nx.dated ? '' : ' (provisoire)'}` : `week-end ${q.big}`;
  return `<div class="card"><h3>${k ? chip(k, team, code(team)) : esc(team)}</h3><p>${list.length} match${list.length > 1 ? 's' : ''}${nx ? ` · prochain ${qd} ${nx.home ? 'contre' : 'à'} ${esc(nx.opp)}` : ''}</p>
    <div class="acts"><a class="btn pri b-ios" href="${esc(L.webcal)}"><span class="lg">S'abonner sur iPhone</span><span class="sh">＋ Agenda</span></a><a class="btn b-desk" href="${esc(L.google)}" target="_blank" rel="noopener"><span class="lg">Ajouter à Google Agenda</span><span class="sh">＋ Agenda</span></a><button class="btn ico b-desk" data-copy="${esc(L.https)}" aria-label="Copier l'adresse de l'agenda (autres applications)" title="Copier l'adresse de l'agenda (autres applications)">${COPY}</button></div></div>`;
}
function agendaClub() { $('#clubag').innerHTML = card('Tous les matchs du club', '', UP, 'club'); }

/* ---------- pages des matchs : fiche (#match=CODE), résultats du week-end ---------- */
const FM = { code: '' };
const ficheUrl = c => SITE + '#match=' + encodeURIComponent(c);
function fiche() { $('#pMatch').innerHTML = ficheHtml(FM.code, { up: UP, past: PAST, classements: CLS.equipes, TODAY, url: ficheUrl(FM.code) }); }
function saison() { $('#pSaison').innerHTML = saisonHtml(CLS.equipes, TODAY, saisonDe(TODAY)); }
const PAGES = { match: fiche, saison };
// Onglet mis en évidence pour les pages qui n'en ont pas
const ONGLET = { match: 'calendrier' };
// Partage : feuille du téléphone, sinon copie dans le presse-papiers
async function partager(b, data) {
  if (navigator.share) { navigator.share(data).catch(() => { }); return; }
  const t = [data.text, data.url].filter(Boolean).join('\n');
  try { await navigator.clipboard.writeText(t); b.textContent = 'Copié'; } catch { prompt('À copier :', t); }
}
// Un seul match dans l'agenda (fichier .ics)
function agendaMatch(code) {
  const m = UP.find(x => x.code === code); if (!m) return;
  const a = document.createElement('a'), stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  a.href = URL.createObjectURL(new Blob([ics([m], m.team, stamp)], { type: 'text/calendar' }));
  a.download = 'match-' + slug(m.team) + '-' + m.le + '.ics'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
document.addEventListener('click', e => {
  const l = e.target.closest('[data-match]'); if (l) { location.hash = '#match=' + encodeURIComponent(l.dataset.match); return; }
  const t = e.target.closest('#v-match button,#v-week-end button'); if (!t) return;
  const d = t.dataset;
  if (d.ics) agendaMatch(d.ics);
  else if (d.fpartage) { const m = [...UP, ...PAST].find(x => x.code === d.fpartage); partager(t, { title: m.team + ' ' + (m.home ? 'contre' : 'à') + ' ' + m.opp, url: d.url }); }
  else if (d.rspartage) partager(t, { text: texteResultats(wkLabel(d.rspartage).big, resultatsWeekend(d.rspartage, PAST, UP, TODAY), SITE + '#resultats') });
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-match]')) e.target.click(); });
// « Retour » : page précédente du site, sinon le calendrier (fiche ouverte par un lien partagé)
// `n` : nombre de pages du site ouvertes avant celle-ci, gardé dans l'historique du navigateur (il redescend donc quand on recule)
let nav = (history.state && history.state.n) || 0;
const adresse = h => history.replaceState({ n: nav }, '', h);
history.replaceState({ n: nav }, ''); // première page : sans repère, un retour jusqu'à elle passerait pour une page de plus
addEventListener('hashchange', () => { if (history.state && history.state.n != null) nav = history.state.n; else { nav++; adresse(location.hash); } });
$('#mRetour').addEventListener('click', e => { if (nav) { e.preventDefault(); history.back(); } });

/* ---------- navigation ---------- */
const VIEWS = ['mon-equipe', 'calendrier', 'week-end', 'entrainements'];
let vuePrec = null;
// Lien d'une équipe (…/#U13A) : l'équipe passe en tête des équipes suivies et s'affiche ; ancien onglet Agendas -> Mon équipe, Infos
function lienEquipe(h) {
  const t = teamsAll().find(x => code(x.team).toLowerCase() === h.toLowerCase() || slug(x.team) === h);
  if (!t) return false;
  MY = [t.team, ...MY.filter(y => y !== t.team)].slice(0, 2); saveMy(); return true;
}
function route() {
  let h = ancre(location.hash);
  fermerMenu(); // bouton Retour avec la liste des équipes ouverte : sinon la page resterait bloquée (défilement coupé)
  if (h.startsWith('match=')) { FM.code = h.slice(6); h = 'match'; }
  if (h === 'resultats') { h = 'week-end'; if (META.up) { W.wk = weekendsJoues(PAST).pop() || null; W.day = null; adresse('#week-end'); weekend(); } }
  if (h === 'agendas') { SUB = 'infos'; h = 'mon-equipe'; adresse('#mon-equipe'); if (UP.length) equipe(); }
  else if (h && !VIEWS.includes(h) && !PAGES[h] && UP.length && lienEquipe(h)) { h = 'mon-equipe'; adresse('#mon-equipe'); equipe(); entrPub(); }
  const v = VIEWS.includes(h) || PAGES[h] ? h : 'mon-equipe';
  const cle = v === 'match' ? v + FM.code : v;
  if (vuePrec !== null && cle !== vuePrec) window.scrollTo(0, 0); /* nouvelle page : retour en haut */
  vuePrec = cle;
  if (META.up && PAGES[v]) PAGES[v]();
  for (const x of [...VIEWS, ...Object.keys(PAGES)]) $('#v-' + x).hidden = x !== v;
  document.body.dataset.view = v; closeSheet();
  // « Saison du club » : lien à droite des onglets sur ordinateur ; sur téléphone, on y vient par Mon équipe
  const actif = v === 'saison' && MOB.matches ? 'mon-equipe' : ONGLET[v] || v;
  document.querySelectorAll('.tab,.tsaison').forEach(t => t.setAttribute('aria-current', t.dataset.v === actif ? 'page' : 'false'));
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
// Sélecteur d'équipes (téléphone) : même geste que les filtres, on tire la poignée vers le bas (ou on la touche) pour refermer
{
  const m = $('#eqmenu'); let y0 = null, dy = 0, g = null;
  const fermer = () => { fermerMenu(); const b = $('#eqb [data-menu]'); if (b) b.focus({ preventScroll: true }); };
  m.addEventListener('pointerdown', e => { g = e.target.closest('.eqgrab'); if (!g) return; y0 = e.clientY; dy = 0; m.style.transition = 'none'; g.setPointerCapture(e.pointerId); });
  m.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); m.style.transform = `translateY(${dy}px)`; });
  const end = () => { if (y0 === null) return; y0 = null; m.style.transition = ''; m.style.transform = ''; if (dy > 70 || dy < 6) fermer(); };
  m.addEventListener('pointerup', end); m.addEventListener('pointercancel', end);
}
$('#fgo').addEventListener('click', () => { closeSheet(); window.scrollTo({ top: 0 }); });
const resetF = () => { Object.assign(F, { cat: 'ALL', team: 'ALL', loc: 'ALL', st: 'ALL', past: false }); save(); bars(); planning(); };
$('#freset').addEventListener('click', resetF);
$('#fresetd').addEventListener('click', () => { resetF(); $('#catBar .chip').focus({ preventScroll: true }); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (MENU) { fermerMenu(); $('#eqb [data-menu]').focus(); return; }
  closeSheet(); $('#fab').focus({ preventScroll: true });
});
const folds = () => document.querySelectorAll('.foldbox').forEach(d => { d.open = !MOB.matches; });
(MOB.addEventListener ? MOB.addEventListener.bind(MOB) : MOB.addListener.bind(MOB))('change', () => { closeSheet(); folds(); planning(); weekend(); });
folds();
document.addEventListener('click', e => {
  if (MENU && (!e.target.closest('#eqmenu,[data-menu]') || e.target.closest('.eqall'))) fermerMenu();
  const t = e.target.closest('[data-pick],[data-menu],[data-sub],[data-pvue],[data-printqr],[data-share],[data-lu],[data-rtdl],[data-rtpartage]'); if (!t) return;
  if (t.dataset.lu !== undefined) { masquer(t.dataset.lu); return; }
  if (t.dataset.menu !== undefined) { MENU = !MENU; entete(teamsAll()); $('#eqb [data-menu]').focus(); return; }
  if (t.dataset.pick !== undefined) {
    const x = t.dataset.pick, menu = !!t.closest('#eqmenu');
    if (MY.includes(x)) MY = MY.filter(y => y !== x); else if (MY.length < 2) MY = [...MY, x]; else return;
    saveMy(); equipe(); entrPub();
    const n = menu && MY.length ? document.querySelector('#eqmenu [data-pick="' + CSS.escape(x) + '"]') : null; if (n) n.focus();
    return;
  }
  if (t.dataset.sub) { SUB = t.dataset.sub; store.set('sous', SUB); equipe(); t.focus(); haut(); return; }
  if (t.dataset.pvue) { PE.vue = t.dataset.pvue; store.set('vue-entr', PE.vue); entrPub(); return; }
  if (t.dataset.rtdl || t.dataset.rtpartage) { imageRetro(t.dataset.rtdl || t.dataset.rtpartage, !!t.dataset.rtpartage); return; }
  if (t.dataset.printqr) { printQr(t.dataset.printqr); return; }
  if (t.dataset.share) { navigator.share({ title: 'Calendrier ' + code(t.dataset.share) + ' · ASA Maisons-Alfort Handball', url: lienEq(t.dataset.share) }).catch(() => { }); }
});
// jour et salle des vues d'entraînements (mêmes boutons que dans l'admin)
document.addEventListener('click', e => {
  const b = e.target.closest('#v-entrainements button[data-jour],#v-entrainements button[data-salle]'); if (!b) return;
  if (b.dataset.jour) PE.jour = +b.dataset.jour; else PE.salle = b.dataset.salle;
  entrPub();
  const att = b.dataset.jour ? 'data-jour' : 'data-salle', n = document.querySelector('#v-entrainements [' + att + '="' + CSS.escape(b.getAttribute(att)) + '"]'); if (n) n.focus();
});
$('#pEntMineC').addEventListener('change', entrPub);
// Écrire au responsable planning : messagerie de l'appareil (adresse dans reglages.js)
document.querySelectorAll('[data-contact]').forEach(a => { a.href = 'mailto:' + CONTACT + '?subject=' + encodeURIComponent('Calendrier ASA Handball'); });
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-c],[data-loc],[data-st],[data-copy],[data-day]'); if (!t) return;
  if (t.dataset.copy) {
    try { await navigator.clipboard.writeText(t.dataset.copy); if (t.classList.contains('ico')) { const h = t.innerHTML; t.innerHTML = ICO.ok; t.classList.add('done'); setTimeout(() => { t.innerHTML = h; t.classList.remove('done'); }, 1600); } else t.textContent = t.dataset.copy.startsWith(SITE) ? 'Lien copié' : 'Adresse copiée'; }
    catch { prompt('Adresse de l\'agenda :', t.dataset.copy); }
    return;
  }
  if (t.dataset.day) { W.day = t.dataset.day; weekend(); return; }
  if (t.dataset.c) { F.cat = t.dataset.c; F.team = 'ALL'; } else if (t.dataset.loc) F.loc = t.dataset.loc; else F.st = t.dataset.st;
  save(); bars(); planning();
});
ETROIT.addEventListener('change', () => bars());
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
    const [p0, s, gc, x, en, cl, ch] = await Promise.all([(pre.p || fetch('data/planning.json', { cache: 'no-cache' })).then(r => r.json()), j('s', 'data/settings.json'), j('g', 'data/google.json'), j('f', 'data/ffhb.json'), j('e', 'data/entrainements.json'), j('c', 'data/classements.json'), j('h', 'data/changes.json')]);
    ENT = en && en.equipes ? en : null; CLS = cl || {}; CHG = ch || {};
    const p = withExt(p0, x);
    UP = (p.up || []).map(enrich); PAST = (p.past || []).map(enrich); META = p; GCAL = gc || {};
    // Créneaux provisoires : les mêmes propositions que dans l'admin, pour les matchs à domicile pas encore fixés
    try { UP = avecCreneaux(UP, analyse(UP, s.indispos || [], TODAY, null, s.decides || []).sug, TODAY); } catch (e) { /* sans propositions */ }
    IND = new Map((s.indispos || []).map(i => [i.d, i.m + (i.de ? ' (' + i.de.replace(':00', 'h') + (i.a ? '-' + i.a.replace(':00', 'h') : ' et après') + ')' : '')]));
    head(); bars(); planning(); weekend(); route(); equipe(); entrPub(); agendaClub();
    // la page peut rester ouverte : à chaque coup d'envoi, la tuile « Prochain match » passe au suivant ; après minuit, la page se recharge (tout dépend de la date du jour)
    const etat = () => prochainsFixes(UP, TODAY)[0]?.code + '|' + UP.filter(m => enCours(m)).map(m => m.code).join(',');
    let vu = etat();
    setInterval(() => { if (today() !== TODAY) { location.reload(); return; } const k = etat(); if (k === vu) return; vu = k; planning(); weekend(); equipe(); if (!$('#v-match').hidden) fiche(); }, 30000);
  } catch (err) {
    $('#weeks').innerHTML = '<p class="empty">Le calendrier n\'a pas pu être chargé. Réessayez dans un instant.</p>';
  }
})();

// mémorise si la dernière action vient de la souris ou du clavier (le liseré de focus des filtres ne sert qu'au clavier)
for (const [ev, v] of [['pointerdown', 'mouse'], ['keydown', 'key']]) document.addEventListener(ev, () => { document.documentElement.dataset.input = v; }, true);
document.addEventListener('change', e => { if (e.target.matches('.filters select') && document.documentElement.dataset.input === 'mouse') e.target.blur(); });
