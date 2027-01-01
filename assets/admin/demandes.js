import { esc, fd, fds, add, cleanCode, wkOf, wkLabel, DEM_TY, DEM_ST, RELANCE, dernierContact, aRelancer, aRevoir, recue, statutsDe, demEnCours, changerStatut, demChange, demGarder, sigDemarche, noterContact, annulable, annulerContact, etatMatch, etatLisible, hm, nomCourt, nomLong, CONGES } from '../model.js';
import { demandesGroupees, mailJuilliottes, liste, estFait } from './lundi.js';
import { chip } from '../ui.js';
import { $, TODAY, S, app, saveSettings } from './core.js';
import { ligne, signal, section, bloc, vide, repli, ficheHtml, ouvrirPanneau, fermerPanneau, telephone } from './socle.js';
import { duo } from './duo.js';
import { jourMois } from './messages.js';
import { inversion, mailInversion, mailInversionHtml } from './inversion.js';
import { nb } from './changements.js';

/* ---------- demandes en cours (inversions, reports, Juilliottes, mairie) ---------- */
const ecran = duo('dem', 'Démarche');
const saveDem = (l, what, ok = 'Enregistré.') => saveSettings({ DEM: demGarder(l, TODAY) }, 'Démarches : ' + what, ok);
const matchOf = c => S.UP.find(m => m.code === c) || null;
const codesOf = v => [...new Set(String(v || '').toUpperCase().split(/[\s,;]+/).map(cleanCode).filter(Boolean))];
// état enregistré à la création (« 2027-01-09 14:00 dom. ») rendu lisible
const avant = s => { const m = String(s || '').match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)|^sem\. \d{4}-(\d\d)/); return !m ? 'inconnu' : (m[1] ? fd(m[1]) + ' ' + m[2] : 'semaine ' + m[3] + ', non fixé') + (/dom\.$/.test(s) ? ', à domicile' : ', à l\'extérieur'); };
// demandes qui attendent une action : réponse ou envoi à faire, relance due, demande reçue à revoir, ou match modifié dans Gesthand
export const sigDem = d => sigDemarche(d, S.UP, TODAY);
export const faitDem = d => demEnCours(d) && estFait(S.FAITS, 't:dem-' + d.id, sigDem(d));
export const demBrut = () => S.DEM.filter(d => demEnCours(d) && (d.st === 'envoyer' || d.st === 'repondre' || aRelancer(d, TODAY) || aRevoir(d, TODAY) || demChange(d, S.UP).length));
export const demAFaire = () => demBrut().filter(d => !faitDem(d));
const groupeDue = w => add(w.jours[0].d, -30) <= TODAY; // la mairie veut un mois de délai
// tout ce qui est à traiter maintenant : ces démarches, et les demandes des Juilliottes à envoyer sans attendre
export const demMaintenant = () => demAFaire().length + groupees().filter(groupeDue).length;
export const demDe = code => S.DEM.find(d => demEnCours(d) && (d.codes || []).includes(code));
export const groupees = () => demandesGroupees({ indispos: S.IND, prets: S.PRETS, UP: S.UP, ENT: S.ENT, demandes: S.DEM, today: TODAY });
// « les 16-17 janv. », « le 28 févr. »
export const joursDe = L => L.length > 1 ? 'les ' + wkLabel(wkOf(L[0])).big : 'le ' + fd(L[0]).replace(/^\S+ /, '');

