// Entraînements du site public (data/entrainements.json) : cinq vues, avec la tuile unique du site. Les vues de l'admin sont dans entrainements-vues.js.
// Les noms des entraîneurs ne paraissent que dans la vue Par entraîneur (décision de Vincent, 22/12/2026), sans leurs contraintes personnelles.
import { esc, maj, catEquipe, JOURS, JOURS_L, hm, shade, sty, nomCourt, crPlat, crColonnes, crFenetre, fd, annulationsAVenir, creneauxAnnules } from './model.js';
import { parCoach } from './entrainements-vues.js';
import { tuile, bloc, grille, rien, PIC } from './ui.js';

export const VUES = [['equipe', 'Équipe'], ['jour', 'Jour'], ['salle', 'Salle'], ['coach', 'Entraîneur'], ['globale', 'Tout']];
const J6 = [1, 2, 3, 4, 5, 6], jourL = j => maj(JOURS_L[j]);
const nomE = e => e.team ? nomCourt(e.team, { seniors: false }) : e.label;
const coul = e => shade(catEquipe(e.team), e.team || '');
const salleC = nom => nom.replace(/^Palais des Sports$/, 'PDS').replace(/^Gymnase (Charles )?/, '').replace(/ \(.*\)$/, '');
const pl = n => n + (n > 1 ? ' créneaux' : ' créneau');
const GRIS = ['#e1e4e9', '#3b4858'];
// `mine` : équipes suivies (Set) mises en évidence, les autres en gris ; vide ou absent : toutes en couleur
const eteint = (l, mine) => !!(mine && mine.size) && !l.some(c => mine.has(c.team));
export function tuileEntr(l, salles, mine) {
  const c = l.find(x => mine && mine.has(x.team)) || l[0];
  return tuile({ couleurs: eteint(l, mine) ? GRIS : coul(c), haut: JOURS[c.j], gros: hm(c.t0), bas: l.length > 1 ? l.map(nomE).join(', ') : nomE(c), corps: `<b>${esc(salles[c.s])}</b>`, sous: `jusqu'à ${hm(c.t1)}${c.n ? ' · ' + esc(c.n) : ''}`, bande: 's-' + esc(c.s), picto: PIC.plot });
}
// Annulations à venir : la tuile habituelle en gris, datée, regroupée par salle et horaire. teams : ces équipes seulement
function tuileAnnulee(l, a, salles) {
  const c = l[0], [j, n, m] = fd(a.le).split(' ');
  return tuile({ couleurs: GRIS, haut: `${j} ${n}`, gros: hm(c.t0), bas: m, corps: `<b>${esc(l.map(nomE).join(', '))}</b>`, sous: esc([`Annulé`, salleC(salles[c.s] || c.s), a.motif].filter(Boolean).join(' · ')), bande: 's-' + esc(c.s), picto: PIC.plot, cls: 'annule' });
}
export function annulationsHtml(annules, salles, today, teams = null) {
  const dates = annulationsAVenir(annules, today).map(a => {
    const G = new Map();
    for (const c of creneauxAnnules(a, teams)) { const k = [c.t0, c.t1, c.s].join('|'); G.set(k, [...(G.get(k) || []), c]); }
    return [a, [...G.values()]];
  }).filter(([, g]) => g.length);
  return dates.length ? bloc('Annulations à venir', grille(dates.map(([a, g]) => g.map(l => tuileAnnulee(l, a, salles)).join('')).join(''))) : '';
}
const choix = (items, attr, actif) => `<div class="choix ${attr}s">${items.map(([v, nom, n]) => `<button type="button" data-${attr}="${esc(v)}" aria-pressed="${String(v) === String(actif)}">${esc(nom)}<small>${n}</small></button>`).join('')}</div>`;

