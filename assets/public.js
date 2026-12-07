import { CATS, esc, enrich, today, add, monOf, wkOf, stOf, slug, sortTeams, fds, hm } from './model.js';
import { chip, weeksHtml, legendHtml } from './ui.js';

const $ = s => document.querySelector(s);
const TODAY = today();
let UP = [], PAST = [], IND = new Map(), META = {}, GCAL = {};
const store = { get(k) { try { return JSON.parse(localStorage.getItem('asa-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('asa-' + k, JSON.stringify(v)); } catch { } } };
const F = Object.assign({ cat: 'ALL', team: 'ALL', loc: 'ALL', st: 'ALL', past: false }, store.get('filtres') || {});

const okf = (m, past) => (F.cat === 'ALL' || m.k === F.cat) && (F.team === 'ALL' || m.team === F.team)
  && (F.loc === 'ALL' || (F.loc === 'H') === m.home) && (F.st === 'ALL' || stOf(m, past) === F.st);

function figs() {
  const sat = add(monOf(wkOf(TODAY)), 5), sun = add(sat, 1);
  const we = UP.filter(m => m.dated && (m.le === sat || m.le === sun));
  const fut = UP.filter(m => !m.dated || m.le >= TODAY);
  $('#figs').innerHTML = `<div class="fig1"><b>${we.length}</b><span>matchs ce week-end, dont ${we.filter(m => m.home).length} à domicile</span></div>
  <div class="fig1"><b>${fut.filter(m => m.dated).length}</b><span>matchs à venir avec date et horaire</span></div>
  <div class="fig1"><b>${fut.filter(m => !m.dated).length}</b><span>matchs dont la date reste à fixer</span></div>`;
  $('#src').textContent = META.importedAt ? 'Mis à jour le ' + new Date(META.importedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : '';
}
function bars() {
  const ks = ['ALL', ...Object.keys(CATS).filter(k => UP.some(m => m.k === k))];
  $('#catBar').innerHTML = ks.map(k => `<button class="chip" data-c="${k}" aria-pressed="${F.cat === k}">${k === 'ALL' ? 'Toutes les catégories' : `<i class="sw" style="background:${CATS[k][1][1][0]}"></i>${CATS[k][0]}`}</button>`).join('');
  const teams = sortTeams(UP.filter(m => F.cat === 'ALL' || m.k === F.cat));
  if (F.team !== 'ALL' && !teams.some(t => t.team === F.team)) F.team = 'ALL';
  $('#team').innerHTML = `<option value="ALL">Toutes</option>` + teams.map(t => `<option ${t.team === F.team ? 'selected' : ''}>${esc(t.team)}</option>`).join('');
  const base = UP.filter(m => (F.cat === 'ALL' || m.k === F.cat) && (F.team === 'ALL' || m.team === F.team) && (F.loc === 'ALL' || (F.loc === 'H') === m.home) && (!m.dated || m.le >= TODAY));
  const n = { done: 0, todo: 0, wait: 0 }; for (const m of base) n[stOf(m, 0)]++;
  const b = (a, v, l) => `<button class="chip" data-${a}="${v}" aria-pressed="${F[a] === v}">${l}</button>`;
  $('#fltBar').innerHTML = `<span class="fl">Lieu</span>${b('loc', 'ALL', 'Tous')}${b('loc', 'H', 'Domicile')}${b('loc', 'A', 'Extérieur')}<span class="fl sp">Date</span>${b('st', 'ALL', 'Tous')}${b('st', 'done', 'Fixée (' + n.done + ')')}${b('st', 'todo', 'À fixer, domicile (' + n.todo + ')')}${b('st', 'wait', 'À fixer, extérieur (' + n.wait + ')')}`;
  $('#fPast').checked = F.past;
  $('#lgd').innerHTML = legendHtml(UP);
}
function planning() {
  $('#weeks').innerHTML = weeksHtml(UP.filter(m => okf(m, 0)), PAST.filter(m => okf(m, 1)), { TODAY, showPast: F.past, ind: IND });
}
function agendas() {
  const url = s => new URL('ics/' + s + '.ics', location.href).href;
  const card = (team, k, list, s) => {
    const nx = list.filter(m => m.dated && m.le >= TODAY).sort((a, b) => (a.le + hm(a.t)).localeCompare(b.le + hm(b.t)))[0];
    const u = url(s), wc = u.replace(/^https?:/, 'webcal:');
    // Agenda Google du club s'il existe (mis à jour dans l'heure), sinon abonnement au fichier .ics
    const g = GCAL[s] ? 'https://calendar.google.com/calendar/u/0?cid=' + encodeURIComponent(btoa(GCAL[s])) : 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(wc);
    return `<div class="card"><h3 style="font-size:19px">${k ? chip(k, team) : esc(team)}</h3><p>${list.length} matchs${nx ? ` · prochain ${fds(nx.le)} à ${hm(nx.t)} ${nx.home ? 'contre' : 'à'} ${esc(nx.opp)}` : ''}</p>
    <div class="acts"><a class="btn pri" href="${esc(wc)}">S'abonner sur iPhone</a><a class="btn" href="${esc(g)}" target="_blank" rel="noopener">Ajouter à Google Agenda</a><button class="btn" data-copy="${esc(u)}">Copier l'adresse</button></div></div>`;
  };
  $('#cals').innerHTML = sortTeams(UP).map(t => card(t.team, t.k, UP.filter(m => m.team === t.team), slug(t.team))).join('') + card('Tous les matchs du club', '', UP, 'club');
}
function render() { bars(); planning(); }
function save() { store.set('filtres', F); }
const VIEWS = ['planning', 'agendas'];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'planning';
  for (const x of VIEWS) $('#v-' + x).hidden = x !== v;
  document.querySelectorAll('.tab').forEach(t => t.setAttribute('aria-current', t.dataset.v === v ? 'page' : 'false'));
}

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-c],[data-loc],[data-st],[data-copy]'); if (!t) return;
  if (t.dataset.c) { F.cat = t.dataset.c; F.team = 'ALL'; }
  else if (t.dataset.loc) F.loc = t.dataset.loc;
  else if (t.dataset.st) F.st = t.dataset.st;
  else { try { await navigator.clipboard.writeText(t.dataset.copy); t.textContent = 'Adresse copiée'; } catch { t.textContent = t.dataset.copy; } return; }
  save(); render();
});
$('#team').addEventListener('change', e => { F.team = e.target.value; save(); render(); });
$('#fPast').addEventListener('change', e => { F.past = e.target.checked; save(); planning(); });
window.addEventListener('hashchange', route);
route();

(async () => {
  try {
    const [p, s, gc] = await Promise.all([fetch('data/planning.json', { cache: 'no-cache' }).then(r => r.json()), fetch('data/settings.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({})), fetch('data/google.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))]);
    GCAL = gc || {};
    UP = (p.up || []).map(enrich); PAST = (p.past || []).map(enrich); META = p;
    IND = new Map((s.indispos || []).map(i => [i.d, i.m]));
    figs(); render(); agendas();
  } catch (err) {
    $('#weeks').innerHTML = '<p class="empty">Le planning n\'a pas pu être chargé. Réessaie dans un instant.</p>';
  }
})();