// « envoyée il y a 10 jours », « relancée hier »
const ecart = d => Math.round((Date.parse(TODAY) - Date.parse(d)) / 864e5);
const depuis = d => { const c = d.rel || d.rep || d.env; if (!c) return ''; const n = ecart(c); return (d.rel ? 'Relancée' : d.rep ? 'Répondu' : recue(d) ? 'Reçue' : 'Envoyée') + (n <= 0 ? ' aujourd\'hui' : n === 1 ? ' hier' : ' il y a ' + n + ' jours'); };
// signal d'une démarche : [niveau, texte]
function etatDe(d) {
  if (faitDem(d)) return ['fait', 'Fait le ' + jourMois(S.FAITS.find(f => f.k === 't:dem-' + d.id).le)];
  if (demEnCours(d) && demChange(d, S.UP).length) return ['verif', 'Modifié dans Gesthand'];
  if (d.st === 'envoyer') return ['urgent', 'À envoyer'];
  if (d.st === 'repondre') return ['urgent', 'À répondre'];
  if (aRevoir(d, TODAY)) return ['urgent', 'À revoir'];
  if (aRelancer(d, TODAY)) { const n = ecart(add(dernierContact(d), RELANCE)); return ['urgent', n > 0 ? nb(n, 'jour') + ' de retard' : 'À relancer aujourd\'hui']; }
  if (d.st === 'attente' && dernierContact(d) && (!recue(d) || d.rel)) return ['info', 'Relance le ' + jourMois(add(dernierContact(d), RELANCE))];
  if (d.st === 'attente' && d.rev) return ['info', 'À revoir le ' + jourMois(d.rev)];
  return ['info', (DEM_ST[d.st] || '') + (d.fin ? ' le ' + jourMois(d.fin) : '')];
}
const titre = d => (demEnCours(d) && d.st === 'envoyer' ? 'Envoyer à ' : d.st === 'repondre' ? 'Répondre à ' : aRevoir(d, TODAY) ? 'À revoir, ' : aRelancer(d, TODAY) ? 'Relancer ' : '') + d.qui + ' : ' + d.obj;
// entrante (reçue) ou sortante : la même mention sur chaque ligne et dans la fiche
const sens = d => `<span class="a-sens"><i aria-hidden="true">${recue(d) ? '↙' : '↗'}</i> ${recue(d) ? 'Entrante' : 'Sortante'}</span>`;
const bHist = c => ({ t: 'Histoire du match', attr: `data-hist="${esc(c)}"` });
// mail d'inversion : tant que la demande est à envoyer ou sans réponse, et que le Palais est libre à la date retour
function mailDe(d) {
  const m = d.ty === 'inversion' && !recue(d) && ['envoyer', 'attente'].includes(d.st) && (d.codes || []).length === 1 && matchOf(d.codes[0]);
  const x = m && inversion(m, { UP: S.UP, AN: S.AN, conges: CONGES, today: TODAY });
  return x && x.creneau ? { m, txt: mailInversion(m, x.creneau) } : null;
}
function fiche(d) {
  const ch = demChange(d, S.UP), codes = d.codes || [], ouvert = demEnCours(d);
  const info = [recue(d) ? 'Reçue le ' + fd(d.env) : '', d.st === 'envoyer' ? 'Pas encore envoyée' : d.st === 'repondre' ? 'Sans réponse de notre part' : ouvert ? (recue(d) && !d.rep && !d.rel ? '' : depuis(d)) : (DEM_ST[d.st] || '') + (d.fin ? ' le ' + fd(d.fin) : ''), d.note || ''].filter(Boolean).join(' · ');
  const corps = `<p>${esc(info)}</p>` + codes.map(c => {
    const m = matchOf(c), x = ch.find(y => y.c === c);
    return `<div class="a-dm">${m ? chip(m.k, m.team, nomCourt(m.team, { seniors: false })) + `<span>${m.home ? 'contre' : 'à'} ${esc(m.opp)}</span>` : ''}<small>${esc(!m ? etatLisible(m) : (m.dated ? fd(m.le) + ' · ' + hm(m.t) : wkLabel(m.wk).big + ', non fixé') + (m.home ? ', à domicile' : ', à l\'extérieur'))} · code ${esc(c)}</small>`
      + (x ? `<p class="a-verif">Modifié dans Gesthand (avant : ${esc(avant(d.was[c]))})${d.st === 'saisie' ? '' : ' : la démarche a sans doute abouti'}</p>` : '')
      + (m && codes.length > 1 ? `<button class="btn" type="button" data-hist="${esc(c)}">Histoire du match</button>` : '') + '</div>';
  }).join('');
  const b = (t, a) => ({ t, attr: `${a}="${esc(d.id)}"` });
  const mail = mailDe(d);
  const action = d.st === 'repondre' ? b('Répondu aujourd\'hui', 'data-repondu') : d.st === 'attente' ? b('Relancé aujourd\'hui', 'data-rel') : d.st === 'envoyer' ? b('Marquer comme envoyée', 'data-envoye') : null;
  return ficheHtml({ titre: titre(d), etat: signal(...etatDe(d)), texte: (DEM_TY[d.ty] || d.ty) + ' · ' + d.qui, corps: sens(d) + corps, principal: !!action,
    boutons: [action, mail ? { t: 'Copier le mail d\'inversion', attr: `data-copy="${esc(mail.txt)}"` } : null, annulable(d, TODAY) ? b(d.avant.act === 'relance' ? 'Annuler la relance' : 'Annuler la réponse', 'data-annule') : null, b('Modifier', 'data-dedit'), ouvert ? b('Annuler la demande', 'data-dann') : null, b('Retirer', 'data-ddel'), codes.length === 1 && matchOf(codes[0]) ? bHist(codes[0]) : null].filter(Boolean),
    apres: `<label class="a-statut">Statut<select data-st="${esc(d.id)}">${statutsDe(d).map(k => `<option value="${k}"${k === d.st ? ' selected' : ''}>${DEM_ST[k]}</option>`).join('')}</select></label>${mail ? mailInversionHtml(mail.m, mail.txt) : ''}` });
}
// Proposition du site : un week-end sans Palais pour lequel aucune démarche n'est notée
const titreG = w => 'Demander les Juilliottes pour ' + joursDe(w.jours.map(x => x.d));
const etatG = w => groupeDue(w) ? ['urgent', 'Dès que possible'] : ['info', 'Avant le ' + jourMois(add(w.jours[0].d, -30))];
function ficheG(w) {
  const n = w.jours.reduce((k, x) => k + x.matchs.length, 0), e = w.jours.reduce((k, x) => k + x.entr.length, 0);
  const quoi = liste([n ? nb(n, 'match') + ' à reloger' : '', e ? nb(e, 'entraînement') : ''].filter(Boolean)) || 'Rien de fixé pour l\'instant';
  return ficheHtml({ titre: titreG(w), etat: signal(...etatG(w)), texte: 'Juilliottes · ' + QUI.juilliottes + ' · proposée par le site',
    corps: sens({}) + `<p>${esc(quoi)}${w.motifs.length ? ' · ' + esc(w.motifs.join(' ; ')) : ''}</p><ul class="a-jours">${w.jours.map(x => `<li><b>${esc(fd(x.d))}</b> ${hm(x.creneau.de)}-${hm(x.creneau.a)}${x.matchs.length ? ' · ' + x.matchs.map(m => esc(nomCourt(m.team)) + ' ' + hm(m.t)).join(', ') : ''}</li>`).join('')}</ul>`,
    boutons: [{ t: 'Copier le mail', attr: `data-copy="${esc(mailJuilliottes(w))}"` }, { t: 'Ajouter au suivi', attr: `data-grp="${esc(w.cle)}"` }, { t: 'Annuler la demande', attr: `data-gann="${esc(w.cle)}"` }] });
}

