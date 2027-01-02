import { VUES_ENTR } from '../entrainements-vues.js';
import { vuesEntr } from './entrainements-vues.js';
import { esc, maj, fd, fdl, JOURS_L, nomCourt, crPlat, creneauxDu, annulationsAVenir, annuler, creneauxAnnules, erreurCreneau, majCreneau, entrainementsTouches, memeCreneau, creneauAnnule } from '../model.js';
import { ligne, signal, section, bloc, vide, ficheHtml, telephone, ouvrirPanneau, fermerPanneau, enCours } from './socle.js';
import { duo } from './duo.js';
import { $, S, TODAY, app, commit, saved, echec, bloque, saveSettings } from './core.js';

// Entraînements de la saison (data/entrainements.json), en trois volets : la semaine (cinq vues, entrainements-vues.js),
// les annulations datées (settings.json) et les créneaux, modifiables. La vue choisie est gardée sur l'appareil.
const CLE = 'asa-admin-vue-entr';
const lue = () => { try { return localStorage.getItem(CLE); } catch { return null; } };
let vue = VUES_ENTR.includes(lue()) ? lue() : matchMedia('(max-width:699px)').matches ? 'jour' : 'equipe';
let VOLET = 'semaine';
export const vueEntr = () => vue;
export const voletEntr = () => VOLET;

const ecranA = duo('ea', 'Annulation'), ecranC = duo('ec', 'Créneau');
const nomG = c => c.team ? nomCourt(c.team, { seniors: false }) : c.label;
const salle = s => (S.ENT && S.ENT.salles[s]) || s;
const heures = c => c.de + ' à ' + c.a;

function montrerVolet(v) {
  VOLET = v;
  for (const b of document.querySelectorAll('#evolets button')) b.setAttribute('aria-pressed', String(b.dataset.ev === v));
  for (const k of ['semaine', 'annulations', 'creneaux']) $('#ev-' + k).hidden = k !== v;
}

function annulations(L) {
  const F = new Map();
  const lignes = L.map(a => {
    const k = 'a:' + a.le, C = creneauxAnnules(a);
    F.set(k, () => ficheHtml({ titre: maj(fdl(a.le)), principal: false, etat: `<span class="a-orange">Annulé</span>${a.motif ? '<br>' + esc(a.motif) : ''}`,
      corps: C.map(c => `<p>${esc([nomG(c), heures(c), salle(c.s)].join(' · '))}</p>`).join(''),
      boutons: [{ t: 'Modifier', attr: `data-eamod="${a.le}"` }, { t: 'Rétablir', attr: `data-eadel="${a.le}"` }] }));
    return ligne({ texte: fd(a.le), fort: true, detail: C.map(nomG).join(', '), sig: signal('verif', 'Annulé'), attr: `data-k="${k}"` });
  }).join('');
  ecranA.montrer(section('Annulations à venir', (lignes ? bloc(lignes) : vide('Aucun entraînement annulé.')) + '<p class="a-plus"><button class="btn" type="button" id="eaNouv">+ Annuler une date</button></p>'), F, F.keys().next().value);
}

function creneaux() {
  const F = new Map();
  const html = S.ENT.equipes.map((e, i) => {
    const l = e.cr.map((c, k) => {
      const cle = `c:${i}.${k}`, jour = maj(JOURS_L[c.j]);
      F.set(cle, () => ficheHtml({ titre: nomG(e), etat: `${esc(jour)} de ${esc(heures(c))}<br>${esc(salle(c.s))}`, texte: c.n ? maj(c.n) + '.' : '',
        boutons: [{ t: 'Modifier', attr: `data-ecmod="${i}.${k}"` }, { t: 'Retirer', attr: `data-ecdel="${i}.${k}"` }] }));
      return ligne({ texte: jour, fort: true, detail: [heures(c), salle(c.s)].join(' · '), attr: `data-k="${cle}"` });
    }).join('');
    return section(nomG(e), l ? bloc(l) : vide('Aucun créneau.'));
  }).join('') + '<p class="a-plus"><button class="btn" type="button" id="ecNouv">+ Ajouter un créneau</button></p>';
  ecranC.montrer(html, F, F.keys().next().value);
}

