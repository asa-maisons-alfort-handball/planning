// Entraînements de la saison (data/entrainements.json) en quatre vues : par équipe, par jour, par salle, vue globale.
// Partagées par l'admin et le site public (équipe suivie en évidence). Sur le site public, les noms des entraîneurs
// ne paraissent que dans la vue Par entraîneur (décision de Vincent, 22/12/2026), sans leurs contraintes personnelles.
import { esc, maj, catEquipe, JOURS, JOURS_L, hh, hm, shade, sty, nomCourt, crPlat, crColonnes, crFenetre, crSimultanes, CONTRAINTES } from './model.js';
import { chip } from './ui.js';

export const VUES_ENTR = ['equipe', 'jour', 'salle', 'coach', 'globale'];
const JS6 = [1, 2, 3, 4, 5, 6];
const jourL = j => maj(JOURS_L[j]);
const h = t => hh(hm(t));
const pl = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
const duree = m => Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '');
const nomT = c => c.team ? nomCourt(c.team, { seniors: false }) : c.label;
const styC = c => sty(shade(catEquipe(c.team), c.team || ''));
const info = (c, sl, O) => [c.team || c.label, h(c.t0) + '-' + h(c.t1) + (c.n ? ' (' + c.n + ')' : ''), sl[c.s], O.coachs ? c.coachs.join(', ') : ''].filter(Boolean).join(' · ');
// Équipe suivie mise en évidence (site public) : les autres créneaux passent en gris
const eteint = (c, O) => O.mine && O.mine.size && !O.mine.has(c.team);
const styT = (c, O) => eteint(c, O) ? 'background:#e6e8eb;color:#3d4c5e' : styC(c);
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
const tuileV = (c, E, sl, O) => { const top = E.y(c.t0), ht = E.y(c.t1) - top;
  return `<div class="evt${eteint(c, O) ? ' off' : ''}" style="${styT(c, O)};top:${top + 1}px;height:${ht - 2}px;left:calc(${c.col * 100 / c.cols}% + 2px);width:calc(${100 / c.cols}% - 4px)" title="${esc(info(c, sl, O))}"><b>${esc(nomT(c))}</b><i>${esc(h(c.t0) + '-' + h(c.t1))}${c.n ? '*' : ''}</i>${O.coachs && ht >= 66 && c.cols === 1 && c.coachs.length ? `<i>${esc(c.coachs.slice(0, 2).join(', '))}</i>` : ''}</div>`; };
const colonnesV = (list, E, sl, O) => crColonnes(list).map(c => tuileV(c, E, sl, O)).join('');
const onglets = (items, attr, actif) => `<div class="evtabs">${items.map(([v, nom, n, cl]) => `<button type="button" class="evtab${cl ? ' ' + esc(cl) : ''}" data-${attr}="${esc(v)}" aria-pressed="${String(v) === String(actif)}">${esc(nom)}<span class="evn">${n}</span></button>`).join('')}</div>`;

/* ---------- Par équipe ---------- */
function vueEquipe(ENT, sl, O) {
  const order = Object.keys(sl);
  let prec = null; // ligne fine entre deux catégories (N2, Seniors, U18, U13, U11, autres groupes)
  const rows = ENT.equipes.map(e => { const k = catEquipe(e.team), sep = prec !== null && prec !== k ? `<tr class="trsep" aria-hidden="true"><td colspan="${O.coachs ? 8 : 7}"></td></tr>` : ''; prec = k;
    const lab = e.team ? chip(k, e.team) : `<span class="tm" style="background:var(--soft);color:var(--ink)">${esc(e.label)}</span>`;
    const cells = JS6.map(j => `<td>${e.cr.filter(c => c.j === j).map(c => `<span class="trs s-${esc(c.s)}" title="${esc(sl[c.s])}${c.n ? ' · ' + esc(c.n) : ''}">${esc(hh(c.de) + '-' + hh(c.a))}${c.n ? '*' : ''}</span>`).join('')}</td>`).join('');
    return `${sep}<tr${O.mine && O.mine.has(e.team) ? ' class="mine"' : ''}><th>${lab}<small>${esc(e.label)}</small></th>${cells}${O.coachs ? `<td class="co">${esc(e.coachs.join(', ') || '')}</td>` : ''}</tr>`; }).join('');
  return `<div class="trw"><table class="trt"><thead><tr><th></th>${JOURS.slice(1, 7).map(j => `<th>${j.replace('.', '')}</th>`).join('')}${O.coachs ? '<th>Entraîneurs</th>' : ''}</tr></thead><tbody>${rows}</tbody></table></div>
  <div class="trl">${order.map(c => `<span class="trs s-${esc(c)}">${esc(sl[c])}</span>`).join('')}</div>`;
}

