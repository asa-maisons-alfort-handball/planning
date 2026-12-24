import { esc, fds, add, cleanCode, DEM_TY, DEM_ST, RELANCE, dernierContact, aRelancer, demEnCours, changerStatut, demChange, demGarder, etatMatch, etatLisible, hm, nomCourt } from '../model.js';
import { demandesGroupees, mailJuilliottes } from './lundi.js';
import { chip } from '../ui.js';
import { $, TODAY, S, app, saveSettings } from './core.js';

/* ---------- demandes en cours (inversions, reports, Juilliottes, mairie) ---------- */
const saveDem = (l, what, ok = 'Enregistré.') => saveSettings({ DEM: demGarder(l, TODAY) }, 'Démarches : ' + what, ok);
const matchOf = c => S.UP.find(m => m.code === c) || null;
const codesOf = v => [...new Set(String(v || '').toUpperCase().split(/[\s,;]+/).map(cleanCode).filter(Boolean))];
// état enregistré à la création (« 2027-01-09 14:00 dom. ») rendu lisible
const avant = s => { const m = String(s || '').match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)|^sem\. \d{4}-(\d\d)/); return !m ? 'inconnu' : (m[1] ? fds(m[1]) + ' ' + m[2] : 'semaine ' + m[3] + ', non fixé') + (/dom\.$/.test(s) ? ', à domicile' : ', à l\'extérieur'); };
// demandes qui attendent une action : relance due, ou match modifié dans Gesthand
export const demAFaire = () => S.DEM.filter(d => demEnCours(d) && (d.st === 'envoyer' || aRelancer(d, TODAY) || demChange(d, S.UP).length));
// tout ce qui est à traiter maintenant : ces démarches, et les demandes des Juilliottes à envoyer sans attendre (la mairie veut un mois de délai)
export const demMaintenant = () => demAFaire().length + groupees().filter(w => add(w.jours[0].d, -30) <= TODAY).length;
export const demDe = code => S.DEM.find(d => demEnCours(d) && (d.codes || []).includes(code));