export function entrainements() {
  const el = $('#entr'); if (!el) return;
  document.querySelectorAll('#entSel [data-vue]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vue === vue)));
  el.innerHTML = S.ENT ? vuesEntr(S.ENT, vue) : vide('Planning des entraînements indisponible.');
  $('#evolets').hidden = !S.ENT;
  if (!S.ENT) return;
  const L = annulationsAVenir(S.ANN, TODAY);
  annulations(L); creneaux();
  $('#evolets').innerHTML = [['semaine', 'Semaine'], ['annulations', 'Annulations · ' + L.length], ['creneaux', 'Créneaux · ' + crPlat(S.ENT).length]].map(([k, t]) => `<button type="button" data-ev="${k}">${t}</button>`).join('');
  montrerVolet(VOLET);
}

/* ---------- formulaires : dans le panneau du bas sur téléphone ; ailleurs, à la place de la fiche ---------- */
const FORMS = [['eaNew', 'eaF', 'Annuler des entraînements'], ['ecNew', 'ecF', 'Créneau']];
let EDIT = null; // créneau en cours de modification : { i, k }, null pour un ajout
function ouvrir(id) {
  const [, fiche, titre] = FORMS.find(f => f[0] === id), z = $('#' + id);
  z.hidden = false; $('#' + fiche).hidden = true;
  if (telephone()) ouvrirPanneau(z, { titre, ferme: () => ranger(id) });
  else z.querySelector('input,select').focus();
}
function ranger(id) { $('#' + id).hidden = true; $('#' + FORMS.find(f => f[0] === id)[1]).hidden = false; }
// retour : revenir aussi au volet « Semaine » (changement d'onglet)
export function fermerEntr(retour = false) {
  for (const [id] of FORMS) { const z = $('#' + id); if (!z || z.hidden) continue; if (z.closest('#panneau')) fermerPanneau(); ranger(id); }
  if (retour && $('#ev-semaine')) montrerVolet('semaine');
}

// les créneaux du jour choisi, tous cochés ; ceux déjà annulés ce jour-là si la date l'est déjà.
// en plus : créneaux proposés après une indisponibilité du Palais (eux seuls sont cochés, avec les déjà annulés)
function cocher(en = null) {
  const le = $('#eaD').value, deja = (S.ANN || []).find(a => a.le === le), C = creneauxDu(S.ENT, le);
  const pris = c => deja || en ? creneauAnnule(S.ANN, le, c) || (en || []).some(x => memeCreneau(x, c)) : true;
  $('#eaC').innerHTML = '<legend>Créneaux annulés</legend>' + (C.length ? C.map((c, i) => `<label><input type="checkbox" value="${i}"${pris(c) ? ' checked' : ''}><span><b>${esc(nomG(c))}</b> ${esc(heures(c))} · ${esc(salle(c.s))}</span></label>`).join('') : `<p>${le ? 'Aucun entraînement ce jour-là.' : 'Choisis d\'abord la date.'}</p>`);
  $('#eaM').value = deja ? deja.motif || '' : $('#eaM').value;
}
function formAnnulation(le = '', en = null, motif = '') { $('#eaForm').reset(); $('#eaD').value = le; $('#eaD').min = TODAY; $('#eaM').value = motif; cocher(en); ouvrir('eaNew'); }
// depuis Disponibilités : le formulaire rempli avec les entraînements du Palais pris ce jour-là ; rien n'est publié avant validation
function proposer(le) {
  const ind = S.IND.find(i => i.d === le); if (!ind) return;
  fermerPanneau(); location.hash = 'entrainements';
  // après le changement d'onglet, qui remet ce volet sur « Semaine »
  setTimeout(() => { montrerVolet('annulations'); app.etat(); formAnnulation(le, entrainementsTouches(S.ENT, ind, S.ANN), ind.m === 'Indisponible' ? 'Palais indisponible' : ind.m.slice(0, 60)); }, 60);
}

function formCreneau(ref = null) {
  EDIT = ref ? { i: +ref.split('.')[0], k: +ref.split('.')[1] } : null;
  const c = EDIT ? S.ENT.equipes[EDIT.i].cr[EDIT.k] : null;
  $('#ecForm').reset();
  $('#ecG').innerHTML = S.ENT.equipes.map((e, i) => `<option value="${i}">${esc(nomG(e))}</option>`).join('');
  $('#ecJ').innerHTML = [1, 2, 3, 4, 5, 6].map(j => `<option value="${j}">${maj(JOURS_L[j])}</option>`).join('');
  $('#ecS').innerHTML = Object.entries(S.ENT.salles).map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('');
  $('#ecG').disabled = !!EDIT; $('#ecT').textContent = EDIT ? 'Modifier le créneau' : 'Ajouter un créneau';
  if (c) { $('#ecG').value = EDIT.i; $('#ecJ').value = c.j; $('#ecDe').value = c.de; $('#ecA').value = c.a; $('#ecS').value = c.s; $('#ecN').value = c.n || ''; }
  ouvrir('ecNew');
}

async function enregistrerCreneaux(ENT, quoi) {
  const fini = enCours();
  try { await commit({ 'data/entrainements.json': ENT }, 'Entraînements : ' + quoi); }
  catch (err) { fini(); echec(err); return false; }
  S.ENT = ENT; fini(); app.render(); saved('Enregistré. Le site sera à jour d\'ici une à deux minutes.'); return true;
}

$('#entSel').addEventListener('click', e => {
  const b = e.target.closest('button[data-vue]'); if (!b) return;
  vue = b.dataset.vue; try { localStorage.setItem(CLE, vue); } catch { }
  entrainements(); app.etat();
});
$('#evolets').addEventListener('click', e => { const b = e.target.closest('[data-ev]'); if (!b) return; fermerEntr(); montrerVolet(b.dataset.ev); app.etat(); b.focus(); });
$('#eaD').addEventListener('change', () => cocher());
for (const id of ['eaL', 'ecL']) $('#' + id).addEventListener('click', e => { if (e.target.closest('[data-k]')) fermerEntr(); }, true);
$('#eaForm').addEventListener('submit', async e => {
  e.preventDefault(); const le = $('#eaD').value; if (!le) return;
  const C = creneauxDu(S.ENT, le), cr = [...$('#eaC').querySelectorAll('input:checked')].map(x => C[+x.value]);
  if (!cr.length) { bloque('Aucun créneau coché.', 'Coche au moins un créneau à annuler.', { orange: true }); return; }
  if (await saveSettings({ ANN: annuler(S.ANN, { le, motif: $('#eaM').value.trim(), cr }, TODAY) }, 'Entraînements annulés le ' + le, 'Enregistré. Le site sera à jour d\'ici une à deux minutes.')) { fermerEntr(); ecranA.choisir('a:' + le); }
});
$('#ecForm').addEventListener('submit', async e => {
  e.preventDefault();
  const c = { j: +$('#ecJ').value, de: $('#ecDe').value, a: $('#ecA').value, s: $('#ecS').value, n: $('#ecN').value.trim() };
  const ko = erreurCreneau(c, S.ENT.salles); if (ko) { bloque(...ko, { orange: true }); return; }
  const i = EDIT ? EDIT.i : +$('#ecG').value, k = EDIT ? EDIT.k : null;
  if (!await enregistrerCreneaux(majCreneau(S.ENT, i, k, c, TODAY), (EDIT ? 'créneau modifié, ' : 'créneau ajouté, ') + S.ENT.equipes[i].label)) return;
  // les créneaux sont retriés : la fiche suit celui qu'on vient d'enregistrer
  fermerEntr(); ecranC.choisir(`c:${i}.` + S.ENT.equipes[i].cr.findIndex(x => x.j === c.j && x.de === c.de && x.a === c.a && x.s === c.s));
});
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-efermer]')) { fermerEntr(); return; }
  const ep = t.closest('[data-eaprop]'); if (ep) { proposer(ep.dataset.eaprop); return; }
  if (t.closest('#eaNouv')) { formAnnulation(); return; }
  if (t.closest('#ecNouv')) { formCreneau(); return; }
  const am = t.closest('[data-eamod]'); if (am) { fermerPanneau(); formAnnulation(am.dataset.eamod); return; }
  const ad = t.closest('[data-eadel]'); if (ad) { await saveSettings({ ANN: annuler(S.ANN, { le: ad.dataset.eadel }, TODAY) }, 'Entraînements rétablis le ' + ad.dataset.eadel, 'Enregistré. Les entraînements sont rétablis.'); return; }
  const cm = t.closest('[data-ecmod]'); if (cm) { fermerPanneau(); formCreneau(cm.dataset.ecmod); return; }
  const cd = t.closest('[data-ecdel]'); if (cd) {
    const [i, k] = cd.dataset.ecdel.split('.').map(Number), eq = S.ENT.equipes[i], c = eq.cr[k];
    if (confirm(`Retirer le créneau ${nomG(eq)} du ${JOURS_L[c.j]} ${heures(c)} ?`)) await enregistrerCreneaux(majCreneau(S.ENT, i, k, null, TODAY), 'créneau retiré, ' + eq.label);
  }
});