/* ---------- Par salle : la semaine d'une salle ---------- */
function vueSalle(plat, sl, O, st) {
  const cles = Object.keys(sl); if (!sl[st.salle]) st.salle = cles[0]; const salle = st.salle;
  const tabs = onglets(cles.map(c => [c, sl[c], plat.filter(x => x.s === c).length, 's-' + c]), 'salle', salle);
  const list = plat.filter(c => c.s === salle);
  const segs = [crFenetre(list.filter(c => c.t0 < 840)), crFenetre(list.filter(c => c.t0 >= 840))].filter(Boolean);
  if (!segs.length) return tabs + '<p class="empty">Aucun entraînement dans cette salle.</p>';
  const E = echelle(segs, .9), equipes = new Set(list.map(c => c.team || c.label)).size;
  const cols = JS6.map(j => `<div class="evcol"><div class="evch">${jourL(j)}</div><div class="evcb" style="height:${E.haut}px">${E.lignes}${E.coupure}${colonnesV(list.filter(c => c.j === j), E, sl, O)}</div></div>`).join('');
  return `${tabs}<p class="evstat"><b>${list.length}</b> ${list.length > 1 ? 'créneaux' : 'créneau'} · <b>${duree(list.reduce((a, c) => a + c.t1 - c.t0, 0))}</b> par semaine · ${pl(equipes, 'équipe')} ou groupe${equipes > 1 ? 's' : ''}</p>
  <div class="evw"><div class="evgrid"><div class="evax"><div class="evch"></div><div class="evcb" style="height:${E.haut}px">${E.axe}</div></div>${cols}</div></div>`;
}

/* ---------- Par jour : un jour, toutes les salles ---------- */
function vueJour(plat, sl, O, st) {
  const jour = st.jour;
  const tabs = onglets(JS6.map(j => [j, jourL(j), plat.filter(c => c.j === j).length]), 'jour', jour);
  const w = fenetre(plat, jour), E = echelle([w], 1.5), day = plat.filter(c => c.j === jour);
  const cols = Object.entries(sl).map(([k, nom]) => `<div class="evcol k-${esc(k)}"><div class="evch evsal">${esc(nom)}</div><div class="evcb" style="height:${E.haut}px">${E.lignes}${colonnesV(day.filter(c => c.s === k), E, sl, O)}</div></div>`).join('');
  const sim = Object.entries(sl).flatMap(([k, nom]) => crSimultanes(day.filter(c => c.s === k)).map(([a, b, x, y]) => `<li>${esc(nom)}, ${h(x)}-${h(y)} : <b>${esc(nomT(a))}</b> et <b>${esc(nomT(b))}</b></li>`)).join('');
  const side = day.length ? `<aside class="evside"><h3 class="t3">${jourL(jour)} en un coup d'œil</h3>
    <p><b class="evbig">${day.length}</b> ${day.length > 1 ? 'créneaux' : 'créneau'} dans <b>${new Set(day.map(c => c.s)).size}</b> ${new Set(day.map(c => c.s)).size > 1 ? 'salles' : 'salle'}</p>
    <h4>Créneaux simultanés</h4>${sim ? `<ul>${sim}</ul>` : '<p>Aucun</p>'}</aside>` : '<aside class="evside"><p>Aucun entraînement ce jour-là.</p></aside>';
  return `${tabs}<div class="evjour"><div class="evw"><div class="evgrid evg4"><div class="evax"><div class="evch"></div><div class="evcb" style="height:${E.haut}px">${E.axe}</div></div>${cols}</div></div>${side}</div>`;
}

