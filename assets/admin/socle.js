// Socle de l'admin (décembre 2026) : ligne, signal, fiche, panneau du bas, messages. Un seul modèle pour tous les onglets, style dans assets/admin.css.
// Aucun accès à la page au chargement : les textes HTML sont testables, le reste démarre avec demarrerSocle().
import { esc, fd, hm, maj, nomCourt, pictoSvg, wkLabel } from '../model.js';
import { chip } from '../ui.js';

const $ = s => document.querySelector(s);
const TR = (d, t = 18, e = 2) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const COCHE = TR('M5 12.5l4.5 4.5L19 7.5', 18, 3), CHEVRON = TR('M9 5l7 7-7 7', 16), CROIX = TR('M6 6l12 12M18 6L6 18', 22);

/* ---------- lignes ----------
   attr : attributs du bouton, déjà échappés (ex. data-sel="WAGTVXK"). choisi : ligne dont la fiche est affichée. */
const NIV = ['verif', 'urgent', 'fait', 'info'];
// Signal : rien quand tout va bien ; verif = orange, urgent = rouge, fait = vert, info = gris (texte seul, pour une échéance)
export const signal = (niveau, texte) => !niveau || !texte ? '' : `<span class="a-sig a-${NIV.includes(niveau) ? niveau : 'info'}">${esc(texte)}</span>`;
// Même signal sur une ligne de match à planifier : un rond à droite, suivi du texte à partir de 1440 px (lu seulement, en dessous)
const ROND = { verif: 'M12 5v9M12 19v.2', fait: 'M5 12.5l4.5 4.5L19 7.5', urgent: 'M7 7l10 10M17 7L7 17' };
export const rond = (niveau, texte) => !ROND[niveau] || !texte ? '' : `<span class="a-sig a-pt a-${niveau}" title="${esc(texte)}"><i aria-hidden="true">${TR(ROND[niveau], 14, 3.5)}</i><span>${esc(texte)}</span></span>`;
const lieu = m => `<span class="a-pic ${m.home ? 'a-dom' : 'a-ext'}" role="img" aria-label="${m.home ? 'à domicile' : 'à l\'extérieur'}">${pictoSvg(m.home, 20)}</span>`;
const equipe = m => chip(m.k, m.team, nomCourt(m.team, { seniors: false }));
// Date et heure d'un match : celles de Gesthand, ou un créneau { le, h } proposé ou décidé ; sinon le week-end
const quand = (m, cr) => cr ? [fd(cr.le), cr.h] : m.dated ? [fd(m.le), hm(m.t)] : [m.wk ? wkLabel(m.wk).big : 'Sans date', ''];
const bouton = (cl, dedans, { attr = '', choisi = false, href = '' } = {}) => href
  ? `<a class="a-lg ${cl}" href="${esc(href)}"${attr ? ' ' + attr : ''}>${dedans}</a>`
  : `<button type="button" class="a-lg ${cl}"${choisi ? ' aria-current="true"' : ''}${attr ? ' ' + attr : ''}>${dedans}</button>`;
