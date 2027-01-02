import { saisonDe, analyse, avecCreneaux, nomCourt, nomActuel, CATS, TEAM_CAT_ORDER, esc, withExt, enrich, today, wkOf, wkLabel, stOf, slug, sortTeams, fd, D, JOURS_L, MOIS, shade, catShade, catEquipe, couleursBandeau, BANDEAU_DUO, BANDEAU_CLUB, changementsRecents, sty, dow, ancre, cherche, ics, weekendsJoues, changementsClub, resultatsWeekend, texteResultats, retroEquipe, prochainsFixes, enCours, pictoSvg } from './model.js';
import { chiffresRetro, courbeSaison, ficheMatch } from './matchs.js';
import { dessinerRetro, fichierRetro } from './retro.js';
import { ficheHtml, sousTitreMatch, resultatsHtml, saisonHtml, sousTitreSaison } from './pages-matchs.js';
import { ICO, PIC, bandeauHtml, titreEquipes, sousTitreEquipes, bloc, sortPending, palaisHtml, weeksHtml, legendHtml, weekendHtml, weekendResteHtml, teamHtml, matchsAVenir, prochainEq, joues, resultatsEq, classementHtml, sourceClassement, changementsHtml, TY_CHANGEMENT } from './ui.js';
import { DESSINS } from './dessins.js';
import { entrainementsHtml, creneauxEquipes, annulationsHtml, VUES } from './entrainements-public.js';
import { CONGES, CONTACT, SITE, JOURS_CHANGEMENTS, JOURS_JOURNAL } from './reglages.js';
import qrcode from './vendor/qrcode.js';