/* ---------- Vue globale : tous les jours, toutes les salles ---------- */
function vueGlobale(plat, sl, O) {
  const jours = JS6.map(j => {
    const w = fenetre(plat, j), span = w[1] - w[0], x = t => (t - w[0]) / span * 100;
    let axe = '', lignes = ''; for (let m = w[0]; m <= w[1]; m += 60) { lignes += `<span class="evlh" style="left:${x(m)}%"></span>`; if (m < w[1]) axe += `<span class="evah" style="left:${x(m)}%">${m / 60}h</span>`; }
    const lanes = Object.entries(sl).map(([k, nom]) => {
      const items = crColonnes(plat.filter(c => c.j === j && c.s === k)), rows = Math.max(1, ...items.map(c => c.col + 1));
      const tuiles = items.map(c => `<div class="evt h${eteint(c, O) ? ' off' : ''}" style="${styT(c, O)};left:calc(${x(c.t0)}% + 1px);width:calc(${x(c.t1) - x(c.t0)}% - 2px);top:${3 + c.col * 30}px" title="${esc(info(c, sl, O))}"><b>${esc(nomT(c))}</b><i>${esc(h(c.t0))}${c.n ? '*' : ''}</i></div>`).join('');
      return `<div class="evlane"><div class="evlb s-${esc(k)}">${esc(nom)}</div><div class="evtr" style="height:${rows * 30 + 6}px">${lignes}${tuiles || '<span class="evlibre">libre</span>'}</div></div>`;
    }).join('');
    return `<div class="evday"><div class="evdh"><div class="evdl">${jourL(j)}</div><div class="evax2">${axe}</div></div>${lanes}</div>`;
  }).join('');
  return `<div class="evw"><div class="evglob">${jours}</div></div><p class="note">Deux tuiles l'une sous l'autre : deux équipes sur la même salle au même moment.</p>`;
}

/* ---------- Par équipe, site public : la semaine de chaque équipe (grille ; cartes sur téléphone) ---------- */
const salleC = nom => nom.replace(/^Gymnase (Charles )?/, '').replace(/ des Sports$/, '').replace(/ \(.*\)$/, '');
const court = t => hh(t).replace(/^0/, '');
const heures = c => court(c.de) + '-' + court(c.a) + (c.n ? '*' : '');
const bloc = (e, cl) => `<span class="${cl}" style="${sty(shade(catEquipe(e.team), e.team || ''))}">${esc(e.team ? nomCourt(e.team, { seniors: false }) : e.label)}</span>`;
function vueSemaine(ENT, sl, O) {
  const suivie = e => !!(O.mine && O.mine.has(e.team)), info = (c) => esc(sl[c.s] + (c.n ? ' · ' + c.n : ''));
  const rangs = ENT.equipes.map(e => `<tr><th scope="row">${bloc(e, 'semeq')}</th>${JS6.map(j => { const l = e.cr.filter(c => c.j === j).sort((a, b) => a.de.localeCompare(b.de));
    return `<td>${l.map(c => `<span class="semc s-${esc(c.s)}${suivie(e) ? ' suivi' : ''}" title="${info(c)}"><b>${esc(heures(c))}</b><i>${esc(salleC(sl[c.s]))}</i></span>`).join('') || '<span class="semv"></span>'}</td>`; }).join('')}</tr>`).join('');
  const carte = e => `<div class="semk">${bloc(e, 'semeq')}<ul>${e.cr.slice().sort((a, b) => a.j - b.j || a.de.localeCompare(b.de)).map(c => `<li><span class="semj">${JOURS[c.j].replace('.', '')}</span><b>${esc(heures(c))}</b><span class="sems s-${esc(c.s)}" title="${info(c)}">${esc(salleC(sl[c.s]))}</span></li>`).join('')}</ul></div>`;
  const miennes = ENT.equipes.filter(suivie), autres = ENT.equipes.filter(e => !suivie(e));
  return `<div class="semh"><h2>La semaine de chaque équipe</h2><div class="seml">${Object.entries(sl).map(([k, nom]) => `<span><i class="s-${esc(k)}"></i>${esc(nom)}</span>`).join('')}</div></div>
  <div class="semw"><table class="semt"><thead><tr><th></th>${JS6.map(j => `<th scope="col">${jourL(j)}</th>`).join('')}</tr></thead><tbody>${rangs}</tbody></table></div>
  <div class="semm">${miennes.length ? `<h3>${miennes.length > 1 ? 'Vos équipes' : 'Votre équipe'}</h3>${miennes.map(carte).join('')}<h3>Toutes les équipes</h3>` : ''}${autres.map(carte).join('')}</div>
  ${miennes.length ? `<p class="note semn">Encadré : ${miennes.length > 1 ? 'vos équipes suivies' : 'votre équipe suivie'}.</p>` : ''}`;
}

