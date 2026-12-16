import { esc, JOURS, JOURS_L, hh, hm, dow, shade, sty, nomCourt, crPlat, crColonnes, crLibres, crFenetre, crSimultanes } from '../model.js';
import { chip } from '../ui.js';
import { $, S, TODAY } from './core.js';

// Entraînements de la saison (data/entrainements.json), en quatre vues : par équipe, par jour, par salle, vue globale.
// La vue choisie est gardée sur l'appareil ; le jour et la salle choisis restent seulement le temps de la page.
const CLE = 'asa-admin-vue-entr', VUES = ['equipe', 'jour', 'salle', 'globale'];
const lue = () => { try { return localStorage.getItem(CLE); } catch { return null; } };
let vue = VUES.includes(lue()) ? lue() : matchMedia('(max-width:699px)').matches ? 'jour' : 'equipe';
let jour = dow(TODAY) >= 1 ? dow(TODAY) : 1, salle = '';

const JS6 = [1, 2, 3, 4, 5, 6];
const jourL = j => JOURS_L[j][0].toUpperCase() + JOURS_L[j].slice(1);
const h = t => hh(hm(t));
const pl = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
const duree = m => Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '');
const cat = team => !team ? 'AUT' : /^N2/.test(team) ? 'N2' : /^Seniors/.test(team) ? 'SEN' : team.slice(0, 3);
const nomT = c => c.team ? nomCourt(c.team, { seniors: false }) : c.label;
const styC = c => sty(shade(cat(c.team), c.team || ''));
const info = (c, sl) => [c.team || c.label, h(c.t0) + '-' + h(c.t1) + (c.n ? ' (' + c.n + ')' : ''), sl[c.s], c.coachs.join(', ')].filter(Boolean).join(' · ');
// Fenêtre d'heures d'un jour : commune à tous les jours de la semaine (les entraînements du soir), propre au samedi
const fenetre = (plat, j) => crFenetre(plat.filter(c => j === 6 ? c.j === 6 : c.j <= 5)) || (j === 6 ? [540, 780] : [1020, 1320]);

// Échelle verticale (heures sur l'axe, en pixels) sur une ou deux plages d'heures séparées par une bande « pas d'entraînement »
function echelle(segs, px) {
  const BRK = 28; let off = 0;
  const parts = segs.map((s, i) => { const o = off; off += (s[1] - s[0]) * px + (i < segs.length - 1 ? BRK : 0); return { s, o }; });
  const y = t => { const p = parts.find(q => t >= q.s[0] && t <= q.s[1]) || parts[0]; return p.o + (t - p.s[0]) * px; };
  let axe = '', lignes = '', coupure = '';
  parts.forEach((p, i) => {
    for (let m = p.s[0]; m <= p.s[1]; m += 60) { lignes += `<div class="evl" style="top:${y(m)}px"></div>`; if (m < p.s[1]) axe += `<span class="evh" style="top:${y(m) + 3}px">${m / 60}h</span>`; }
    if (i < parts.length - 1) coupure += `<div class="evbr" style="top:${p.o + (p.s[1] - p.s[0]) * px}px;height:${BRK}px">${h(p.s[1])}-${h(parts[i + 1].s[0])} : pas d'entraînement</div>`;
  });
  return { y, haut: off, axe, lignes, coupure };
}
const tuileV = (c, E, sl) => { const top = E.y(c.t0), ht = E.y(c.t1) - top;
  return `<div class="evt" style="${styC(c)};top:${top + 1}px;height:${ht - 2}px;left:calc(${c.col * 100 / c.cols}% + 2px);width:calc(${100 / c.cols}% - 4px)" title="${esc(info(c, sl))}"><b>${esc(nomT(c))}</b><i>${esc(h(c.t0) + '-' + h(c.t1))}${c.n ? '*' : ''}</i>${ht >= 66 && c.cols === 1 && c.coachs.length ? `<i>${esc(c.coachs.slice(0, 2).join(', '))}</i>` : ''}</div>`; };
const colonnesV = (list, E, sl) => crColonnes(list).map(c => tuileV(c, E, sl)).join('');
const onglets = (items, attr, actif) => `<div class="evtabs">${items.map(([v, nom, n, cl]) => `<button type="button" class="evtab${cl ? ' ' + cl : ''}" data-${attr}="${v}" aria-pressed="${String(v) === String(actif)}">${esc(nom)}<span class="evn">${n}</span></button>`).join('')}</div>`;