/* ---------- Par équipe : tableau de la semaine (ordinateur), une carte par équipe (téléphone) ---------- */
function vueEquipe(ENT, mine) {
  const heures = c => `${c.de}-${c.a}${c.n ? '*' : ''}`, tri = l => l.slice().sort((a, b) => a.j - b.j || a.de.localeCompare(b.de));
  const info = c => esc(ENT.salles[c.s] + (c.n ? ' · ' + c.n : '')), nom = e => `<b class="${nomE(e).length > 6 ? 'long' : ''}">${esc(nomE(e))}</b>`;
  const table = l => `<div class="semaine"><table><thead><tr><th></th>${J6.map(j => `<th scope="col">${jourL(j)}</th>`).join('')}</tr></thead><tbody>${l.map(e => `<tr><th scope="row" style="${sty(coul(e))}">${nom(e)}</th>${J6.map(j => `<td>${tri(e.cr).filter(c => c.j === j).map(c => `<span class="s-${esc(c.s)}" title="${info(c)}"><b>${heures(c)}</b>${esc(salleC(ENT.salles[c.s]))}</span>`).join('')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const cartes = l => `<div class="cartes">${l.map(e => `<div class="tuile carte"><span class="tuile-c" style="${sty(coul(e))}">${nom(e)}</span><ul>${tri(e.cr).map(c => `<li><b>${JOURS[c.j]}</b><span>${heures(c)}</span><i class="s-${esc(c.s)}" title="${info(c)}">${esc(salleC(ENT.salles[c.s]))}</i></li>`).join('')}</ul></div>`).join('')}</div>`;
  const miennes = ENT.equipes.filter(e => mine && mine.has(e.team)), autres = ENT.equipes.filter(e => !miennes.includes(e)), b = (t, l) => l.length ? bloc(t, table(l) + cartes(l)) : '';
  return b(miennes.length > 1 ? 'Vos équipes' : 'Votre équipe', miennes) + b('Toutes les équipes', autres);
}
/* ---------- Par jour : tous les jours à la suite sur ordinateur, un jour choisi sur téléphone ---------- */
const vueJour = (plat, sl, mine, st) => ({ outils: choix(J6.map(j => [j, JOURS[j], plat.filter(c => c.j === j).length]), 'jour', st.jour),
  corps: J6.map(j => { const l = plat.filter(c => c.j === j); return bloc(jourL(j), l.length ? grille(l.map(c => tuileEntr([c], sl, mine)).join('')) : rien('Aucun entraînement'), l.length ? pl(l.length) : '', 'jour1' + (j === st.jour ? ' on' : '')); }).join('') });
/* ---------- Par salle : la semaine d'une salle ---------- */
function vueSalle(plat, sl, mine, st) {
  if (!sl[st.salle]) st.salle = Object.keys(sl)[0];
  const l = plat.filter(c => c.s === st.salle);
  return { outils: choix(Object.entries(sl).map(([k, nom]) => [k, salleC(nom), plat.filter(c => c.s === k).length]), 'salle', st.salle),
    corps: J6.map(j => l.filter(c => c.j === j)).filter(x => x.length).map(x => bloc(jourL(x[0].j), grille(x.map(c => tuileEntr([c], sl, mine)).join('')), pl(x.length))).join('') || rien('Aucun entraînement dans cette salle.') };
}
/* ---------- Par entraîneur ---------- */
function vueCoach(ENT, plat, sl, mine) {
  const rang = c => Math.min(...c.cr.flatMap(x => x.groupes.map(g => ENT.equipes.findIndex(e => e.label === g.label))));
  return `<div class="blocs">${parCoach(plat).sort((a, b) => b.cr.length - a.cr.length || rang(a) - rang(b)).map(l => bloc(esc(l.nom), grille(l.cr.map(x => tuileEntr(x.groupes, sl, mine)).join(''), 'une'), pl(l.cr.length), 'coach')).join('')}</div>`;
}
/* ---------- Tout : chaque jour, une ligne par salle occupée ---------- */
function vueTout(plat, sl, mine) {
  return `<div class="colonnes tout">${J6.map(j => {
    const du = plat.filter(c => c.j === j); if (!du.length) return '';
    const w = crFenetre(plat.filter(c => j === 6 ? c.j === 6 : c.j <= 5)), x = t => (t - w[0]) / (w[1] - w[0]) * 100, h = []; for (let t = w[0]; t < w[1]; t += 60) h.push(`<span>${t / 60}h</span>`);
    return bloc(jourL(j), `<div class="frisej"><div class="fj-l"><span></span><div class="fj-h">${h.join('')}</div></div>${Object.entries(sl).map(([k, nom]) => {
      const l = crColonnes(du.filter(c => c.s === k)); if (!l.length) return '';
      return `<div class="fj-l"><span class="s-${esc(k)}">${esc(salleC(nom))}</span><div class="fj-p" style="height:${Math.max(...l.map(c => c.col + 1)) * 29 + 5}px">${l.map(c => `<span style="left:${x(c.t0)}%;width:${x(c.t1) - x(c.t0)}%;top:${4 + c.col * 29}px;${sty(eteint([c], mine) ? ['#dde1e7', '#2f3b4a'] : coul(c))}" title="${esc(`${nomE(c)} · ${hm(c.t0)}-${hm(c.t1)}${c.n ? ' (' + c.n + ')' : ''} · ${nom}`)}">${esc(nomE(c))}${c.n ? '*' : ''}</span>`).join('')}</div></div>`;
    }).join('')}</div>`);
  }).join('')}</div>`;
}
// st : { vue, jour, salle } ; mine : équipes suivies ; vif : interrupteur « Mettre en évidence »
export function entrainementsHtml(ENT, st, { mine = null, vif = true, annules = [], today = '' } = {}) {
  const sl = ENT.salles, plat = crPlat(ENT), m = vif ? mine : null, suivi = mine && mine.size;
  const v = st.vue === 'jour' ? vueJour(plat, sl, m, st) : st.vue === 'salle' ? vueSalle(plat, sl, m, st) : { corps: st.vue === 'coach' ? vueCoach(ENT, plat, sl, m) : st.vue === 'globale' ? vueTout(plat, sl, m) : vueEquipe(ENT, mine) };
  const inter = suivi && st.vue !== 'equipe' ? `<label class="evmine"><input type="checkbox" data-vif${vif ? ' checked' : ''}><i class="tgl" aria-hidden="true"></i><span>Mettre en évidence : <b>${[...mine].map(t => esc(nomCourt(t, { seniors: false }))).join(' et ')}</b></span></label>` : '';
  const etoile = ENT.equipes.some(e => e.cr.some(c => c.n));
  return `${annulationsHtml(annules, sl, today)}${inter || v.outils ? `<div class="outils ${st.vue}">${inter}${v.outils || ''}</div>` : ''}${v.corps}<p class="petit">Créneaux habituels de la saison.${etoile && /equipe|globale/.test(st.vue) ? ' * selon disponibilité.' : ''}</p>`;
}
// Créneaux d'une ou deux équipes (Mon équipe, Infos)
export const creneauxEquipes = (ENT, teams) => ENT ? crPlat(ENT).filter(c => teams.includes(c.team)).map(c => tuileEntr([c], ENT.salles)).join('') : '';