/* ---------- Par entraîneur : la semaine de chacun ---------- */
// Un créneau partagé par deux groupes (École de hand et Prim Hand) ne fait qu'une tuile
export function parCoach(plat) {
  const M = new Map();
  for (const c of plat) for (const n of c.coachs) {
    if (!M.has(n)) M.set(n, []);
    const l = M.get(n), x = l.find(y => y.j === c.j && y.t0 === c.t0 && y.t1 === c.t1 && y.s === c.s);
    if (x) x.groupes.push(c); else l.push({ j: c.j, t0: c.t0, t1: c.t1, s: c.s, groupes: [c] });
  }
  return [...M].map(([nom, cr]) => {
    cr.sort((a, b) => a.j - b.j || a.t0 - b.t0);
    // deux groupes différents le même jour, à une heure d'écart au plus
    const enchaine = cr.slice(1).map((b, i) => [cr[i], b]).filter(([a, b]) => a.j === b.j && b.t0 - a.t1 <= 60 && a.groupes[0].label !== b.groupes[0].label);
    return { nom, cr, enchaine };
  });
}
// Contraintes connues (reglages.js), affichées dans l'admin seulement
const notes = l => [...new Set(CONTRAINTES.filter(k => l.cr.some(x => x.groupes.some(g => g.team === k.team)))
  .map(k => k.type === 'eviter' ? 'joue en ' + nomCourt(k.avec, { seniors: false }) : 'préfère le ' + k.libelle))].join(' · ');
function vueCoach(ENT, plat, sl, O) {
  const rang = c => Math.min(...c.cr.flatMap(x => x.groupes.map(g => ENT.equipes.findIndex(e => e.label === g.label))));
  const L = parCoach(plat).sort((a, b) => !!b.enchaine.length - !!a.enchaine.length || rang(a) - rang(b));
  const js = JS6.filter(j => L.some(l => l.cr.some(x => x.j === j)));
  const tuile = x => { const g = x.groupes[0], noms = x.groupes.map(nomT).join(', ');
    return `<span class="ect${x.groupes.every(c => eteint(c, O)) ? ' off' : ''}" style="${x.groupes.every(c => eteint(c, O)) ? styT(g, O) : styC(x.groupes.find(c => !eteint(c, O)))}" title="${esc(noms + ' · ' + h(x.t0) + '-' + h(x.t1) + ' · ' + sl[x.s])}"><b>${esc(noms + ' · ' + h(x.t0).replace(/^0/, ''))}${g.n ? '*' : ''}</b><i>${esc(salleC(sl[x.s]))}</i></span>`; };
  const nom = l => { const n = O.coachs ? notes(l) : ''; return `<b>${esc(l.nom)}</b>${n ? `<small>${esc(n)}</small>` : ''}`; };
  const alertes = O.coachs ? L.flatMap(l => l.enchaine.map(([a, b]) => `<p class="ecal"><b>${esc(l.nom)} enchaîne deux groupes le ${JOURS_L[a.j]} :</b> ${esc(nomT(a.groupes[0]))} de ${h(a.t0)} à ${h(a.t1)}, puis ${esc(nomT(b.groupes[0]))} à ${h(b.t0)}${esc(a.s === b.s ? ' (tous deux : ' + salleC(sl[a.s]) + ')' : ' (' + salleC(sl[a.s]) + ' puis ' + salleC(sl[b.s]) + ')')}.</p>`)).join('') : '';
  const rangs = L.map(l => `<tr><th scope="row">${nom(l)}</th>${js.map(j => `<td>${l.cr.filter(x => x.j === j).map(tuile).join('')}</td>`).join('')}</tr>`).join('');
  const cartes = L.map(l => `<div class="eck"><div class="ecn"><div>${nom(l)}</div><span>${l.cr.length + (l.cr.length > 1 ? ' créneaux' : ' créneau')}</span></div><div class="ecg">${l.cr.map(x => `<div><span class="ecj">${jourL(x.j)}</span>${tuile(x)}</div>`).join('')}</div></div>`).join('');
  return `${alertes}<div class="ecw"><table class="ectb"><thead><tr><th scope="col">Entraîneur</th>${js.map(j => `<th scope="col">${jourL(j)}</th>`).join('')}</tr></thead><tbody>${rangs}</tbody></table></div><div class="ecm">${cartes}</div>`;
}

// st : { vue, jour, salle } (salle corrigée au besoin) ; O : { coachs: entraîneurs affichés, mine: équipes à mettre en évidence (Set) }
export function vuesEntr(ENT, st, O = {}) {
  const sl = ENT.salles, plat = crPlat(ENT);
  return st.vue === 'jour' ? vueJour(plat, sl, O, st) : st.vue === 'salle' ? vueSalle(plat, sl, O, st) : st.vue === 'coach' ? vueCoach(ENT, plat, sl, O) : st.vue === 'globale' ? vueGlobale(plat, sl, O) : O.coachs ? vueEquipe(ENT, sl, O) : vueSemaine(ENT, sl, O);
}