/* ---------- Par équipe ---------- */
function vueEquipe(sl) {
  const order = Object.keys(sl);
  let prec = null; // ligne fine entre deux catégories (N2, Seniors, U18, U13, U11, autres groupes)
  const rows = S.ENT.equipes.map(e => { const kk = e.team && (/^N2/.test(e.team) ? 'N2' : /^Seniors/.test(e.team) ? 'SEN' : e.team.slice(0, 3)), sep = prec !== null && prec !== cat(e.team) ? '<tr class="trsep" aria-hidden="true"><td colspan="8"></td></tr>' : ''; prec = cat(e.team);
    const lab = e.team ? chip(kk, e.team) : `<span class="tm" style="background:var(--soft);color:var(--ink)">${esc(e.label)}</span>`;
    const cells = [1, 2, 3, 4, 5, 6].map(j => `<td>${e.cr.filter(c => c.j === j).map(c => `<span class="trs s-${c.s}" title="${esc(sl[c.s])}${c.n ? ' · ' + esc(c.n) : ''}">${esc(hh(c.de) + '-' + hh(c.a))}${c.n ? '*' : ''}</span>`).join('')}</td>`).join('');
    return `${sep}<tr><th>${lab}<small>${esc(e.label)}</small></th>${cells}<td class="co">${esc(e.coachs.join(', ') || '')}</td></tr>`; }).join('');
  return `<div class="trw"><table class="trt"><thead><tr><th></th>${JOURS.slice(1, 7).map(j => `<th>${j.replace('.', '')}</th>`).join('')}<th>Entraîneurs</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="trl">${order.map(c => `<span class="trs s-${c}">${esc(sl[c])}</span>`).join('')}</div>`;
}

/* ---------- Par salle : la semaine d'une salle ---------- */
function vueSalle(plat, sl) {
  const cles = Object.keys(sl); if (!sl[salle]) salle = cles[0];
  const tabs = onglets(cles.map(c => [c, sl[c], plat.filter(x => x.s === c).length, 's-' + c]), 'salle', salle);
  const list = plat.filter(c => c.s === salle);
  const segs = [crFenetre(list.filter(c => c.t0 < 840)), crFenetre(list.filter(c => c.t0 >= 840))].filter(Boolean);
  if (!segs.length) return tabs + '<p class="empty">Aucun entraînement dans cette salle.</p>';
  const E = echelle(segs, .9), equipes = new Set(list.map(c => c.team || c.label)).size;
  const cols = JS6.map(j => `<div class="evcol"><div class="evch">${jourL(j)}</div><div class="evcb" style="height:${E.haut}px">${E.lignes}${E.coupure}${colonnesV(list.filter(c => c.j === j), E, sl)}</div></div>`).join('');
  return `${tabs}<p class="evstat"><b>${list.length}</b> ${list.length > 1 ? 'créneaux' : 'créneau'} · <b>${duree(list.reduce((a, c) => a + c.t1 - c.t0, 0))}</b> par semaine · ${pl(equipes, 'équipe')} ou groupe${equipes > 1 ? 's' : ''}</p>
  <div class="evw"><div class="evgrid"><div class="evax"><div class="evch"></div><div class="evcb" style="height:${E.haut}px">${E.axe}</div></div>${cols}</div></div>`;
}

/* ---------- Par jour : un jour, toutes les salles ---------- */
function vueJour(plat, sl) {
  const tabs = onglets(JS6.map(j => [j, jourL(j), plat.filter(c => c.j === j).length]), 'jour', jour);
  const w = fenetre(plat, jour), E = echelle([w], 1.5), day = plat.filter(c => c.j === jour);
  const cols = Object.entries(sl).map(([k, nom]) => `<div class="evcol"><div class="evch evsal s-${k}">${esc(nom)}</div><div class="evcb" style="height:${E.haut}px">${E.lignes}${colonnesV(day.filter(c => c.s === k), E, sl)}</div></div>`).join('');
  const sim = Object.entries(sl).flatMap(([k, nom]) => crSimultanes(day.filter(c => c.s === k)).map(([a, b, x, y]) => `<li>${esc(nom)}, ${h(x)}-${h(y)} : <b>${esc(nomT(a))}</b> et <b>${esc(nomT(b))}</b></li>`)).join('');
  const libres = sl.PDS ? crLibres(day.filter(c => c.s === 'PDS'), w[0], w[1]).map(([x, y]) => h(x) + '-' + h(y)).join(' · ') : '';
  const side = day.length ? `<aside class="evside"><h3 class="t3">${jourL(jour)} en un coup d'œil</h3>
    <p><b class="evbig">${day.length}</b> ${day.length > 1 ? 'créneaux' : 'créneau'} dans <b>${new Set(day.map(c => c.s)).size}</b> ${new Set(day.map(c => c.s)).size > 1 ? 'salles' : 'salle'}</p>
    <h4>Créneaux simultanés</h4>${sim ? `<ul>${sim}</ul>` : '<p>Aucun</p>'}
    ${sl.PDS ? `<h4>Palais libre (${h(w[0])}-${h(w[1])})</h4><p>${libres || 'aucune plage'}</p>` : ''}</aside>` : '<aside class="evside"><p>Aucun entraînement ce jour-là.</p></aside>';
  return `${tabs}<div class="evjour"><div class="evw"><div class="evgrid evg4"><div class="evax"><div class="evch"></div><div class="evcb" style="height:${E.haut}px">${E.axe}</div></div>${cols}</div></div>${side}</div>`;
}

