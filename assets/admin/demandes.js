import { esc, fds, add, cleanCode, DEM_TY, DEM_ST, RELANCE, dernierContact, aRelancer, demEnCours, demChange, demGarder, etatMatch, etatLisible } from '../model.js';
import { chip } from '../ui.js';
import { $, TODAY, S, app, saveSettings } from './core.js';

/* ---------- demandes en cours (inversions, reports, Juilliottes, mairie) ---------- */
const saveDem = (l, what, ok = 'Enregistré.') => saveSettings({ DEM: demGarder(l, TODAY) }, 'Démarches : ' + what, ok);
const matchOf = c => S.UP.find(m => m.code === c) || null;
const codesOf = v => [...new Set(String(v || '').toUpperCase().split(/[\s,;]+/).map(cleanCode).filter(Boolean))];
// état enregistré à la création (« 2027-01-09 14:00 dom. ») rendu lisible
const avant = s => { const m = String(s || '').match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)|^sem\. \d{4}-(\d\d)/); return !m ? 'inconnu' : (m[1] ? fds(m[1]) + ' ' + m[2] : 'semaine ' + m[3] + ', non fixé') + (/dom\.$/.test(s) ? ', à domicile' : ', à l\'extérieur'); };
// demandes qui attendent une action : relance due, ou match modifié dans Gesthand
export const demAFaire = () => S.DEM.filter(d => demEnCours(d) && (aRelancer(d, TODAY) || demChange(d, S.UP).length));
export const demDe = code => S.DEM.find(d => demEnCours(d) && (d.codes || []).includes(code));

function ligne(d) {
  const ch = demChange(d, S.UP), rel = aRelancer(d, TODAY), dc = dernierContact(d);
  const pills = (rel ? ' <span class="tag t-todo">À relancer</span>' : '') + (d.st === 'acceptee' && demEnCours(d) ? ' <span class="tag t-av">Acceptée : à saisir dans Gesthand</span>' : '');
  const info = [d.env ? 'envoyée le ' + fds(d.env) : '', d.rel ? 'relancée le ' + fds(d.rel) : '', !demEnCours(d) ? esc(DEM_ST[d.st] || '') + (d.fin ? ' le ' + fds(d.fin) : '') : dc ? 'prochaine relance ' + (rel ? 'due' : 'le ' + fds(add(dc, RELANCE))) : '', d.note ? esc(d.note) : ''].filter(Boolean).join(' · ');
  const ms = (d.codes || []).map(c => { const m = matchOf(c), x = ch.find(y => y.c === c);
    return `<small class="dm">${m ? chip(m.k, m.team) + ' ' + (m.home ? 'contre' : 'à') + ' ' + esc(m.opp) + ' · ' : ''}${esc(etatLisible(m))} · code ${esc(c)}${x ? `<br><b class="avert">Modifié dans Gesthand (avant : ${esc(avant(d.was[c]))})${d.st === 'saisie' ? '' : ' : la démarche a sans doute abouti'}</b>` : ''}</small>`; }).join('');
  const sel = `<select class="dst" data-st="${esc(d.id)}" aria-label="Statut">${Object.entries(DEM_ST).map(([k, v]) => `<option value="${k}"${k === d.st ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
  return `<div class="it"><div class="what"><span class="tag t-ty">${esc(DEM_TY[d.ty] || d.ty)}</span> <b>${esc(d.qui)}</b> <span>${esc(d.obj)}</span>${pills}<small>${info}</small>${ms}</div><div class="act">${d.st === 'attente' ? `<button class="cp" data-rel="${esc(d.id)}">Relancé aujourd'hui</button>` : ''}${sel}<button class="cp" data-dedit="${esc(d.id)}">Modifier</button><button class="cp" data-ddel="${esc(d.id)}">Retirer</button></div></div>`;
}
export function demandes() {
  const ouv = S.DEM.filter(demEnCours), fin = S.DEM.filter(d => !demEnCours(d)), af = demAFaire();
  // à traiter d'abord, puis la plus ancienne sans nouvelles
  ouv.sort((a, b) => (af.includes(b) - af.includes(a)) || dernierContact(a).localeCompare(dernierContact(b)));
  fin.sort((a, b) => (b.fin || '').localeCompare(a.fin || ''));
  $('#nDm').textContent = af.length || '';
  $('#dem').innerHTML = `<div class="al"><h3>En cours<small>${ouv.length}</small></h3>${ouv.map(ligne).join('') || '<p class="empty">Aucune démarche en cours.</p>'}</div>`
    + (fin.length ? `<div class="al"><h3>Démarches terminées<small>${fin.length}</small></h3><p class="note">Gardées jusqu'à la fin de la saison (31 juillet), pour le bilan.</p>${fin.map(ligne).join('')}</div>` : '');
}

/* ---------- formulaire : ajout et modification ---------- */
let edit = null; // id de la demande en cours de modification
const QUI = { mairie: 'Service des sports (mairie)', juilliottes: 'Service des sports (mairie)' };
function remplir(d) {
  $('#demTy').value = d.ty || 'inversion'; $('#demQui').value = d.qui || ''; $('#demObj').value = d.obj || ''; $('#demCodes').value = (d.codes || []).join(' ');
  $('#demEnv').value = d.env || TODAY; $('#demNote').value = d.note || '';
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
  const d = { ...(old || { id: Date.now().toString(36), st: 'attente' }), ty: $('#demTy').value, qui: $('#demQui').value.trim(), obj: $('#demObj').value.trim(), codes, was, env: $('#demEnv').value || TODAY, note: $('#demNote').value.trim() };
  for (const k of ['rel', 'fin']) if (!d[k]) delete d[k];
  if (!d.note) delete d.note;
  const ok = await saveDem(S.DEM.filter(x => x.id !== d.id).concat([d]), (old ? 'modification' : 'nouvelle démarche') + ' (' + d.qui + ')');
  if (ok) vider();
});
$('#demForm').addEventListener('input', () => { delete $('#demForm').dataset.ok; $('#demMsg').textContent = ''; });

