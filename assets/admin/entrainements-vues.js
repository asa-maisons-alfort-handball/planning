// Entraînements de l'admin (data/entrainements.json) en cinq vues : par équipe, par jour, par salle, par entraîneur, vue globale.
// Pas de fiche. Étiquettes d'équipe toutes de la même largeur, étiquettes de salle aussi (style dans admin.css, classes « a-en- »).
// Aucun accès à la page : les textes HTML sont testables. Le site public a ses propres vues (../entrainements-public.js).
import { esc, maj, catEquipe, JOURS_L, hh, hm, shade, sty, nomCourt, crPlat, crColonnes, crFenetre, CONTRAINTES } from '../model.js';
import { parCoach } from '../entrainements-vues.js';
import { section, bloc, vide } from './socle.js';

const JS6 = [1, 2, 3, 4, 5, 6];
const jourL = j => maj(JOURS_L[j]), jourC = j => JOURS_L[j].slice(0, 3) + '.';
const h = t => hh(hm(t)).replace(/^0/, '');
const plage = c => h(c.t0) + '-' + h(c.t1) + (c.n ? '*' : '');
const nb = (n, mot, mots = mot + 's') => n + ' ' + (n > 1 ? mots : mot);
const nomT = c => c.team ? nomCourt(c.team, { seniors: false }) : c.label === 'Musculation' ? 'Muscu' : c.label;
const styT = c => sty(shade(catEquipe(c.team), c.team || ''));
const salleC = nom => nom.replace(/^Gymnase (Charles )?/, '').replace(/ des Sports$/, '').replace(/ \(.*\)$/, '');
const tagEq = c => `<span class="a-en-eq" style="${styT(c)}">${esc(nomT(c))}</span>`;
const tagSalle = (s, sl) => `<span class="a-en-salle s-${esc(s)}" title="${esc(sl[s])}">${esc(salleC(sl[s]))}</span>`;
const coachsDe = c => c.coachs.join(', ');
// Fenêtre d'heures d'un jour : commune à tous les jours de la semaine (les entraînements du soir), propre au samedi
const fenetre = (plat, j) => crFenetre(plat.filter(c => j === 6 ? c.j === 6 : c.j <= 5)) || (j === 6 ? [540, 780] : [1020, 1320]);
// dans l'ordre des heures, puis celui des équipes dans le fichier
const parHeure = ENT => { const rang = c => ENT.equipes.findIndex(e => e.label === c.label); return (a, b) => a.t0 - b.t0 || rang(a) - rang(b); };

/* ---------- Par équipe : un tableau sur ordinateur, une liste sur tablette et téléphone ---------- */
function vueEquipe(ENT, sl) {
  const L = ENT.equipes.map(e => ({ ...e, k: catEquipe(e.team) }));
  const coupe = i => i > 0 && L[i - 1].k !== L[i].k; // trait plus marqué entre deux catégories
  const cr = (c, jour) => `<span class="a-en-cr s-${esc(c.s)}" title="${esc(sl[c.s] + (c.n ? ' · ' + c.n : ''))}">${jour ? `<b>${jourC(c.j)}</b> ` : ''}${esc((hh(c.de) + '-' + hh(c.a)).replace(/(^|-)0/g, '$1'))}${c.n ? '*' : ''}</span>`;
  const rangs = L.map((e, i) => `<tr${coupe(i) ? ' class="a-en-cat"' : ''}><th scope="row">${tagEq(e)}</th>${JS6.map(j => `<td>${e.cr.filter(c => c.j === j).map(c => cr(c)).join('')}</td>`).join('')}<td class="a-en-qui">${esc(coachsDe(e))}</td></tr>`).join('');
  const liste = L.map((e, i) => `<div class="a-en-l a-en-le${coupe(i) ? ' a-en-cat' : ''}">${tagEq(e)}<div>${[...e.cr].sort((a, b) => a.j - b.j).map(c => cr(c, true)).join('')}<span class="a-en-qui">${esc(coachsDe(e))}</span></div></div>`).join('');
  return `<div class="a-bloc a-en-large"><table class="a-en-tb a-en-te"><thead><tr><td></td>${JS6.map(j => `<th scope="col">${jourL(j)}</th>`).join('')}<th scope="col">Entraîneurs</th></tr></thead><tbody>${rangs}</tbody></table></div>`
    + bloc(liste, 'a-en-etroit')
    + `<div class="a-en-leg">${Object.entries(sl).map(([k, nom]) => `<span class="k-${esc(k)}">${esc(nom)}</span>`).join('')}</div>`;
}