/* ---------- Vue globale : tous les jours, toutes les salles ---------- */
function vueGlobale(plat, sl) {
  const jours = JS6.map(j => {
    const w = fenetre(plat, j), span = w[1] - w[0], x = t => (t - w[0]) / span * 100;
    let axe = '', lignes = ''; for (let m = w[0]; m <= w[1]; m += 60) { lignes += `<span class="evlh" style="left:${x(m)}%"></span>`; if (m < w[1]) axe += `<span class="evah" style="left:${x(m)}%">${m / 60}h</span>`; }
    const lanes = Object.entries(sl).map(([k, nom]) => {
      const items = crColonnes(plat.filter(c => c.j === j && c.s === k)), rows = Math.max(1, ...items.map(c => c.col + 1));
      const tuiles = items.map(c => `<div class="evt h" style="${styC(c)};left:calc(${x(c.t0)}% + 1px);width:calc(${x(c.t1) - x(c.t0)}% - 2px);top:${3 + c.col * 30}px" title="${esc(info(c, sl))}"><b>${esc(nomT(c))}</b><i>${esc(h(c.t0))}${c.n ? '*' : ''}</i></div>`).join('');
      return `<div class="evlane"><div class="evlb s-${k}">${esc(nom)}</div><div class="evtr" style="height:${rows * 30 + 6}px">${lignes}${tuiles || '<span class="evlibre">libre</span>'}</div></div>`;
    }).join('');
    return `<div class="evday"><div class="evdh"><div class="evdl">${jourL(j)}</div><div class="evax2">${axe}</div></div>${lanes}</div>`;
  }).join('');
  return `<div class="evw"><div class="evglob">${jours}</div></div><p class="note">Deux tuiles l'une sous l'autre : deux équipes sur la même salle au même moment.</p>`;
}

export function entrainements() {
  const el = $('#entr'); if (!el) return;
  document.querySelectorAll('#entSel [data-vue]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
  if (!S.ENT) { el.innerHTML = '<p class="empty">Planning des entraînements indisponible.</p>'; return; }
  const sl = S.ENT.salles, plat = crPlat(S.ENT);
  const corps = vue === 'jour' ? vueJour(plat, sl) : vue === 'salle' ? vueSalle(plat, sl) : vue === 'globale' ? vueGlobale(plat, sl) : vueEquipe(sl);
  el.innerHTML = `${corps}<p class="note">Source : ${esc(S.ENT.source)}. Les matchs qui tombent sur un de ces créneaux (équipe, entraîneur ou Palais) apparaissent dans Conflits. * selon disponibilité.</p>`;
}

// choix de la vue, du jour ou de la salle (les onglets sont recréés à chaque affichage : on rend le focus à celui qui vient d'être choisi)
document.addEventListener('click', e => {
  const b = e.target.closest('#v-entrainements button[data-vue],#v-entrainements button[data-jour],#v-entrainements button[data-salle]'); if (!b) return;
  if (b.dataset.vue) { vue = b.dataset.vue; try { localStorage.setItem(CLE, vue); } catch { } }
  else if (b.dataset.jour) jour = +b.dataset.jour;
  else salle = b.dataset.salle;
  entrainements();
  const att = b.dataset.vue ? 'data-vue' : b.dataset.jour ? 'data-jour' : 'data-salle', n = document.querySelector('#v-entrainements [' + att + '="' + b.getAttribute(att) + '"]'); if (n) n.focus();
});