// Ligne de match, partout dans cet ordre : équipe, date · heure, maison ou van, adversaire, signal
export function ligneMatch(m, { creneau = null, sig = '', ...o } = {}) {
  const [d, h] = quand(m, creneau);
  return bouton('a-lm', `${equipe(m)}<span class="a-qd"><b>${esc(d)}</b>${h ? ' · ' + esc(h) : ''}</span>${lieu(m)}<span class="a-adv">${esc(m.opp)}</span>${sig}`, o);
}
// Toute autre ligne : texte, précision en gris, signal ou échéance à droite, flèche si elle mène ailleurs
export const ligne = ({ sur = '', texte, detail = '', sig = '', fleche = false, fort = false, ...o }) => bouton('a-lt', `<span class="a-tx">${sur}${fort ? `<b>${esc(texte)}</b>` : esc(texte)}${detail ? ` <small>${esc(detail)}</small>` : ''}</span>${sig}${fleche ? `<i class="a-fl">${CHEVRON}</i>` : ''}`, o);
// Ligne d'un changement d'import : équipe, maison ou van, adversaire, avant → après (dessous sur téléphone et tablette)
export const ligneChange = (m, { avant = '', apres, niveau = '' }) => `<div class="a-lg a-ch">${equipe(m)}<span class="a-chm">${lieu(m)}<span class="a-adv">${esc(m.opp)}</span></span><span class="a-av">${avant ? `<span>${esc(avant)}</span> <i role="img" aria-label="devient">→</i> ` : ''}<b${niveau ? ` class="a-${niveau}"` : ''}>${esc(apres)}</b></span></div>`;
// Ligne d'un import : date · heure, ce qu'il a changé, « En ligne »
export const ligneImport = ({ date, heure, texte, enLigne = false, ...o }) => bouton('a-li', `<span class="a-qd"><b>${esc(date)}</b> · ${esc(heure)}</span><span class="a-tx">${esc(texte)}</span>${enLigne ? '<span class="a-enl">En ligne</span>' : ''}`, o);
// Échéance repliée de « Plus tard »
export const repli = (titre, detail, lignes, ouvert = false) => `<details class="a-rp"${ouvert ? ' open' : ''}><summary><b>${esc(titre)}</b><small>${esc(detail)}</small><i class="a-fl">${CHEVRON}</i></summary>${lignes}</details>`;
export const bloc = (lignes, cl = '') => `<div class="a-bloc${cl ? ' ' + cl : ''}">${lignes}</div>`;
export const section = (titre, corps, action = '') => `<section class="a-sec"><div class="a-st"><h2>${esc(titre)}</h2>${action}</div>${corps}</section>`;
// Bloc vide : en vert si c'est une bonne nouvelle, en gris sinon
export const vide = (texte, bonne = false) => `<div class="a-bloc a-vide${bonne ? ' a-ok' : ''}">${bonne ? COCHE : ''}${esc(texte)}</div>`;

/* ---------- fiche ----------
   Partout dans cet ordre : équipe, date et heure, adversaire, ce qui est à vérifier, boutons, autres créneaux, date limite, compétition et code.
   Le premier bouton est l'action conseillée : c'est le seul en noir. */
export const btn = (b, principal = false) => b.href
  ? `<a class="btn${principal ? ' pri' : ''}" href="${esc(b.href)}"${b.attr ? ' ' + b.attr : ''}>${esc(b.t)}</a>`
  : `<button class="btn${principal ? ' pri' : ''}" type="button"${b.attr ? ' ' + b.attr : ''}>${esc(b.t)}</button>`;
export function ficheHtml({ m = null, creneau = null, titre = '', etat = '', points = [], texte = '', boutons = [], autres = [], limite = '', pied = '', corps = '', apres = '', principal = true, paire = false }) {
  const [d, h] = m ? quand(m, creneau) : [];
  const verif = points.length > 1 ? `<ul class="a-verif">${points.map(p => `<li>${esc(maj(p))}</li>`).join('')}</ul>` : points.length ? `<p class="a-verif">${esc(maj(points[0]))}</p>` : '';
  return `<div class="a-ft">${m ? equipe(m) : ''}<h2>${m ? esc(d + (h ? ' à ' + h : '')) : esc(titre)}</h2></div>${m ? `<p class="a-fa">${lieu(m)}${m.home ? 'contre' : 'à'} ${esc(m.opp)}</p>` : ''}${etat ? `<p class="a-fe">${etat}</p>` : ''}${verif}${texte ? `<p>${esc(texte)}</p>` : ''}${corps}`
    + (boutons.length ? `<div class="a-bts${paire ? ' a-paire' : ''}">${boutons.map((b, i) => btn(b, principal && !i)).join('')}</div>` : '') + apres
    + (autres.length ? `<h3>Autres créneaux</h3><div class="a-cr">${autres.map(b => btn(b)).join('')}</div>` : '')
    + (limite || pied ? `<div class="a-pied">${limite ? `<p>${esc(limite)}</p>` : ''}${pied ? `<p>${esc(pied)}</p>` : ''}</div>` : '');
}