const $ = s => document.querySelector(s);
const TODAY = today(), CUR = wkOf(TODAY);
let UP = [], PAST = [], IND = new Map(), META = {}, GCAL = {}, ENT = null, CLS = {}, CHG = {}, ANN = [], JOURNAL = [];
const store = { get(k) { try { return JSON.parse(localStorage.getItem('asa-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('asa-' + k, JSON.stringify(v)); } catch { } } };
const TOUT = { cat: 'ALL', team: 'ALL', loc: 'ALL', st: 'ALL', past: false };
const F = Object.assign({}, TOUT, store.get('filtres') || {});
const W = { wk: null };
const MOB = window.matchMedia('(max-width:699px)');
// Appareil : chacun n'a que le bouton d'agenda qui fonctionne chez lui
const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), ANDROID = /Android/i.test(UA);
// Mes équipes : deux au plus, retenues sur l'appareil (ancien réglage à une équipe et anciens noms « U13 · équipe 1 » repris)
let MY = (() => { const v = store.get('equipes'); if (Array.isArray(v)) return v.slice(0, 2).map(nomActuel); const o = store.get('equipe'); return o ? [nomActuel(o)] : []; })();
const saveMy = () => store.set('equipes', MY);
if (JSON.stringify(MY) !== JSON.stringify(store.get('equipes'))) saveMy();
// Remplace le contenu d'une zone sans perdre la place du clavier (même bouton, repéré par son premier attribut data-…)
function poser(sel, html) {
  const el = $(sel), a = document.activeElement, at = el.contains(a) && [...a.attributes].find(x => x.name.startsWith('data-') || x.name === 'id');
  el.innerHTML = html;
  // un même bouton peut exister en deux exemplaires (téléphone, ordinateur) : celui qui est visible
  const n = at && [...el.querySelectorAll(`[${at.name}="${CSS.escape(at.value)}"]`)].find(x => x.getClientRects().length); if (n) n.focus({ preventScroll: true });
}

/* ---------- liens d'agenda ---------- */
function links(s) {
  const https = new URL('ics/' + s + '.ics', location.href).href, webcal = https.replace(/^https?:/, 'webcal:');
  const google = GCAL[s] ? 'https://calendar.google.com/calendar/u/0?cid=' + encodeURIComponent(btoa(GCAL[s])) : 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(webcal);
  return { https, webcal, google };
}

/* ---------- date de mise à jour ---------- */
function majTxt() {
  if (!META.importedAt) return;
  const d = new Date(META.importedAt), now = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const n = Math.round((day(now) - day(d)) / 864e5), h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const court = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  for (const el of document.querySelectorAll('[data-maj]')) { el.innerHTML = `<i></i><span><em>Mis à jour le </em>${court}</span>${JOURNAL.length ? PIC.bas(14) : ''}`; el.classList.toggle('chg', JOURNAL.length > 0); el.disabled = !JOURNAL.length; el.title = `Mis à jour le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à ${h}`; el.classList.toggle('old', n > 1); el.hidden = false; }
}

/* ---------- haut de page : bandeau puis bande, les mêmes sur toutes les pages ---------- */
const code = t => nomCourt(t, { seniors: false });
const onglet = (attrs, texte, { actif = false, avant = '', apres = '', role = '' } = {}) => `<button type="button" ${attrs}${role ? ` role="${role}" aria-selected="${actif}"` : ` aria-pressed="${actif}"`}>${avant}<span>${texte}</span>${apres}</button>`;
const teamsAll = () => sortTeams([...UP, ...PAST]);
// Équipes suivies dans l'ordre d'affichage (N2, Seniors, U18, U13, U11 ; A puis B puis C)
const suivies = () => { const ts = teamsAll(); return MY.slice().sort((a, b) => ts.findIndex(t => t.team === a) - ts.findIndex(t => t.team === b)); };
let MENU = null, SUB = ['matchs', 'classement', 'infos'].includes(store.get('sous')) ? store.get('sous') : 'matchs';
const nomPage = () => MY.length > 1 ? 'Mes équipes' : MY.length ? code(MY[0]) : 'Mon équipe';
const cat = t => catEquipe(t), cats = l => Object.fromEntries(l.map(t => [t, cat(t)]));
// Dates d'un onglet de la bande : « 9-10 janv. », « 30-1 mai » quand le week-end est à cheval sur deux mois
const courtWk = k => { const L = wkLabel(k); return L.big.includes('–') ? `${D(L.sat).getUTCDate()}-${D(L.sun).getUTCDate()} ${MOIS[D(L.sun).getUTCMonth()]}` : L.big; };
const HAUT = {
  'mon-equipe'() {
    if (!MY.length) return { titre: 'Mon équipe', sous: 'Quelle équipe suivez-vous ?', dessin: DESSINS.equipe, c: BANDEAU_CLUB, bande: `<a href="#calendrier">${PIC.cal}<span>Voir tout le club</span></a>` };
    const l = suivies(), duo = l.length > 1, c = duo ? BANDEAU_DUO : couleursBandeau(cat(l[0]), l[0]);
    const rows = ((CLS.equipes || {})[l[0]] || {}).rows || [], nous = rows.find(r => r.nous);
    return { titre: titreEquipes(l, { cats: cats(l), ouvert: !!MENU }), c, dessin: DESSINS.equipe,
      sous: UP.length ? sousTitreEquipes(l, { nx: prochainEq(l, UP, TODAY), n: matchsAVenir(l, UP, TODAY).length, rang: nous && nous.p, TODAY }) : '',
      bande: [['matchs', 'Matchs'], ['classement', 'Classement'], ['infos', 'Infos']].map(([v, t]) => onglet(`data-sub="${v}"`, t, { actif: SUB === v, role: 'tab' })).join('') };
  },
  calendrier: () => ({ titre: 'Calendrier', sous: 'Tous les matchs du club', dessin: DESSINS.calendrier(saisonDe(TODAY)), c: BANDEAU_CLUB, bande: bandeFiltres(), cls: 'filtres' }),
  'week-end'() {
    const ws = weeks(), i = ws.indexOf(W.wk), b = (k, id, g) => k ? onglet(`id="${id}" data-wk="${k}" aria-label="Week-end ${g ? 'précédent' : 'suivant'}, ${esc(wkLabel(k).big)}"`, esc(courtWk(k)), { avant: g ? PIC.gauche : '', apres: g ? '' : PIC.droite }) : '<span class="vide"></span>';
    return { titre: 'Week-end', sous: W.wk && W.wk < CUR ? 'Les résultats du club' : 'Les matchs du club, jour par jour', dessin: DESSINS.weekend, c: BANDEAU_CLUB, bande: i < 0 ? '' : b(ws[i - 1], 'wPrev', true) + `<span class="actif" aria-current="date">${esc(courtWk(W.wk))}</span>` + b(ws[i + 1], 'wNext', false) };
  },
  entrainements: () => ({ titre: 'Entraînements', sous: 'La semaine type du club', dessin: DESSINS.entrainements, c: BANDEAU_CLUB, cls: 'cinq', bande: VUES.map(([v, t]) => onglet(`data-pvue="${v}"`, t, { actif: PE.vue === v })).join('') }),
  match() {
    const f = UP.length || PAST.length ? ficheMatch(FM.code, UP, PAST) : null, m = f && f.m, r = retour('Calendrier', '#calendrier');
    if (!m) return { titre: 'Le match', sous: '', dessin: DESSINS.match, c: BANDEAU_CLUB, bande: r };
    return { titre: 'Le match', sous: sousTitreMatch(m), dessin: DESSINS.match, c: couleursBandeau(m.k, m.team), bande: r + (m.dated && !f.score && m.le >= TODAY ? onglet(`data-ics="${esc(m.code)}"`, 'Agenda', { avant: PIC.cloche }) : '') + onglet(`data-fpartage="${esc(m.code)}"`, 'Partager', { avant: PIC.partage }) };
  },
  saison: () => ({ titre: 'La saison', sous: CLS.equipes ? sousTitreSaison(CLS.equipes, TODAY) : '', dessin: UP.length || PAST.length ? DESSINS.saison(courbeSaison(PAST, TODAY)) : '', c: BANDEAU_CLUB, bande: retour(MY.length ? 'Classement' : 'Mon équipe', '#mon-equipe') })
};
function haut() {
  const v = document.body.dataset.view, h = HAUT[v](), b = $('#bande'), r = document.documentElement.style;
  poser('#bandeau', bandeauHtml(h)); poser('#bande', h.bande);
  b.className = 'bande' + (h.cls ? ' ' + h.cls : ''); b.removeAttribute('role'); if (v === 'mon-equipe' && MY.length) b.setAttribute('role', 'tablist');
  r.setProperty('--bande', h.c.bande); r.setProperty('--actif', h.c.actif); r.setProperty('--encre', h.c.encre);
  $('#tabEq').textContent = nomPage();
}

/* ---------- Calendrier : filtres ---------- */
// Recherche (club adverse ou gymnase) : pas retenue d'une visite à l'autre, et elle porte sur toute la saison, matchs passés compris
const saisi = () => $('#q').value.trim();
const okf = (m, past) => (!saisi() || cherche(saisi(), m)) && (F.cat === 'ALL' || m.k === F.cat) && (F.team === 'ALL' || m.team === F.team) && (F.loc === 'ALL' || (F.loc === 'H') === m.home) && (F.st === 'ALL' || stOf(m, past) === F.st);
const LIEUX = [['ALL', 'Tous'], ['H', 'Domicile'], ['A', 'Extérieur']];
const nbFiltres = () => (F.cat !== 'ALL') + (F.team !== 'ALL') + (F.st !== 'ALL') + F.past;
const options = l => l.map(([v, t, on]) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`).join('');
function donneesFiltres() {
  const teams = sortTeams(UP.filter(m => F.cat === 'ALL' || m.k === F.cat)); if (UP.length && F.team !== 'ALL' && !teams.some(t => t.team === F.team)) F.team = 'ALL';
  const n = { done: 0, todo: 0, wait: 0 }; for (const m of UP) if ((F.cat === 'ALL' || m.k === F.cat) && (F.team === 'ALL' || m.team === F.team) && (F.loc === 'ALL' || (F.loc === 'H') === m.home) && (!m.dated || m.le >= TODAY)) n[stOf(m, 0)]++;
  // équipe choisie : sa catégorie s'allume aussi
  return { teams, n, cat: F.cat === 'ALL' && F.team !== 'ALL' ? catEquipe(F.team) : F.cat, ks: TEAM_CAT_ORDER.filter(k => UP.some(m => m.k === k)) };
}
const STATUTS = [['done', 'Fixés'], ['todo', 'Provisoires'], ['wait', 'Sans date']];
const catsHtml = ({ ks, cat: c }) => ks.map(k => { const [f, t] = catShade(k); return `<button type="button" class="fcat" data-c="${k}" aria-pressed="${c === k}" style="--c:${f};--t:${t}"><span>${esc(nomCourt(CATS[k][0]))}</span></button>`; }).join('');
// Bande : sur téléphone, le lieu et « Filtrer » ; sur ordinateur, tous les filtres
function bandeFiltres() {
  const d = donneesFiltres(), nf = nbFiltres(), eq = F.team !== 'ALL' ? shade(catEquipe(F.team), F.team) : null, st = STATUTS.find(x => x[0] === F.st);
  const liste = (id, nom, on, opts, style = '') => `<label class="liste ordi${on ? ' on' : ''}"${style ? ` style="${style}"` : ''}><span>${esc(nom)}</span>${PIC.bas(18)}<select id="${id}" aria-label="${id === 'team' ? 'Équipe' : 'Matchs'}">${options(opts)}</select></label>`;
  return LIEUX.map(([v, t]) => onglet(`data-loc="${v}"`, t, { actif: F.loc === v })).join('')
    + `<button type="button" id="fab" class="tel" aria-haspopup="dialog" aria-expanded="false" aria-controls="fsheet">${nf ? '' : PIC.filtre}<span>Filtrer</span>${nf ? `<b class="nb">${nf}</b>` : ''}</button>` /* le nombre prend la place du dessin : les deux ne tiennent pas à côté de la loupe */
    + `<button type="button" class="icone tel" data-loupe aria-pressed="${!$('#qbox').hidden}" aria-controls="qbox" aria-label="Chercher un club ou un gymnase">${PIC.loupe}</button>`
    + `<span class="ordi groupe">${catsHtml(d)}</span>`
    + liste('team', eq ? code(F.team) : 'Équipe', eq, [['ALL', 'Toutes les équipes', !eq], ...d.teams.map(t => [t.team, code(t.team), t.team === F.team])], eq ? `--c:${eq[0]};--t:${eq[1]}` : '')
    + liste('stSel', st ? st[1] : 'Matchs', st, [['ALL', 'Tous les matchs', !st], ...STATUTS.map(([v, t]) => [v, `${t} (${d.n[v]})`, F.st === v])])
    + `<button type="button" class="ordi icone" data-loupe aria-pressed="${!$('#qbox').hidden}" aria-controls="qbox" aria-label="Chercher un club ou un gymnase" title="Chercher">${PIC.loupe}</button>`
    + `<button type="button" class="ordi icone" data-passe aria-pressed="${F.past}" aria-label="Semaines passées" title="Afficher les semaines passées">${PIC.passe}</button>`
    + `<details class="ordi legende"><summary title="Légende" aria-label="Légende">${PIC.info}</summary><div>${legendHtml(UP)}</div></details>`
    + (nf || F.loc !== 'ALL' ? `<button type="button" class="ordi icone" data-effacer aria-label="Tout effacer" title="Tout effacer">${PIC.croix}</button>` : '');
}
// Panneau de filtres du téléphone
function feuille() {
  const d = donneesFiltres(), nm = UP.filter(m => okf(m, 0) && (!m.dated || m.le >= TODAY)).length, eq = F.team !== 'ALL' ? shade(catEquipe(F.team), F.team) : null;
  const seg = (a, l, v) => `<div class="seg${l.length > 3 ? ' n4' : ''}">${l.map(([x, t]) => `<button type="button" data-${a}="${x}" aria-pressed="${v === x}">${t}</button>`).join('')}</div>`;
  poser('#fcorps', `<div class="feuille-t"><h2>Filtres</h2><button type="button" data-effacer${nbFiltres() || F.loc !== 'ALL' ? ' class="on"' : ''}>Réinitialiser</button></div>
  <b>Catégorie</b><div class="fcats">${catsHtml(d)}</div>
  <b>Équipe</b><label class="fsel"${eq ? ` style="${sty(eq)}"` : ''}><select id="teamF" aria-label="Équipe">${options([['ALL', 'Toutes les équipes', !eq], ...d.teams.map(t => [t.team, code(t.team), t.team === F.team])])}</select>${PIC.bas(20)}</label>
  <b>Lieu</b>${seg('loc', [LIEUX[0], ['H', pictoSvg(true, 18) + 'Domicile'], ['A', pictoSvg(false, 18) + 'Extérieur']], F.loc)}
  <b>Matchs</b>${seg('st', [['ALL', 'Tous'], ['done', 'Fixés'], ['todo', 'Provis.'], ['wait', 'Sans date']], F.st)}
  <label class="evmine"><input type="checkbox" data-passe${F.past ? ' checked' : ''}><i class="tgl" aria-hidden="true"></i><span>Voir aussi les semaines passées</span></label>
  <button type="button" class="btn pri" id="fgo">Voir ${nm} match${nm > 1 ? 's' : ''}</button>`);
}
function planning() { $('#weeks').innerHTML = weeksHtml(UP.filter(m => okf(m, 0)), PAST.filter(m => okf(m, 1)), { TODAY, showPast: F.past || !!saisi(), ind: IND, tous: UP }); feuille(); }
function filtrer(o) { Object.assign(F, o); store.set('filtres', F); donneesFiltres(); planning(); haut(); }

// Champ de recherche : caché tant qu'on n'a pas touché la loupe ; le refermer efface la recherche
function chercher(ouvert) {
  $('#qbox').hidden = !ouvert; if (!ouvert) $('#q').value = '';
  planning(); haut(); if (ouvert) { remonter(); $('#q').focus({ preventScroll: true }); }
}

/* ---------- Week-end ---------- */
// Week-ends passés (leurs résultats), puis semaine en cours et suivantes (les horaires)
const weeks = () => [...new Set([...weekendsJoues(PAST).filter(w => w < CUR), ...UP.filter(m => m.wk >= CUR).map(m => m.wk)])].sort();
function weekend() {
  const ws = weeks(); if (!ws.length) { $('#wCal').innerHTML = '<p class="rien">Aucun match à venir.</p>'; return; }
  if (!W.wk || !ws.includes(W.wk)) W.wk = ws.find(w => w >= CUR) || ws[ws.length - 1];
  if (W.wk < CUR) { $('#wCal').innerHTML = resultatsHtml(W.wk, { up: UP, past: PAST, TODAY }); return; }
  const L = wkLabel(W.wk), all = UP.filter(m => m.wk === W.wk), jour = m => m.dated ? m.le : m.sug ? m.sug.d : '';
  // Match en semaine (rare) : un jour de plus, avant le samedi ou après le dimanche
  const jours = [...new Set([...all.map(jour).filter(Boolean), L.sat, L.sun])].sort();
  $('#wCal').innerHTML = palaisHtml(W.wk, all, IND) + jours.map(d => weekendHtml(all.filter(m => jour(m) === d), d)).join('') + weekendResteHtml(sortPending(all.filter(m => !jour(m))));
}

/* ---------- Mon équipe ---------- */
const SEN = t => cat(t.team) === 'N2' || cat(t.team) === 'SEN', groupes = ts => [['Seniors', ts.filter(SEN)], ['Jeunes', ts.filter(t => !SEN(t))]].filter(g => g[1].length);
// Première visite : tuiles pleines aux couleurs des équipes
const pickerHtml = ts => `<p class="intro">Le site s'ouvrira ensuite directement sur elle, sur cet appareil. Vous pourrez en suivre deux.</p>`
  + groupes(ts).map(([t, l]) => bloc(t, `<div class="equipes">${l.map(x => `<button type="button" data-suivre="${esc(x.team)}" style="${sty(shade(x.k, x.team))}">${esc(code(x.team))}</button>`).join('')}</div>`)).join('');
// Ensuite : cases à cocher sous le nom de l'équipe (volet qui monte du bas sur téléphone), deux équipes au plus. MENU : équipes cochées, appliquées en refermant.
function menuHtml(ts) {
  return `<div class="poignee"></div><div class="feuille-t"><h2>Mes équipes</h2><span>deux au plus</span></div>`
    + groupes(ts).map(([t, l]) => `<b>${t}</b><div class="cases">${l.map(x => { const s = shade(x.k, x.team), on = MENU.includes(x.team), off = !on && MENU.length > 1; return `<button type="button" data-pick="${esc(x.team)}" aria-pressed="${on}"${off ? ' aria-disabled="true"' : ''} style="--c:${s[0]};--t:${s[1]}"><i>${on ? PIC.coche : ''}</i>${esc(code(x.team))}</button>`; }).join('')}</div>`).join('')
    + `<button type="button" class="btn pri" data-valider${MENU.length ? '' : ' disabled'}>${MENU.length > 1 ? 'Voir mes équipes' : MENU.length ? 'Voir mon équipe' : 'Choisissez une équipe'}</button><a href="#calendrier">Voir tout le club</a>`;
}
const bloquer = () => {
  const filtres = $('#fsheet').classList.contains('open'), journal = !$('#fchg').hidden;
  document.body.style.overflow = filtres || ((MENU || journal) && MOB.matches) ? 'hidden' : '';
  $('#voile').hidden = !MENU && !filtres && !journal;
};
/* ---------- « Ce qui a changé » : volet du bas sur téléphone, bulle sous la date sur ordinateur ---------- */
const dateVisible = () => [...document.querySelectorAll('[data-maj]')].find(x => x.offsetParent || x.getClientRects().length);
function placerChg() {
  const p = $('#fchg'), d = dateVisible();
  if (p.hidden || MOB.matches || !d) { p.style.top = p.style.right = p.style.maxHeight = ''; return; }
  const r = d.getBoundingClientRect(), top = Math.max(8, r.bottom + 4);
  p.style.top = top + 'px'; p.style.right = Math.max(8, document.documentElement.clientWidth - r.right) + 'px'; p.style.maxHeight = `calc(100vh - ${top + 16}px)`;
}
function ouvrirChg() {
  fermerMenu(); closeSheet();
  const p = $('#fchg'); poser('#fchg', changementsHtml(JOURNAL)); p.hidden = false; p.scrollTop = 0;
  document.querySelectorAll('[data-maj]').forEach(x => x.setAttribute('aria-expanded', 'true'));
  placerChg(); bloquer(); p.focus({ preventScroll: true });
}
function fermerChg() {
  if ($('#fchg').hidden) return;
  $('#fchg').hidden = true; document.querySelectorAll('[data-maj]').forEach(x => x.setAttribute('aria-expanded', 'false')); bloquer();
}
function ouvrirMenu() { MENU = MY.slice(); poser('#eqmenu', menuHtml(teamsAll())); $('#eqmenu').hidden = false; bloquer(); haut(); }
// Referme la liste des équipes, rend le défilement à la page et suit les équipes cochées (aucune : rien ne change)
function fermerMenu() {
  if (!MENU) return;
  const l = MENU; MENU = null; $('#eqmenu').hidden = true; bloquer();
  if (l.length && l.join() !== MY.join()) { MY = l; saveMy(); equipe(); entrPub(); }
  haut();
}
const VACS = CONGES.filter(c => /^Vacances/.test(c.m));
const infoHtml = (id, h) => `<p class="info ferme"><span>${h}</span><button type="button" data-lu="${esc(id)}" aria-label="Masquer cette information" title="Masquer">${PIC.croix}</button></p>`;
function alertesEq(teams) {
  const out = [], lus = store.get('lus') || [], v = VACS.find(c => c.du <= TODAY && TODAY <= c.au);
  if (v && !lus.includes('vac|' + v.du)) { const d = D(v.au); out.push(infoHtml('vac|' + v.du, `<b>${esc(v.m)}</b> jusqu'au ${JOURS_L[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} : vérifiez les entraînements auprès du coach.`)); }
  // derniers changements du calendrier de l'équipe : import de JOURS_CHANGEMENTS jours au plus, match pas encore passé, pas masqué par le visiteur (croix, mémorisé sur cet appareil)
  for (const c of changementsRecents(CHG, teams, TODAY, JOURS_CHANGEMENTS, lus)) {
    const d = D(c.at.slice(0, 10)), h = (/ à (\d\d:\d\d)/.exec(c.txt || '') || [])[1];
    out.push(infoHtml(c.id, `<b>${TY_CHANGEMENT[c.ty] || TY_CHANGEMENT.modif}</b> le ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} : ${teams.length > 1 ? esc(code(c.team)) + ' ' : ''}${c.home ? 'contre' : 'à'} ${esc(c.opp)}, ${c.le && h ? `${fd(c.le)} à ${h}` : esc(String(c.txt || '').replace(/ · .*$/, ''))}.`));
  }
  return out.length ? `<div class="alertes">${out.join('')}</div>` : '';
}
// Croix : mémorise l'information comme lue sur cet appareil (60 derniers identifiants gardés)
function masquer(id) { store.set('lus', [...new Set([...(store.get('lus') || []), id])].slice(-60)); equipe(); }
function equipe() {
  const ts = teamsAll(); MY = MY.filter(x => ts.some(t => t.team === x));
  $('#eqpick').hidden = !!MY.length; for (const [id, v] of [['#eqm', 'matchs'], ['#eqc', 'classement'], ['#eqi', 'infos']]) $(id).hidden = !MY.length || SUB !== v;
  if (!MY.length) { $('#eqpick').innerHTML = pickerHtml(ts); return; }
  const teams = suivies(), C = CLS.equipes || {};
  if (SUB === 'matchs') $('#eqm').innerHTML = alertesEq(teams) + teamHtml(teams, UP, PAST, TODAY);
  if (SUB === 'classement') {
    const src = sourceClassement(teams.map(t => C[t])) + `<a class="lien" href="#saison">${PIC.coupe}<b>La saison du club</b>${PIC.droite}</a>`, cl = teams.map(t => classementHtml(t, cat(t), C[t])).join('');
    // une équipe : ses derniers résultats à côté sur ordinateur
    $('#eqc').innerHTML = teams.length > 1 ? `<div class="colonnes">${cl}</div>${src}` : `<div class="colonnes">${cl}<div class="pile"><div class="ordi">${resultatsEq(joues(teams, PAST).slice(0, 5), 'une')}</div>${src}</div></div>`;
  }
  if (SUB === 'infos') { $('#eqi').innerHTML = infosHtml(teams); }
}
// Lien à envoyer : la page de partage de l'équipe (scripts/partage.mjs), qui donne l'aperçu WhatsApp et ouvre le site.
// Le QR code imprimé garde l'adresse directe : il reste valable même quand l'équipe n'a plus de match.
const lienEq = t => SITE + encodeURIComponent(code(t)) + '/';
const lienQr = t => SITE + '#' + encodeURIComponent(code(t));
function qrSvg(text, px) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  return `<svg class="qr" width="${px}" height="${px}" viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="QR code"><rect width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#10223a"/></svg>`;
}
const carreNom = (nom, s) => `<span class="tuile-c" style="${sty(s)}"><b>${esc(nom)}</b></span>`;
// Agenda d'une équipe ou du club : un bouton selon l'appareil (iPhone : abonnement ; ordinateur : Google Agenda ; Android : mode d'emploi), et l'adresse à copier
function agendaHtml(nom, s, sl) {
  const L = links(sl), t = '<span>Ajouter les matchs</span>';
  return `<div class="tuile action">${carreNom(nom, s)}<div class="tuile-a">${ANDROID ? `<button type="button" class="btn pri" data-aide>${t}</button>` : `<a class="btn pri" href="${esc(IOS ? L.webcal : L.google)}"${IOS ? '' : ' target="_blank" rel="noopener"'}>${t}</a>`}<button type="button" class="btn carre" data-copy="${esc(L.https)}" aria-label="Copier l'adresse de l'agenda ${esc(nom)}" title="Copier l'adresse de l'agenda">${PIC.copie}</button></div></div>`;
}
const AIDE = `<details class="aide"><summary>Comment faire</summary>
 <p><b>iPhone</b> : touchez « Ajouter les matchs », puis « S'abonner ». Dans Réglages, Calendrier, Comptes, Calendriers avec abonnement, vous pouvez choisir « Toutes les heures » pour recevoir les changements plus vite.</p>
 <p><b>Android</b> : l'ajout se fait une seule fois, depuis un ordinateur. Ouvrez cette page sur un ordinateur connecté au même compte Google que votre téléphone, cliquez sur « Ajouter les matchs », puis confirmez « Ajouter ». L'agenda apparaît ensuite dans l'application d'agenda du téléphone. S'il n'apparaît pas, activez-le dans la liste des agendas de l'application (dans Google Agenda : menu ☰, Paramètres, nom de l'agenda, « Synchroniser »).</p>
 <p><b>Autre application</b> (Outlook, Thunderbird, Calendrier du Mac…) : copiez l'adresse de l'agenda avec le bouton à droite, puis collez-la dans « S'abonner à un agenda » ou « Ajouter par URL ».</p></details>`;
function infosHtml(teams) {
  const s = t => shade(cat(t), t), cr = creneauxEquipes(ENT, teams), retros = teams.map(t => retroHtml(t)).filter(Boolean);
  return `${ENT ? annulationsHtml(ANN, ENT.salles, TODAY, teams) : ''}<div class="colonnes">${bloc('Les matchs dans mon agenda', `<p class="petit">Les matchs s'ajoutent à l'agenda du téléphone et se mettent à jour tout seuls. Les entraînements n'y sont pas.</p>${teams.map(t => agendaHtml(code(t), s(t), slug(t))).join('')}${AIDE}`)}
  ${bloc('Entraînements', cr || '<p class="rien">Créneaux pas encore publiés.</p>', 'créneaux habituels')}
  ${bloc('Partager la page', teams.map(t => `<div class="tuile action">${carreNom(code(t), s(t))}<div class="tuile-a deux"><button type="button" class="btn pri" data-copy="${esc(lienEq(t))}">Copier le lien</button><button type="button" class="btn" data-printqr="${esc(t)}">Imprimer</button></div>${qrSvg(lienQr(t), 94)}</div>`).join(''), 'lien ou QR code')}
  ${retros.length ? bloc('La rétro', retros.join(''), esc(retroEquipe(teams.find(t => retroEquipe(t, PAST, TODAY)), PAST, TODAY).titre.replace(/^La /, ''))) : ''}</div>`;
}
// QR code imprimé seul (une page), pour l'entrée du gymnase ou le tableau d'affichage
function printQr(t) {
  let el = $('#pqr'); if (!el) { el = document.createElement('div'); el.id = 'pqr'; document.body.appendChild(el); }
  el.innerHTML = `<p class="pqc">ASA Maisons-Alfort Handball</p><h2>${esc(code(t))}</h2><p>Matchs, classement et entraînements de l'équipe</p>${qrSvg(lienQr(t), 420)}<p class="pqu">${esc(lienQr(t).replace(/^https?:\/\//, ''))}</p>`;
  document.body.classList.add('pqr'); const fin = () => { document.body.classList.remove('pqr'); removeEventListener('afterprint', fin); };
  addEventListener('afterprint', fin); window.print(); setTimeout(fin, 1500);
}

// Rétro de l'équipe : trois chiffres de la saison (à partir de trois matchs joués) ; l'image complète se partage ou se télécharge
function retroHtml(t) {
  const R = retroEquipe(t, PAST, TODAY); if (!R) return '';
  const partage = IOS || ANDROID;
  return `<div class="retro" style="${sty(shade(cat(t), t))}"><b>${esc(code(t))}</b><div>${chiffresRetro(R).slice(0, 3).map(([n, x]) => `<p><b>${esc(n)}</b>${esc(x.replace(/, .*/, ''))}</p>`).join('')}</div><button type="button" data-${partage ? 'rtpartage' : 'rtdl'}="${esc(t)}">${partage ? 'Partager' : 'Télécharger'} l'image</button></div>`;
}
async function imageRetro(t, partage) {
  const cv = document.createElement('canvas'), R = retroEquipe(t, PAST, TODAY), nom = fichierRetro(R);
  await dessinerRetro(cv, R, cat(t));
  cv.toBlob(b => {
    const f = new File([b], nom, { type: 'image/png' });
    if (partage && navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(() => { }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}

/* ---------- Entraînements ---------- */
const PE = { vue: VUES.some(v => v[0] === store.get('vue-entr')) ? store.get('vue-entr') : MOB.matches ? 'jour' : 'equipe', jour: dow(TODAY) >= 1 ? dow(TODAY) : 1, salle: '', vif: true };
function entrPub() { poser('#pEntr', ENT ? entrainementsHtml(ENT, PE, { mine: new Set(suivies()), vif: PE.vif, annules: ANN, today: TODAY }) : '<p class="rien">Planning des entraînements indisponible.</p>'); }

/* ---------- sous le Calendrier : agenda de tout le club, PDF ---------- */
function agendaClub() {
  const noir = ['#1f1f1f', '#fff'];
  $('#clubag').innerHTML = `<div class="colonnes">${bloc('Les matchs du club dans mon agenda', `<p class="petit">Les matchs de toutes les équipes, à jour tout seuls.</p>${agendaHtml('Club', noir, 'club')}${AIDE}`)}${bloc('Version PDF', `<p class="petit ordi">Tout le calendrier, à imprimer ou à partager.</p><div class="tuile action">${carreNom('PDF', noir)}<div class="tuile-a"><a class="btn" href="calendrier.pdf" target="_blank" rel="noopener">Ouvrir le calendrier</a></div></div>`, 'un mois par page')}</div>`;
}

/* ---------- pages des matchs : fiche (#match=CODE), saison ---------- */
const FM = { code: '' };
const ficheUrl = c => SITE + '#match=' + encodeURIComponent(c);
function fiche() { $('#pMatch').innerHTML = ficheHtml(FM.code, { up: UP, past: PAST, classements: CLS.equipes }); }
function saison() { $('#pSaison').innerHTML = saisonHtml(CLS.equipes); }
const PAGES = { match: fiche, saison };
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
// Retour : page précédente du site, sinon celle proposée (page ouverte par un lien partagé). Gardés dans l'historique du navigateur pour chaque
// page : `n`, nombre de pages du site ouvertes avant elle (il redescend quand on recule) ; `o`, nom de la page d'où l'on vient ; `t`, son onglet
let nav = 0, ori = '', oTab = '';
const lire = () => { const s = history.state || {}; nav = s.n || 0; ori = s.o || ''; oTab = s.t || ''; };
const adresse = h => history.replaceState({ n: nav, o: ori, t: oTab }, '', h);
lire(); adresse(''); // première page : sans repère, un retour jusqu'à elle passerait pour une page de plus
const nomVue = () => ({ 'mon-equipe': () => MY.length && SUB !== 'matchs' ? $(`#bande [data-sub=${SUB}]`)?.textContent || nomPage() : nomPage(), calendrier: () => 'Calendrier', 'week-end': () => W.wk ? courtWk(W.wk) : 'Week-end', entrainements: () => 'Entraînements', saison: () => 'La saison' }[document.body.dataset.view] || (() => 'Retour'))();
addEventListener('hashchange', () => { if (history.state && history.state.n != null) lire(); else { nav++; ori = nomVue(); oTab = actif(); adresse(location.hash); } });
const retour = (nom, href) => `<a href="${href}" data-retour>${PIC.gauche}<span>${esc(nav && ori ? ori : nom)}</span></a>`;

/* ---------- navigation ---------- */
const VIEWS = ['mon-equipe', 'calendrier', 'week-end', 'entrainements'];
let vuePrec = null;
// Onglet allumé : celui d'où l'on vient pour une fiche ou la saison
const actif = () => { const v = document.body.dataset.view; return v === 'match' ? oTab || 'calendrier' : v === 'saison' && MOB.matches ? 'mon-equipe' : v; };
// Lien d'une équipe (…/#U13A) : cette équipe seule, sur ses matchs ; retenue seulement si aucune n'était suivie (les choix de la personne restent) ; ancien onglet Agendas -> Mon équipe, Infos
function lienEquipe(h) {
  const t = teamsAll().find(x => [x.team, code(x.team)].some(n => n.toLowerCase() === h.toLowerCase()) || slug(x.team) === h);
  if (!t) return false;
  MY = [t.team]; if (!store.get('equipes')?.length) saveMy(); SUB = 'matchs'; store.set('sous', SUB); return true;
}
function route() {
  let h = ancre(location.hash);
  fermerMenu(); // bouton Retour avec la liste des équipes ouverte : sinon la page resterait bloquée (défilement coupé)
  closeSheet(); fermerChg();
  if (h.startsWith('match=')) { FM.code = h.slice(6); h = 'match'; }
  if (h === 'resultats') { h = 'week-end'; if (META.up) { W.wk = weekendsJoues(PAST).pop() || null; adresse('#week-end'); weekend(); } }
  if (h === 'agendas') { SUB = 'infos'; h = 'mon-equipe'; adresse('#mon-equipe'); if (UP.length) equipe(); }
  else if (h && !VIEWS.includes(h) && !PAGES[h] && UP.length && lienEquipe(h)) { h = 'mon-equipe'; adresse('#mon-equipe'); equipe(); entrPub(); }
  const v = VIEWS.includes(h) || PAGES[h] ? h : 'mon-equipe', cle = v === 'match' ? v + FM.code : v;
  if (vuePrec !== null && cle !== vuePrec) window.scrollTo(0, 0); /* nouvelle page : retour en haut */
  vuePrec = cle;
  if (META.up && PAGES[v]) PAGES[v]();
  for (const x of [...VIEWS, ...Object.keys(PAGES)]) $('#v-' + x).hidden = x !== v;
  document.body.dataset.view = v; haut();
  document.querySelectorAll('.rubs [data-v]').forEach(t => t.setAttribute('aria-current', t.dataset.v === actif() ? 'page' : 'false'));
}
// Après un changement dans la bande, la page repart du haut si la bande était collée en haut
const remonter = () => { const h = document.querySelector('.hautpage'), y = h.offsetTop + h.offsetHeight - $('#bande').getBoundingClientRect().top; if (scrollY > y) window.scrollTo(0, y); };

/* ---------- volets du téléphone : filtres, équipes (on tire la poignée vers le bas, ou on la touche, pour refermer) ---------- */
function openSheet() { feuille(); $('#fsheet').classList.add('open'); $('#fab').setAttribute('aria-expanded', 'true'); bloquer(); $('#fgo').focus({ preventScroll: true }); }
function closeSheet() { if (!$('#fsheet').classList.contains('open')) return; $('#fsheet').classList.remove('open'); $('#fab')?.setAttribute('aria-expanded', 'false'); bloquer(); }
for (const [el, fermer] of [[$('#fsheet'), closeSheet], [$('#eqmenu'), fermerMenu], [$('#fchg'), fermerChg]]) {
  let y0 = null, dy = 0;
  el.addEventListener('pointerdown', e => { const g = e.target.closest('.poignee'); if (!g) return; y0 = e.clientY; dy = 0; el.style.transition = 'none'; g.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); el.style.transform = `translateY(${dy}px)`; });
  const fin = () => { if (y0 === null) return; y0 = null; el.style.transition = el.style.transform = ''; if (dy > 70 || dy < 6) fermer(); };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
}
$('#voile').addEventListener('click', () => { closeSheet(); fermerMenu(); fermerChg(); });
window.addEventListener('scroll', placerChg, { passive: true });
window.addEventListener('resize', placerChg);
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const l = $('.legende[open]'); if (l) { l.open = false; l.querySelector('summary').focus(); }
  if (!$('#fchg').hidden) { fermerChg(); dateVisible()?.focus({ preventScroll: true }); }
  else if (MENU) { fermerMenu(); $('#bandeau [data-menu]').focus(); } else if ($('#fsheet').classList.contains('open')) { closeSheet(); $('#fab').focus({ preventScroll: true }); }
});
MOB.addEventListener('change', () => { closeSheet(); fermerMenu(); fermerChg(); });

/* ---------- clics ---------- */
document.addEventListener('click', async e => {
  const l = $('.legende[open]'); if (l && !l.contains(e.target)) l.open = false;
  if (e.target.closest('#eqmenu a')) { fermerMenu(); return; }
  if (e.target.closest('#fchg a')) { fermerChg(); return; }
  const t = e.target.closest('button,[data-retour]'); if (!t) return;
  const d = t.dataset;
  if (d.retour !== undefined) { if (nav) { e.preventDefault(); history.back(); } return; }
  if (d.maj !== undefined) { if ($('#fchg').hidden) ouvrirChg(); else fermerChg(); return; }
  if (d.menu !== undefined) { if (MENU) fermerMenu(); else ouvrirMenu(); return; }
  if (d.valider !== undefined) { fermerMenu(); $('#bandeau [data-menu]').focus({ preventScroll: true }); return; }
  if (d.pick) { if (MENU.includes(d.pick)) MENU = MENU.filter(x => x !== d.pick); else if (MENU.length < 2) MENU = [...MENU, d.pick]; else return; poser('#eqmenu', menuHtml(teamsAll())); return; }
  if (d.suivre) { MY = [d.suivre]; saveMy(); equipe(); entrPub(); haut(); window.scrollTo(0, 0); return; }
  if (d.lu !== undefined) { masquer(d.lu); return; }
  if (d.sub) { SUB = d.sub; store.set('sous', SUB); equipe(); haut(); remonter(); return; }
  if (d.pvue) { PE.vue = d.pvue; store.set('vue-entr', PE.vue); entrPub(); haut(); remonter(); return; }
  if (d.jour) { PE.jour = +d.jour; entrPub(); return; }
  if (d.salle) { PE.salle = d.salle; entrPub(); return; }
  if (d.wk) { W.wk = d.wk; weekend(); haut(); remonter(); return; }
  if (t.id === 'fab') { openSheet(); return; }
  if (t.id === 'fgo') { closeSheet(); remonter(); return; }
  if (d.effacer !== undefined) { $('#q').value = ''; $('#qbox').hidden = true; filtrer(TOUT); return; }
  if (d.loupe !== undefined) { chercher($('#qbox').hidden); return; }
  if (d.passe !== undefined) { filtrer({ past: !F.past }); return; }
  if (d.c) { filtrer({ cat: (F.cat === 'ALL' && F.team !== 'ALL' ? catEquipe(F.team) : F.cat) === d.c ? 'ALL' : d.c, team: 'ALL' }); return; }
  if (d.loc) { filtrer({ loc: d.loc }); return; }
  if (d.st) { filtrer({ st: d.st }); return; }
  if (d.ics) { agendaMatch(d.ics); return; }
  if (d.fpartage) { const m = [...UP, ...PAST].find(x => x.code === d.fpartage); partager(t.querySelector('span'), { title: code(m.team) + ' ' + (m.home ? 'contre' : 'à') + ' ' + m.opp, url: ficheUrl(m.code) }); return; }
  if (d.rspartage) { partager(t, { text: texteResultats(wkLabel(d.rspartage).big, resultatsWeekend(d.rspartage, PAST, UP, TODAY), SITE + '#resultats') }); return; }
  if (d.aide !== undefined) { const a = t.closest('.bloc').querySelector('.aide'); a.open = true; a.scrollIntoView({ block: 'nearest' }); return; }
  if (d.rtdl || d.rtpartage) { imageRetro(d.rtdl || d.rtpartage, !!d.rtpartage); return; }
  if (d.printqr) { printQr(d.printqr); return; }
  if (d.copy) {
    try { await navigator.clipboard.writeText(d.copy); const h = t.innerHTML; if (t.classList.contains('carre')) { t.innerHTML = ICO.ok; } else t.textContent = 'Lien copié'; setTimeout(() => { t.innerHTML = h; }, 1600); }
    catch { prompt('À copier :', d.copy); }
  }
});
$('#q').addEventListener('input', planning);
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { chercher(false); [...document.querySelectorAll('[data-loupe]')].find(b => b.offsetParent)?.focus(); } }); // Entrée referme le clavier du téléphone
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('#team,#teamF')) filtrer({ team: t.value, ...(F.cat !== 'ALL' && t.value !== 'ALL' && catEquipe(t.value) !== F.cat ? { cat: 'ALL' } : {}) });
  else if (t.id === 'stSel') filtrer({ st: t.value });
  else if (t.matches('[data-passe]')) filtrer({ past: t.checked });
  else if (t.matches('[data-vif]')) { PE.vif = t.checked; entrPub(); }
});
// Écrire au responsable planning : messagerie de l'appareil (adresse dans reglages.js)
document.querySelectorAll('[data-contact]').forEach(a => { a.href = 'mailto:' + CONTACT + '?subject=' + encodeURIComponent('Calendrier ASA Handball'); });
window.addEventListener('hashchange', route);
route();