// « envoyée il y a 10 jours », « relancée hier »
const depuis = d => { const c = dernierContact(d); if (!c) return ''; const n = Math.round((Date.parse(TODAY) - Date.parse(c)) / 864e5); return (d.rel === c ? 'relancée' : 'envoyée') + (n <= 0 ? ' aujourd\'hui' : n === 1 ? ' hier' : ' il y a ' + n + ' jours'); };
function carte(d) {
  const ch = demChange(d, S.UP), rel = aRelancer(d, TODAY), dc = dernierContact(d), ouvert = demEnCours(d);
  const info = [d.st === 'envoyer' ? 'pas encore envoyée' : ouvert ? depuis(d) : esc(DEM_ST[d.st] || '') + (d.fin ? ' le ' + fds(d.fin) : ''), ouvert && d.st !== 'envoyer' && dc && !rel ? 'relance le ' + fds(add(dc, RELANCE)) : '', d.note ? esc(d.note) : ''].filter(Boolean).join(' · ');
  const ms = (d.codes || []).map(c => { const m = matchOf(c), x = ch.find(y => y.c === c);
    return `<small class="dm">${m ? chip(m.k, m.team) + ' ' + (m.home ? 'contre' : 'à') + ' ' + esc(m.opp) + ' · ' : ''}${esc(etatLisible(m))} · code ${esc(c)}${m ? ` <button class="cp" type="button" data-hist="${esc(c)}">Histoire</button>` : ''}${x ? `<br><b class="avert">Modifié dans Gesthand (avant : ${esc(avant(d.was[c]))})${d.st === 'saisie' ? '' : ' : la démarche a sans doute abouti'}</b>` : ''}</small>`; }).join('');
  const sel = `<select class="dst" data-st="${esc(d.id)}" aria-label="Statut">${Object.entries(DEM_ST).map(([k, v]) => `<option value="${k}"${k === d.st ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
  return `<li class="cc${rel ? ' due' : ''}"><p class="cct"><span class="tag t-ty">${esc(DEM_TY[d.ty] || d.ty)}</span>${rel ? '<span class="ixt ixm">À relancer</span>' : ''}</p>
   <p class="cco"><b>${esc(d.qui)}</b><br>${esc(d.obj)}</p><p class="ccn">${info}</p>${ms}
   <div class="act">${d.st === 'attente' ? `<button class="cp" type="button" data-rel="${esc(d.id)}">Relancé aujourd'hui</button>` : ''}${sel}<button class="cp" type="button" data-dedit="${esc(d.id)}">Modifier</button><button class="cp" type="button" data-ddel="${esc(d.id)}">Retirer</button></div></li>`;
}
// Proposition du site : un week-end sans Palais pour lequel aucune démarche n'est notée
function proposee(w) {
  const n = w.jours.reduce((k, x) => k + x.matchs.length, 0), e = w.jours.reduce((k, x) => k + x.entr.length, 0);
  const quoi = [n ? n + ' match' + (n > 1 ? 's' : '') + ' à reloger' : '', e ? e + ' entraînement' + (e > 1 ? 's' : '') : ''].filter(Boolean).join(', ') || 'rien de fixé pour l\'instant';
  return `<li class="cc prop"><p class="cct"><span class="tag t-ty">Juilliottes</span><span class="ixt ixr">proposée par le site</span></p>
   <p class="cco"><b>${w.jours.map(x => esc(fds(x.d))).join(' et ')}</b><br>${esc(quoi)}</p>
   <p class="ccn">${w.jours.map(x => `${esc(fds(x.d))} : ${hm(x.creneau.de)}-${hm(x.creneau.a)}${x.matchs.length ? ' (' + x.matchs.map(m => esc(nomCourt(m.team)) + ' ' + hm(m.t)).join(', ') + ')' : ''}`).join('<br>')}</p>
   <div class="act"><button class="cp" type="button" data-copy="${esc(mailJuilliottes(w))}">Copier le mail</button><button class="cp" type="button" data-grp="${esc(w.cle)}">Ajouter au suivi</button></div></li>`;
}
export const groupees = () => demandesGroupees({ indispos: S.IND, prets: S.PRETS, UP: S.UP, ENT: S.ENT, demandes: S.DEM, today: TODAY });
export function demandes() {
  const ouv = S.DEM.filter(demEnCours), fin = S.DEM.filter(d => !demEnCours(d)), af = demAFaire(), G = groupees();
  // à traiter d'abord, puis la plus ancienne sans nouvelles
  ouv.sort((a, b) => (af.includes(b) - af.includes(a)) || dernierContact(a).localeCompare(dernierContact(b)));
  fin.sort((a, b) => (b.fin || '').localeCompare(a.fin || ''));
  const de = st => ouv.filter(d => d.st === st).map(carte);
  const cols = [['envoyer', 'À envoyer', [...de('envoyer'), ...G.map(proposee)], 'Rien à envoyer.'], ['attente', 'En attente', de('attente'), 'Aucune réponse attendue.'],
    ['acceptee', 'Acceptée, à saisir', de('acceptee'), 'Rien à saisir dans Gesthand.'], ['fin', 'Terminée', fin.map(carte), 'Aucune pour l\'instant.']];
  $('#dem').innerHTML = `<div class="ccg dcg">${cols.map(([k, t, l, vide]) => `<section class="ccl dc-${k}"><h3>${t}<span class="ixt ixr">${l.length}</span></h3>${l.length ? `<ul>${l.join('')}</ul>` : `<p class="note">${vide}</p>`}</section>`).join('')}</div>
   <p class="note ccx">Une démarche avance de gauche à droite en changeant son statut. Les démarches terminées sont gardées jusqu'à la fin de la saison (31 juillet), pour le bilan.</p>`;
}

/* ---------- formulaire : ajout et modification ---------- */
let edit = null; // id de la demande en cours de modification
const QUI = { mairie: 'Service des sports (mairie)', juilliottes: 'Service des sports (mairie)' };
function remplir(d) {
  $('#demTy').value = d.ty || 'inversion'; $('#demQui').value = d.qui || ''; $('#demObj').value = d.obj || ''; $('#demCodes').value = (d.codes || []).join(' ');
  $('#demEnv').value = d.st === 'envoyer' ? '' : d.env || TODAY; $('#demPas').checked = d.st === 'envoyer'; $('#demNote').value = d.note || '';
  $('#demT').textContent = edit ? 'Modifier la démarche' : 'Nouvelle démarche'; $('#demOk').textContent = edit ? 'Enregistrer' : 'Ajouter et publier'; $('#demNo').style.display = edit ? '' : 'none';
}
const vider = () => { edit = null; $('#demForm').reset(); remplir({}); };
$('#demTy').addEventListener('change', () => { if (!$('#demQui').value && QUI[$('#demTy').value]) $('#demQui').value = QUI[$('#demTy').value]; });
$('#demNo').addEventListener('click', vider);
$('#demForm').addEventListener('submit', async e => {
  e.preventDefault();
  const codes = codesOf($('#demCodes').value), inconnus = codes.filter(c => !matchOf(c));
  if (inconnus.length && !$('#demForm').dataset.ok) { $('#demMsg').textContent = 'Code' + (inconnus.length > 1 ? 's' : '') + ' absent' + (inconnus.length > 1 ? 's' : '') + ' des matchs à venir : ' + inconnus.join(', ') + '. Vérifie, ou clique de nouveau pour enregistrer quand même.'; $('#demForm').dataset.ok = '1'; return; }
  const old = S.DEM.find(d => d.id === edit), was = {};
  // état de chaque match au moment de la demande, pour repérer ensuite sa modification dans Gesthand
  for (const c of codes) was[c] = old && old.was && c in old.was ? old.was[c] : etatMatch(matchOf(c));
  const pas = $('#demPas').checked;
  const d = { ...(old || { id: Date.now().toString(36), st: 'attente' }), ty: $('#demTy').value, qui: $('#demQui').value.trim(), obj: $('#demObj').value.trim(), codes, was, env: pas ? '' : $('#demEnv').value || TODAY, note: $('#demNote').value.trim() };
  if (pas) { d.st = 'envoyer'; delete d.fin; delete d.rel; } else if (d.st === 'envoyer') d.st = 'attente';
  for (const k of ['rel', 'fin', 'env']) if (!d[k]) delete d[k];
  if (!d.note) delete d.note;
  const ok = await saveDem(S.DEM.filter(x => x.id !== d.id).concat([d]), (old ? 'modification' : 'nouvelle démarche') + ' (' + d.qui + ')');
  if (ok) vider();
});
$('#demForm').addEventListener('input', () => { delete $('#demForm').dataset.ok; $('#demMsg').textContent = ''; });

/* ---------- actions sur une demande ---------- */
const maj = async (id, f, what, ok) => { const d = S.DEM.find(x => x.id === id); if (d && !await saveDem(S.DEM.map(x => x.id === id ? f({ ...x }) : x), what + ' (' + d.qui + ')', ok)) app.render(); }; // échec : la liste revient à l'état enregistré
document.addEventListener('click', e => {
  const t = e.target.closest('[data-rel],[data-dedit],[data-ddel],[data-suivre],[data-grp]'); if (!t) return;
  if (t.dataset.rel) maj(t.dataset.rel, d => ({ ...d, rel: TODAY }), 'relance', 'Relance notée. Prochaine relance dans une semaine sans réponse.');
  else if (t.dataset.ddel) { const d = S.DEM.find(x => x.id === t.dataset.ddel); if (d) saveDem(S.DEM.filter(x => x !== d), 'retrait (' + d.qui + ')', 'Démarche retirée.'); }
  else if (t.dataset.grp) {
    const w = groupees().find(x => x.cle === t.dataset.grp); if (!w) return;
    const d = { id: Date.now().toString(36), st: 'envoyer', ty: 'juilliottes', qui: QUI.juilliottes, obj: 'Juilliottes : ' + w.jours.map(x => fds(x.d) + ' ' + hm(x.creneau.de) + '-' + hm(x.creneau.a)).join(', '), codes: [], was: {}, jours: w.jours.map(x => x.d) };
    saveDem(S.DEM.concat([d]), 'demande à préparer (Juilliottes)', 'Ajoutée dans « À envoyer ». Une fois le mail parti, passe-la « En attente ».');
  }
  else if (t.dataset.dedit) { edit = t.dataset.dedit; remplir(S.DEM.find(x => x.id === edit) || {}); $('#demForm').scrollIntoView({ block: 'center' }); $('#demQui').focus(); }
  else if (t.dataset.suivre) { // depuis un conflit « Sur une indisponibilité » : formulaire prérempli
    const m = matchOf(t.dataset.suivre); if (!m) return;
    const rep = t.dataset.ty === 'report', jui = !rep && m.le < add(TODAY, 30); edit = null; $('#demForm').reset();
    remplir({ ty: rep ? 'report' : jui ? 'juilliottes' : 'inversion', qui: jui ? QUI.juilliottes : m.opp, obj: (rep ? 'Report de ' : jui ? 'Gymnase des Juilliottes pour ' : 'Inversion de ') + m.team + (m.home ? ' contre ' : ' à ') + m.opp + ' (' + (m.dated ? fds(m.le) : 'semaine ' + m.wk.slice(5)) + ')', codes: [m.code], ...(rep ? { st: 'envoyer' } : {}) });
    location.hash = '#demarches'; setTimeout(() => { $('#demForm').scrollIntoView({ block: 'center' }); $('#demQui').focus(); }, 60); /* après le retour en haut de page du changement d'onglet */
  }
});
document.addEventListener('change', e => {
  const s = e.target.closest('[data-st]'); if (!s) return;
  const st = s.value, d0 = S.DEM.find(x => x.id === s.dataset.st); if (!d0) return;
  const ok = st === 'acceptee' && d0.ty === 'juilliottes' ? 'Enregistré. Pense à noter le créneau prêté dans Disponibilités.'
    : st === 'acceptee' && (d0.ty === 'inversion' || d0.ty === 'report') ? 'Enregistré. La démarche reste en cours jusqu\'à sa saisie dans Gesthand.' : 'Enregistré.';
  maj(s.dataset.st, d => changerStatut(d, st, TODAY), 'statut ' + DEM_ST[st], ok);
});
vider();