export function demandes() {
  if (!$('#demL')) return;
  const ouv = S.DEM.filter(demEnCours), fin = S.DEM.filter(d => !demEnCours(d) && d.st !== 'annulee'), ann = S.DEM.filter(d => d.st === 'annulee'), af = demAFaire(), G = groupees(), F = new Map();
  ouv.sort((a, b) => dernierContact(a).localeCompare(dernierContact(b))); // la plus ancienne sans nouvelles d'abord
  for (const L of [fin, ann]) L.sort((a, b) => (b.fin || '').localeCompare(a.fin || ''));
  const l = d => { const k = 'd:' + d.id; F.set(k, () => fiche(d)); return ligne({ sur: sens(d), texte: titre(d), sig: signal(...etatDe(d)), attr: `data-k="${esc(k)}"` }); };
  const lg = w => { const k = 'g:' + w.cle; F.set(k, () => ficheG(w)); return ligne({ sur: sens({}), texte: titreG(w), sig: signal(...etatG(w)), attr: `data-k="${esc(k)}"` }); };
  const now = ouv.filter(d => af.includes(d)).map(l).join('') + G.filter(groupeDue).map(lg).join('');
  const tard = ouv.filter(d => !af.includes(d) && d.st !== 'acceptee').map(l).join('') + G.filter(w => !groupeDue(w)).map(lg).join('');
  const acc = ouv.filter(d => !af.includes(d) && d.st === 'acceptee'), liste = (L, rien) => L.length ? bloc(L.map(l).join('')) : vide(rien);
  const html = '<p class="a-plus"><button class="btn" type="button" id="demNouv">+ Nouvelle démarche</button></p>'
    + section('Maintenant', now ? bloc(now) : vide('Rien à traiter maintenant.', true))
    + section('Plus tard', tard ? bloc(tard) : vide('Rien de prévu.'))
    + section('Acceptées, à saisir dans Gesthand', liste(acc, 'Aucune.'))
    + section('Terminées', fin.length ? bloc(repli('Afficher', String(fin.length), fin.map(l).join(''))) : vide('Aucune.'))
    + section('Annulées', ann.length ? bloc(repli('Afficher', String(ann.length), ann.map(l).join(''))) : vide('Aucune.'));
  ecran.montrer(html, F, F.keys().next().value);
}