(async () => {
  try {
    // les téléchargements sont lancés dès le <head> (voir index.html) pour ne pas attendre le chargement des scripts
    const pre = window.__pre || {}, j = (k, u) => (pre[k] || fetch(u, { cache: 'no-cache' })).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const [p0, s, gc, x, en, cl, ch, jn] = await Promise.all([(pre.p || fetch('data/planning.json', { cache: 'no-cache' })).then(r => r.json()), j('s', 'data/settings.json'), j('g', 'data/google.json'), j('f', 'data/ffhb.json'), j('e', 'data/entrainements.json'), j('c', 'data/classements.json'), j('h', 'data/changes.json'), j('j', 'data/journal.json')]);
    ENT = en && en.equipes ? en : null; ANN = (s && s.annules) || []; CLS = cl || {}; CHG = ch || {};
    const p = withExt(p0, x);
    UP = (p.up || []).map(enrich); PAST = (p.past || []).map(enrich); META = p; GCAL = gc || {};
    // Créneaux provisoires : les mêmes propositions que dans l'admin, pour les matchs à domicile pas encore fixés
    try { UP = avecCreneaux(UP, analyse(UP, s.indispos || [], TODAY, null, s.decides || []).sug, TODAY); } catch (e) { /* sans propositions */ }
    IND = new Map((s.indispos || []).map(i => [i.d, i.m + (i.de ? ' (' + i.de.replace(':00', 'h') + (i.a ? '-' + i.a.replace(':00', 'h') : ' et après') + ')' : '')]));
    try { JOURNAL = changementsClub(jn, META.importedAt, UP, TODAY, JOURS_JOURNAL); } catch (e) { /* sans volet */ }
    majTxt(); donneesFiltres(); planning(); weekend(); equipe(); entrPub(); agendaClub(); route();
    // la page peut rester ouverte : à chaque coup d'envoi, « match dans … jours » passe au suivant ; après minuit, la page se recharge (tout dépend de la date du jour)
    const etat = () => prochainsFixes(UP, TODAY)[0]?.code + '|' + UP.filter(m => enCours(m)).map(m => m.code).join(',');
    let vu = etat();
    setInterval(() => { if (today() !== TODAY) { location.reload(); return; } const k = etat(); if (k === vu) return; vu = k; planning(); weekend(); equipe(); if (!$('#v-match').hidden) fiche(); haut(); }, 30000);
  } catch (err) {
    $('#weeks').innerHTML = $('#wCal').innerHTML = $('#eqpick').innerHTML = '<p class="rien">Le calendrier n\'a pas pu être chargé. Réessayez dans un instant.</p>';
  }
})();