/* ---------- panneau du bas (téléphone) ----------
   Fiche : <aside class="a-fiche"> placé à droite de la liste (.a-duo), dans admin.html ou créé une seule fois : l'onglet réécrit son contenu, jamais l'élément.
   Sur téléphone, montrerFiche() le déplace dans le <dialog> du bas ; à la fermeture, il reprend sa place. Même chose pour un formulaire avec ouvrirPanneau(). */
export const telephone = () => matchMedia('(max-width:699px)').matches;
let P = null; // { el, repere, ferme } : élément montré dans le panneau, sa place d'origine, rappel à la fermeture
export function ouvrirPanneau(el, { titre = 'Détail', ferme = null } = {}) {
  const d = $('#panneau');
  arreter();
  if (P && P.el === el) { $('#panS').scrollTop = 0; return; }
  fermerPanneau();
  const repere = document.createComment('panneau'); el.before(repere);
  P = { el, repere, ferme };
  $('#panC').append(el); d.setAttribute('aria-label', titre); $('#panT').textContent = titre;
  $('#panM').append($('#bloc'), $('#msg')); // les messages restent lisibles par-dessus le fond grisé
  d.showModal(); d.focus({ preventScroll: true }); $('#panS').scrollTop = 0;
}
export function fermerPanneau() { arreter(); const d = $('#panneau'); if (d && d.open) d.close(); rendre(); }
// Fermeture par la croix, le fond grisé ou le doigt : le tiroir descend d'abord
let DESCENTE = null;
function arreter() { if (DESCENTE) { DESCENTE.cancel(); DESCENTE = null; } const d = $('#panneau'); if (d) d.style.translate = d.style.transition = ''; }
function descendre() {
  const d = $('#panneau'); if (!d.open || DESCENTE) return;
  const depart = d.style.translate || '0 0';
  DESCENTE = d.animate([{ translate: depart }, { translate: '0 100%' }], { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 180, easing: 'ease-in', fill: 'forwards' });
  DESCENTE.onfinish = fermerPanneau;
}
/* Au doigt, comme une feuille d'application : tirer vers le bas referme (depuis la poignée, ou depuis le contenu quand il est tout en haut).
   Quand tout tient dans le tiroir, rien ne défile ni ne rebondit. */
function tirer(d) {
  let T = null;
  d.addEventListener('touchstart', e => {
    const t = e.touches[0];
    T = e.touches.length > 1 || e.target.closest('input,select,textarea') ? null : { x: t.clientX, y: t.clientY, at: e.timeStamp, dy: 0, mode: '' };
  }, { passive: true });
  d.addEventListener('touchmove', e => {
    if (!T) return;
    const dx = e.touches[0].clientX - T.x, dy = e.touches[0].clientY - T.y, s = $('#panS');
    if (!T.mode) {
      if (Math.abs(dx) > Math.abs(dy)) { T = null; return; }
      T.mode = dy > 0 && (s.scrollTop <= 0 || e.target.closest('#panH')) ? 'tire' : s.scrollHeight > s.clientHeight ? 'defile' : 'fige';
    }
    if (T.mode === 'defile') return;
    if (e.cancelable) e.preventDefault();
    if (T.mode === 'tire') { T.dy = Math.max(0, dy); d.style.transition = 'none'; d.style.translate = `0 ${T.dy}px`; }
  }, { passive: false });
  const fin = e => {
    if (!T) return; const { mode, dy, at } = T; T = null;
    if (mode !== 'tire') return;
    d.style.transition = '';
    if (e.type === 'touchend' && (dy > 90 || (dy > 30 && dy / (e.timeStamp - at) > .5))) descendre(); else d.style.translate = '';
  };
  d.addEventListener('touchend', fin); d.addEventListener('touchcancel', fin);
}
// remet tout en place ; appelée aussi par l'évènement « close » (Échap, bouton Retour d'Android)
function rendre() {
  if (!P) return; const { el, repere, ferme } = P; P = null;
  if (repere.isConnected) repere.replaceWith(el); else el.remove();
  $('#mesH').append($('#bloc')); document.body.append($('#msg'));
  if (ferme) ferme();
}
export function montrerFiche(el, titre) { if (telephone()) ouvrirPanneau(el, { titre }); }