/* ---------- formulaire : ajout et modification ----------
   Sur téléphone dans le panneau du bas ; ailleurs, à la place de la fiche. */
let edit = null; // id de la demande en cours de modification
const QUI = { mairie: 'Service des sports (mairie)', juilliottes: 'Service des sports (mairie)' };
function remplir(d) {
  $('#demTy').value = d.ty || 'inversion'; $('#demQui').value = d.qui || ''; $('#demObj').value = d.obj || ''; $('#demCodes').value = (d.codes || []).join(' ');
  $('#demSens').value = recue(d) ? 'recue' : 'envoyee'; $('#demRev').value = d.rev || ''; selonSens();
  $('#demEnv').value = d.st === 'envoyer' ? '' : d.env || TODAY; $('#demPas').checked = d.st === 'envoyer' || d.st === 'repondre'; $('#demNote').value = d.note || '';
  $('#demT').textContent = edit ? 'Modifier la démarche' : 'Nouvelle démarche'; $('#demOk').textContent = edit ? 'Enregistrer' : 'Ajouter et publier';
}
// libellés et champs du formulaire selon le sens
function selonSens() {
  const r = $('#demSens').value === 'recue';
  $('#demEnvL').textContent = r ? 'Reçue le' : 'Envoyée le'; $('#demPasL').textContent = r ? 'Pas encore répondu' : 'Pas encore envoyée'; $('#demRevF').hidden = !r;
}
$('#demSens').addEventListener('change', selonSens);
const vider = () => { edit = null; $('#demForm').reset(); $('#demMsg').textContent = ''; delete $('#demForm').dataset.ok; remplir({}); };
function ouvrir() {
  const z = $('#demNew'); z.hidden = false; $('#demF').hidden = true;
  if (telephone()) ouvrirPanneau(z, { titre: $('#demT').textContent, ferme: ranger });
  else { z.scrollTop = 0; $('#demTy').focus(); }
}
function ranger() { $('#demNew').hidden = true; $('#demF').hidden = false; }
export function fermerForm() { if (!$('#demNew') || $('#demNew').hidden) return; if ($('#demNew').closest('#panneau')) fermerPanneau(); ranger(); }
$('#demL').addEventListener('click', e => { if (e.target.closest('[data-k]')) fermerForm(); }, true); // toucher une ligne : la fiche reprend la place du formulaire
$('#demTy').addEventListener('change', () => { if (!$('#demQui').value && QUI[$('#demTy').value]) $('#demQui').value = QUI[$('#demTy').value]; });
$('#demNo').addEventListener('click', () => { fermerForm(); vider(); $('#demNouv')?.focus(); });
$('#demNew').addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#demNew').closest('#panneau')) { fermerForm(); $('#demNouv')?.focus(); } });
$('#demForm').addEventListener('submit', async e => {
  e.preventDefault();
  const codes = codesOf($('#demCodes').value), inconnus = codes.filter(c => !matchOf(c));
  if (inconnus.length && !$('#demForm').dataset.ok) { $('#demMsg').textContent = 'Code' + (inconnus.length > 1 ? 's' : '') + ' absent' + (inconnus.length > 1 ? 's' : '') + ' des matchs à venir : ' + inconnus.join(', ') + '. Vérifie, ou clique de nouveau pour enregistrer quand même.'; $('#demForm').dataset.ok = '1'; return; }
  const old = S.DEM.find(d => d.id === edit), was = {};
  // état de chaque match au moment de la demande, pour repérer ensuite sa modification dans Gesthand
  for (const c of codes) was[c] = old && old.was && c in old.was ? old.was[c] : etatMatch(matchOf(c));
  const pas = $('#demPas').checked, r = $('#demSens').value === 'recue';
  const d = { ...(old || { id: Date.now().toString(36), st: 'attente' }), ty: $('#demTy').value, qui: $('#demQui').value.trim(), obj: $('#demObj').value.trim(), codes, was, sens: r ? 'recue' : '', rev: r ? $('#demRev').value : '', env: pas && !r ? '' : $('#demEnv').value || TODAY, note: $('#demNote').value.trim() };
  if (pas) { d.st = r ? 'repondre' : 'envoyer'; delete d.fin; delete d.rel; delete d.rep; } else if (d.st === 'envoyer' || d.st === 'repondre') d.st = 'attente';
  if (!r) { delete d.sens; delete d.rep; }
  if (old && old.st === 'annulee' && !old.env && d.st === 'annulee') delete d.env;
  for (const k of ['rel', 'rep', 'rev', 'fin', 'env']) if (!d[k]) delete d[k];
  if (!d.note) delete d.note;
  delete d.avant; // modifiée à la main : la dernière relance ou réponse ne s'annule plus
  const ok = await saveDem(S.DEM.filter(x => x.id !== d.id).concat([d]), (old ? 'modification' : 'nouvelle démarche') + ' (' + d.qui + ')');
  if (ok) { fermerForm(); vider(); ecran.choisir('d:' + d.id); }
});
$('#demForm').addEventListener('input', () => { delete $('#demForm').dataset.ok; $('#demMsg').textContent = ''; });