/* ---------- Par jour : les six jours à la suite ---------- */
function vueJour(plat, sl, ordre) {
  return '<div class="a-en-jours">' + JS6.map(j => {
    const L = plat.filter(c => c.j === j).sort(ordre);
    return section(jourL(j), L.length ? bloc(L.map(c => `<div class="a-en-l a-en-lj">${tagEq(c)}<span class="a-en-h">${esc(plage(c))}</span>${tagSalle(c.s, sl)}<span class="a-en-qui">${esc(coachsDe(c))}</span></div>`).join('')) : vide('Aucun entraînement.'));
  }).join('') + '</div>';
}

/* ---------- Par salle : la semaine de chaque salle ---------- */
function vueSalle(plat, sl, ordre) {
  return Object.entries(sl).map(([k, nom]) => {
    const L = plat.filter(c => c.s === k).sort(ordre);
    const rangs = JS6.map(j => [j, L.filter(c => c.j === j)]).filter(([, l]) => l.length).map(([j, l]) => `<div class="a-en-l a-en-ls"><b>${jourL(j)}</b><div>${l.map(c => `<span class="a-en-un">${tagEq(c)}<span>${esc(plage(c))}</span></span>`).join('')}</div></div>`).join('');
    return `<div class="a-en-sa k-${esc(k)}">${section(nom, L.length ? bloc(rangs) : vide('Aucun entraînement dans cette salle.'), `<small>${nb(L.length, 'créneau', 'créneaux')}</small>`)}</div>`;
  }).join('');
}

/* ---------- Par entraîneur : la semaine de chacun ---------- */
const rangs = (ENT, plat) => {
  const rang = c => Math.min(...c.cr.flatMap(x => x.groupes.map(g => ENT.equipes.findIndex(e => e.label === g.label))));
  return parCoach(plat).sort((a, b) => !!b.enchaine.length - !!a.enchaine.length || rang(a) - rang(b)); // ceux qui enchaînent en tête
};
// Contraintes connues (reglages.js), affichées dans l'admin seulement
const notes = l => [...new Set(CONTRAINTES.filter(k => l.cr.some(x => x.groupes.some(g => g.team === k.team)))
  .map(k => k.type === 'eviter' ? 'joue en ' + nomCourt(k.avec, { seniors: false }) : 'préfère le ' + k.libelle))].join(' · ');
function vueCoach(ENT, plat, sl) {
  const L = rangs(ENT, plat), js = JS6.filter(j => L.some(l => l.cr.some(x => x.j === j)));
  const tuiles = (x, jour) => x.groupes.map(g => `<span class="a-en-co" style="${styT(g)}" title="${esc(nomT(g) + ' · ' + h(x.t0) + '-' + h(x.t1) + ' · ' + sl[x.s])}"><span>${jour ? jourC(x.j) + ' ' : ''}<b>${esc(nomT(g))}</b> ${esc(h(x.t0))}${g.n ? '*' : ''}</span><small>${esc(salleC(sl[x.s]))}</small></span>`).join('');
  const nom = l => { const n = notes(l); return `<b>${esc(l.nom)}</b>${n ? `<small>${esc(n)}</small>` : ''}`; };
  const tab = L.map(l => `<tr><th scope="row">${nom(l)}</th>${js.map(j => `<td>${l.cr.filter(x => x.j === j).map(x => tuiles(x)).join('')}</td>`).join('')}</tr>`).join('');
  const liste = L.map(l => `<div class="a-en-l a-en-lc"><div class="a-en-nom">${nom(l)}</div><div>${l.cr.map(x => tuiles(x, true)).join('')}</div></div>`).join('');
  return `<div class="a-bloc a-en-large"><table class="a-en-tb a-en-tc"><thead><tr><th scope="col"><span class="a-cache">Entraîneur</span></th>${js.map(j => `<th scope="col">${jourL(j)}</th>`).join('')}</tr></thead><tbody>${tab}</tbody></table></div>` + bloc(liste, 'a-en-etroit');
}