/* ---------- messages ----------
   say : ce qui est fait, en bas pendant quelques secondes. bloque : ce qui bloque ou attend, en haut avec son bouton. */
let minuteur = 0, RESTE = false;
export function say(t) {
  const m = $('#msg'); clearTimeout(minuteur);
  m.innerHTML = t ? COCHE + '<span>' + esc(t) + '</span>' : ''; m.classList.toggle('on', !!t);
  debloque();
  if (t) minuteur = setTimeout(() => { m.classList.remove('on'); m.textContent = ''; }, Math.min(12000, 3000 + 55 * t.length));
}
export const RECHARGER = { t: 'Recharger la page', attr: 'data-recharger="1"', pri: true };
export const JETONS = { t: 'Page des jetons GitHub', href: 'https://github.com/settings/personal-access-tokens', attr: 'target="_blank" rel="noopener"' };
// reste : le message survit au changement d'onglet et aux enregistrements suivants
export function bloque(titre, texte = '', { b = null, orange = false, reste = false } = {}) {
  const m = $('#msg'); clearTimeout(minuteur); m.classList.remove('on'); m.textContent = '';
  const z = $('#bloc'); RESTE = reste;
  z.innerHTML = `<div class="a-mes${orange ? '' : ' a-rouge'}"><p><b>${esc(titre)}</b> ${esc(texte)}</p>${b ? btn(b, !!b.pri) : ''}</div>`;
  if (P) $('#panS').scrollTop = 0; else if (z.getBoundingClientRect().top < 0) scrollTo(0, 0);
}
export function debloque() { const z = $('#bloc'); if (z && !RESTE) z.innerHTML = ''; }

/* ---------- bouton en cours : « Enregistrement… », grisé ---------- */
let CLIC = null; // dernier bouton touché
export function enCours(texte = 'Enregistrement…') {
  const b = CLIC && Date.now() - CLIC.at < 1000 && CLIC.b.isConnected ? CLIC.b : null; CLIC = null;
  if (!b || b.disabled) return () => { };
  const h = b.innerHTML; b.disabled = true; b.textContent = texte;
  return () => { if (b.textContent !== texte) return; b.disabled = false; b.innerHTML = h; if (b.isConnected && document.activeElement === document.body) b.focus({ preventScroll: true }); };
}

export function demarrerSocle() {
  const d = $('#panneau');
  $('#panX').innerHTML = CROIX;
  $('#panX').addEventListener('click', descendre);
  tirer(d);
  d.addEventListener('close', () => { if (!d.open) rendre(); }); // « close » arrive après coup : le panneau a pu être rouvert entre-temps
  // fond grisé : clic en dehors du cadre
  d.addEventListener('click', e => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) descendre(); });
  // écran agrandi ou tourné : la fiche reprend sa place à droite
  matchMedia('(max-width:699px)').addEventListener('change', e => { if (!e.matches) fermerPanneau(); });
  document.addEventListener('click', e => { const b = e.target.closest('button.btn'); CLIC = b ? { b, at: Date.now() } : null; if (e.target.closest('[data-recharger]')) location.reload(); }, true);
  document.addEventListener('change', () => { CLIC = null; }, true);
}