/* ---------- actions sur une demande ---------- */
const maj = async (id, f, what, ok) => { const d = S.DEM.find(x => x.id === id); if (d && !await saveDem(S.DEM.map(x => x.id === id ? f({ ...x }) : x), what + ' (' + d.qui + ')', ok)) app.render(); }; // échec : la liste revient à l'état enregistré
// Formulaire prérempli pour le match d'un conflit (indisponibilité) ou d'une date de report
function suivre(code, ty) {
  const m = matchOf(code); if (!m) return;
  const rep = ty === 'report', jui = !rep && m.le < add(TODAY, 30); vider();
  remplir({ ty: rep ? 'report' : jui ? 'juilliottes' : 'inversion', qui: jui ? QUI.juilliottes : m.opp, obj: (rep ? 'Report de ' : jui ? 'Gymnase des Juilliottes pour ' : 'Inversion de ') + nomLong(m.team) + (m.home ? ' contre ' : ' à ') + m.opp + ' (' + (m.dated ? fds(m.le) : 'semaine ' + m.wk.slice(5)) + ')', codes: [m.code], ...(!jui ? { st: 'envoyer' } : {}) }); // report ou inversion : le mail reste à envoyer
  location.hash = '#demarches'; setTimeout(ouvrir, 60); /* après le changement d'onglet, qui ferme le panneau */
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-rel],[data-repondu],[data-annule],[data-envoye],[data-dedit],[data-ddel],[data-suivre],[data-grp],[data-dann],[data-gann],[data-aller],#demNouv'); if (!t) return;
  if (t.id === 'demNouv') { vider(); ouvrir(); }
  else if (t.dataset.aller) { fermerForm(); ecran.choisir(t.dataset.aller, { montre: false }); if (telephone()) setTimeout(() => ecran.choisir(t.dataset.aller, { montre: true }), 60); }
  else if (t.dataset.rel) maj(t.dataset.rel, d => noterContact(d, 'relance', TODAY), 'relance', 'Relance notée. Prochaine relance dans une semaine sans réponse.');
  else if (t.dataset.repondu) maj(t.dataset.repondu, d => noterContact(d, 'reponse', TODAY), 'réponse', 'Réponse notée.');
  else if (t.dataset.annule) maj(t.dataset.annule, annulerContact, 'annulation d\'une relance ou d\'une réponse', 'Annulé : la démarche est revenue à son état d\'avant.');
  else if (t.dataset.envoye) maj(t.dataset.envoye, d => changerStatut(d, 'attente', TODAY), 'statut ' + DEM_ST.attente, 'Enregistré.');
  else if (t.dataset.ddel) { const d = S.DEM.find(x => x.id === t.dataset.ddel); if (d) saveDem(S.DEM.filter(x => x !== d), 'retrait (' + d.qui + ')', 'Démarche retirée.'); }
  else if (t.dataset.dann) maj(t.dataset.dann, d => changerStatut(d, 'annulee', TODAY), 'annulation', 'Démarche annulée.');
  else if (t.dataset.grp || t.dataset.gann) {
    const non = !!t.dataset.gann, w = groupees().find(x => x.cle === (t.dataset.gann || t.dataset.grp)); if (!w) return;
    const d = { id: Date.now().toString(36), st: 'envoyer', ty: 'juilliottes', qui: QUI.juilliottes, obj: 'Juilliottes : ' + w.jours.map(x => fds(x.d) + ' ' + hm(x.creneau.de) + '-' + hm(x.creneau.a)).join(', '), codes: [], was: {}, jours: w.jours.map(x => x.d) };
    // annulée : gardée avec ses jours, le site ne la propose plus
    saveDem(S.DEM.concat([non ? changerStatut(d, 'annulee', TODAY) : d]), non ? 'demande annulée (Juilliottes)' : 'demande à préparer (Juilliottes)', non ? 'Démarche annulée.' : 'Ajoutée au suivi. Une fois le mail parti, marque-la comme envoyée.').then(ok => { if (ok && !non) ecran.choisir('d:' + d.id, { montre: true }); });
  }
  else if (t.dataset.dedit) { vider(); edit = t.dataset.dedit; remplir(S.DEM.find(x => x.id === edit) || {}); ouvrir(); }
  else if (t.dataset.suivre) suivre(t.dataset.suivre, t.dataset.ty);
});
document.addEventListener('change', e => {
  const s = e.target.closest('[data-st]'); if (!s) return;
  const st = s.value, d0 = S.DEM.find(x => x.id === s.dataset.st); if (!d0) return;
  const ok = st === 'acceptee' && d0.ty === 'juilliottes' ? 'Enregistré. Pense à noter le créneau prêté dans Disponibilités.'
    : st === 'acceptee' && (d0.ty === 'inversion' || d0.ty === 'report') ? 'Enregistré. La démarche reste en cours jusqu\'à sa saisie dans Gesthand.' : 'Enregistré.';
  maj(s.dataset.st, d => changerStatut(d, st, TODAY), 'statut ' + DEM_ST[st], ok);
});
vider();