/* ---------- actions sur une demande ---------- */
const maj = async (id, f, what, ok) => { const d = S.DEM.find(x => x.id === id); if (d && !await saveDem(S.DEM.map(x => x.id === id ? f({ ...x }) : x), what + ' (' + d.qui + ')', ok)) app.render(); }; // échec : la liste revient à l'état enregistré
document.addEventListener('click', e => {
  const t = e.target.closest('[data-rel],[data-dedit],[data-ddel],[data-suivre]'); if (!t) return;
  if (t.dataset.rel) maj(t.dataset.rel, d => ({ ...d, rel: TODAY }), 'relance', 'Relance notée. Prochaine relance dans une semaine sans réponse.');
  else if (t.dataset.ddel) { const d = S.DEM.find(x => x.id === t.dataset.ddel); if (d) saveDem(S.DEM.filter(x => x !== d), 'retrait (' + d.qui + ')', 'Démarche retirée.'); }
  else if (t.dataset.dedit) { edit = t.dataset.dedit; remplir(S.DEM.find(x => x.id === edit) || {}); $('#demForm').scrollIntoView({ block: 'center' }); $('#demQui').focus(); }
  else if (t.dataset.suivre) { // depuis un conflit « Sur une indisponibilité » : formulaire prérempli
    const m = matchOf(t.dataset.suivre); if (!m) return;
    const jui = m.le < add(TODAY, 30); edit = null; $('#demForm').reset();
    remplir({ ty: jui ? 'juilliottes' : 'inversion', qui: jui ? QUI.juilliottes : m.opp, obj: (jui ? 'Gymnase des Juilliottes pour ' : 'Inversion de ') + m.team + ' contre ' + m.opp + ' (' + fds(m.le) + ')', codes: [m.code] });
    location.hash = '#demarches'; setTimeout(() => { $('#demForm').scrollIntoView({ block: 'center' }); $('#demQui').focus(); }, 60); /* après le retour en haut de page du changement d'onglet */
  }
});
document.addEventListener('change', e => {
  const s = e.target.closest('[data-st]'); if (!s) return;
  const st = s.value, d0 = S.DEM.find(x => x.id === s.dataset.st); if (!d0) return;
  const ok = st === 'acceptee' && d0.ty === 'juilliottes' ? 'Enregistré. Pense à noter le créneau prêté dans Disponibilités.'
    : st === 'acceptee' && (d0.ty === 'inversion' || d0.ty === 'report') ? 'Enregistré. La démarche reste en cours jusqu\'à sa saisie dans Gesthand.' : 'Enregistré.';
  maj(s.dataset.st, d => { d.st = st; if (demEnCours(d)) delete d.fin; else d.fin = TODAY; return d; }, 'statut ' + DEM_ST[st], ok);
});
vider();