/* ---------- Vue globale : qui occupe quelle salle, heure par heure ; la longueur d'un bloc est sa durée ---------- */
function vueGlobale(plat, sl) {
  return JS6.map(j => {
    const w = fenetre(plat, j), span = w[1] - w[0], x = t => (t - w[0]) / span * 100;
    let axe = ''; for (let m = w[0]; m < w[1]; m += 60) axe += `<span style="left:${x(m)}%">${m / 60}h</span>`;
    const libres = [];
    const salles = Object.entries(sl).map(([k, nom]) => {
      const L = crColonnes(plat.filter(c => c.j === j && c.s === k)), n = Math.max(1, ...L.map(c => c.col + 1));
      if (!L.length) libres.push(salleC(nom));
      const pistes = Array.from({ length: n }, (_, i) => `<div class="a-en-pi">${L.filter(c => c.col === i).map(c => `<span class="a-en-bl" style="${styT(c)};left:calc(${x(c.t0)}% + 1px);width:calc(${x(c.t1) - x(c.t0)}% - 2px)" title="${esc([nomT(c), plage(c), nom, coachsDe(c)].filter(Boolean).join(' · '))}"><b>${esc(nomT(c))}</b>${c.n ? '*' : ''} <span>${esc(h(c.t0) + '-' + h(c.t1))}</span></span>`).join('') || (L.length ? '' : '<i>libre</i>')}</div>`).join('');
      return `<div class="a-en-la k-${esc(k)}${L.length ? '' : ' a-en-rien'}"><div class="a-en-ns">${esc(nom)}</div><div>${pistes}</div></div>`;
    }).join('');
    return section(jourL(j), bloc(`<div class="a-en-axe" aria-hidden="true"><div>${axe}</div></div><div class="a-en-gl" style="--pas:${60 / span * 100}%">${salles}</div>${libres.length ? `<p class="a-en-libres">Libre : ${esc(libres.join(', '))}</p>` : ''}`, 'a-en-jg'));
  }).join('');
}

export function vuesEntr(ENT, vue) {
  const sl = ENT.salles, plat = crPlat(ENT);
  const corps = vue === 'jour' ? vueJour(plat, sl, parHeure(ENT)) : vue === 'salle' ? vueSalle(plat, sl, parHeure(ENT)) : vue === 'coach' ? vueCoach(ENT, plat, sl) : vue === 'globale' ? vueGlobale(plat, sl) : vueEquipe(ENT, sl);
  const n = [...new Set(plat.map(c => c.n).filter(Boolean))];
  return corps + (n.length ? `<p class="a-bas">* ${esc(n.map(x => x === 'selon dispo' ? 'selon disponibilité' : x).join(', '))}</p>` : '');
}

// La phrase sous le titre, selon la vue
const AU = { PDS: 'au Palais' };
export function phraseEntr(ENT, vue) {
  const plat = crPlat(ENT), n = nb(ENT.equipes.reduce((k, e) => k + e.cr.length, 0), 'créneau', 'créneaux') + ' par semaine';
  if (vue === 'globale') return 'Qui occupe quelle salle, heure par heure.';
  if (vue === 'salle') return n + ', dans ' + nb(Object.keys(ENT.salles).length, 'salle') + '.';
  if (vue !== 'coach') return n + '.';
  const L = rangs(ENT, plat), ou = s => AU[s] || 'à ' + salleC(ENT.salles[s]);
  const ench = L.flatMap(l => l.enchaine.map(([a, b]) => `${l.nom} enchaîne deux groupes le ${JOURS_L[a.j]} ${a.s === b.s ? ou(a.s) : '(' + salleC(ENT.salles[a.s]) + ' puis ' + salleC(ENT.salles[b.s]) + ')'}.`));
  return [nb(L.length, 'entraîneur') + '.', ...ench].join(' ');
}
