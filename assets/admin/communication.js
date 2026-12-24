import { withExt, esc, fd, hm, dow, nomCourt } from '../model.js';
import { REGLAGES, destinatairesCoachs, nouveautes, texteCoach, masquees, marquerEnvoye, etatEnvoye, prenoms, lienWa } from './messages.js';
import { $, TODAY, S, say, bloque, saveSettings, atJ, SITE } from './core.js';

/* ---------- Planning pour la mairie (envoi hebdomadaire) ----------
   Matchs à domicile au Palais des Sports et aux Juilliottes. Les matchs ajoutés ou modifiés depuis le dernier envoi sont en rouge
   (demande du service des sports, 15/09/2026) ; les matchs retirés sont listés à part. L'état du dernier envoi est gardé dans settings.json. */
const lieuM = m => m.pds ? 'Palais des Sports' : atJ(m) ? 'Gymnase des Juilliottes' : '';
const cleM = m => [m.le, m.t, lieuM(m)].join('|');
export const mairieMatchs = () => S.UP.filter(m => m.home && m.dated && m.le >= TODAY && lieuM(m)).sort((a, b) => (a.le + String(a.t).padStart(5, '0')).localeCompare(b.le + String(b.t).padStart(5, '0')));
function mairieEtat() {
  const L = mairieMatchs(), snap = S.MAIR && S.MAIR.m ? S.MAIR.m : null;
  const ajoutes = [], modifies = [], retires = [], mapNow = new Map(L.map(m => [m.code, m]));
  if (snap) {
    for (const m of L) { if (!(m.code in snap)) ajoutes.push(m); else if (snap[m.code].k !== cleM(m)) modifies.push([m, snap[m.code]]); }
    for (const code in snap) { const o = snap[code]; if (o.k.split('|')[0] >= TODAY && !mapNow.has(code)) retires.push(o); }
  }
  return { L, snap, ajoutes, modifies, retires, rouge: new Set([...ajoutes, ...modifies.map(x => x[0])].map(m => m.code)) };
}
const horaire = m => hm(m.t) + '-' + hm(m.t + m.dur);
function mairieHtml(E) {
  const row = m => { const r = E.rouge.has(m.code), mod = E.modifies.find(x => x[0].code === m.code);
    return `<tr class="${r ? 'r' : ''}"><td>${esc(fd(m.le))}</td><td>${esc(horaire(m))}</td><td>${esc(lieuM(m))}</td><td>${esc(m.team)}</td><td>${esc(m.opp)}</td><td>${r ? (mod ? 'MODIFIÉ (avant : ' + esc(fd(mod[1].k.split('|')[0]) + ' ' + hm(+mod[1].k.split('|')[1]) + ', ' + mod[1].k.split('|')[2]) + ')' : 'AJOUTÉ') : ''}</td></tr>`; };
  const ret = E.retires.map(o => { const [d, t, l] = o.k.split('|'); return `<tr class="r"><td>${esc(fd(d))}</td><td>${esc(hm(+t))}</td><td>${esc(l)}</td><td>${esc(o.team)}</td><td>${esc(o.opp)}</td><td>RETIRÉ</td></tr>`; }).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><base href="${esc(location.href.split('#')[0])}"><title>Calendrier ASA Handball - ${TODAY}</title><style>
@font-face{font-family:Roboto;font-weight:400;src:url(assets/fonts/roboto-latin-400-normal.woff2) format('woff2')}@font-face{font-family:Roboto;font-weight:700;src:url(assets/fonts/roboto-latin-700-normal.woff2) format('woff2')}
@page{size:A4 portrait;margin:12mm}body{font:12px/1.35 Roboto,Arial,sans-serif;color:#111;margin:0}h1{font-size:18px;margin:0 0 2px}p{margin:2px 0 10px;color:#444}
table{width:100%;border-collapse:collapse}th{text-align:left;background:#eee;padding:5px 6px;border-bottom:2px solid #999}td{padding:4px 6px;border-bottom:1px solid #ddd}tr.r td{color:#d10000;font-weight:700}</style></head><body>
<h1>ASA Maisons-Alfort Handball : matchs à domicile</h1><p>Palais des Sports et gymnase des Juilliottes · mis à jour le ${esc(fd(TODAY))} ${TODAY.slice(0, 4)}${E.snap ? ' · en rouge : matchs ajoutés, modifiés ou retirés depuis le ' + esc(fd(S.MAIR.le)) : ''}</p>
<table><thead><tr><th>Date</th><th>Créneau</th><th>Salle</th><th>Équipe</th><th>Adversaire</th><th></th></tr></thead><tbody>${E.L.map(row).join('')}${ret}</tbody></table></body></html>`;
}
// Destinataires des mails à la mairie (adresses professionnelles du service des sports, d'après les envois de 2026). Les adresses personnelles
// (membres du club) ne sont pas dans le code, qui est public : le champ « Cc du club » est mémorisé dans ce navigateur seulement.
const MA = { marc: 'marc.deniel@maisons-alfort.fr', fred: 'frederique.molle@maisons-alfort.fr' };
const DEST = { n2Dest: { a: [MA.marc, MA.fred], cc: [] }, mairieDest: { a: [MA.marc, MA.fred], cc: [] } };
const ccClub = { get() { try { return localStorage.getItem('asa-cc-club') || ''; } catch { return ''; } }, set(v) { try { localStorage.setItem('asa-cc-club', v); } catch { } } };
export function destinataires() {
  for (const id in DEST) { const el = $('#' + id); if (!el) continue; const d = DEST[id];
    el.innerHTML = `<p class="dest"><b>À :</b> <span class="da">${esc(d.a.join('; '))}</span> <button class="cp" type="button" data-copy="${esc(d.a.join('; '))}">Copier</button><br><b>Cc :</b> <span class="dc">${esc(ccClub.get() || '—')}</span> <button class="cp" type="button" data-ccb="${id}">Copier</button><br><label class="dl">Cc du club, facultatif (gardé dans ce navigateur) <input class="ccin" type="text" value="${esc(ccClub.get())}" placeholder="adresses séparées par des points-virgules"></label></p>`; }
}
document.addEventListener('input', e => { if (!e.target.classList.contains('ccin')) return; ccClub.set(e.target.value.trim()); document.querySelectorAll('.ccin').forEach(i => { if (i !== e.target) i.value = e.target.value; }); document.querySelectorAll('.dest .dc').forEach(x => { x.textContent = e.target.value.trim() || '—'; }); });
document.addEventListener('click', async e => { const b = e.target.closest('[data-ccb]'); if (!b) return; const d = DEST[b.dataset.ccb], t = [...d.cc, ...(ccClub.get() ? [ccClub.get()] : [])].join('; '); try { await navigator.clipboard.writeText(t); say('Copié.'); } catch { bloque('Copie refusée par le navigateur.', 'Sélectionne le texte et copie-le à la main.'); } });
export function mairie() {
  const el = $('#mairieInfo'); if (!el) return;
  const E = mairieEtat(), n = E.ajoutes.length + E.modifies.length + E.retires.length;
  $('#mairieInfo').innerHTML = E.snap
    ? `Dernier envoi : <b>${esc(fd(S.MAIR.le))}</b> · depuis : <b>${E.ajoutes.length}</b> ajouté${E.ajoutes.length > 1 ? 's' : ''}, <b>${E.modifies.length}</b> modifié${E.modifies.length > 1 ? 's' : ''}, <b>${E.retires.length}</b> retiré${E.retires.length > 1 ? 's' : ''} (en rouge dans le document). ${E.L.length} matchs à venir au total.`
    : `Aucun envoi enregistré : le premier document ne contient aucun surlignage (${E.L.length} matchs à venir).`;
  const t = 'Objet : ASA Handball - Calendrier des matchs à domicile (mise à jour du ' + fd(TODAY) + ')\n\nBonjour,\n\nVeuillez trouver ci-joint le calendrier mis à jour des matchs de l\'ASA Handball au Palais des Sports et au gymnase des Juilliottes.' + (E.snap ? '\nLes matchs ajoutés, modifiés ou retirés depuis le dernier envoi (' + fd(S.MAIR.le) + ') sont indiqués en rouge' + (n ? ' (' + n + ').' : ' (aucun changement).') : '') + '\n\nCordialement\nASA MAISONS-ALFORT HANDBALL\nSite web : https://www.maisons-alfort-handball.com/';
  $('#mairieMail').textContent = t; $('#mairieCopy').dataset.copy = t;
}
document.addEventListener('click', async e => {
  if (e.target.id === 'mairiePrint') { const w = window.open('', '_blank'); if (!w) { bloque('Fenêtre bloquée.', 'Le navigateur l\'a refusée : autorise les fenêtres de ce site, puis recommence.', { orange: true }); return; } w.document.write(mairieHtml(mairieEtat())); w.document.close(); setTimeout(() => w.print(), 500); }
  if (e.target.id === 'mairieDone') {
    const L = mairieMatchs(), snap = { le: TODAY, m: Object.fromEntries(L.map(m => [m.code, { k: cleM(m), team: m.team, opp: m.opp }])) };
    await saveSettings({ MAIR: snap }, 'Calendrier envoyé à la mairie (' + TODAY + ')', 'Enregistré : les prochains changements seront comptés à partir d\'aujourd\'hui.');
  }
});
// Saison du calendrier N2 : celle des matchs N2 connus (de juillet à juin)
const saisonN2 = () => { const mo0 = +TODAY.slice(5, 7); if (mo0 >= 5 && mo0 <= 8) { const a = +TODAY.slice(0, 4); return { a, txt: a + '-' + (a + 1) }; } const d = S.UP.filter(m => m.k === 'N2' && m.dated).map(m => m.le).sort()[0] || TODAY, y = +d.slice(0, 4), mo = +d.slice(5, 7); const a = mo >= 7 ? y : y - 1; return { a, txt: a + '-' + (a + 1) }; };
export function mailN2() {
  const t = 'Objet : ASA Handball - Calendrier des matchs Nationale 2\n\nBonjour,\n\nVous trouverez ci-joint le calendrier des matchs de Nationale 2 pour la saison ' + saisonN2().txt + ' de handball, également disponible ici : ' + SITE + 'calendrier-n2.pdf\nMerci de bien vouloir prendre en compte ce calendrier pour la mise à disposition du Palais des Sports sur l\'ensemble de la saison.\n\nCordialement\nASA MAISONS-ALFORT HANDBALL\nSite web : https://www.maisons-alfort-handball.com/';
  const pre = $('#n2Mail'); if (pre) { pre.textContent = t; $('#n2Copy').dataset.copy = t; }
  // rappel : de mai à août, tant que le calendrier de la saison à venir n'est pas marqué comme envoyé
  const y = +TODAY.slice(0, 4), mo = +TODAY.slice(5, 7), r = $('#rappel'), tab = document.querySelector('[data-v=indispos]');
  const dû = mo >= 5 && mo <= 8 && !(S.N2S && S.N2S.saison === y);
  if (r) r.innerHTML = dû ? `<div class="rap"><b>Calendrier N2 à envoyer à la mairie</b><span>Dès que la fédération publie le calendrier N2 ${y}-${y + 1} (l'an dernier : 20 juillet), envoyer le PDF à la mairie pour qu'elle bloque les dates du Palais des Sports.</span><a class="btn" href="#communication" data-volet="n2">Voir le mail</a></div>` : '';
  const ok = $('#n2Done'); if (ok) { ok.hidden = !dû; ok.dataset.y = y; }
  if (tab) tab.dataset.rap = dû ? '1' : '';
}

/* ---------- Un message par coach ----------
   Changements depuis son dernier envoi (« Marquer comme envoyé », état par équipe : voir messages.js), sinon ceux des imports récents. */
const reglages = { get() { try { return { ...REGLAGES, ...JSON.parse(localStorage.getItem('asa-admin-msg')) }; } catch { return { ...REGLAGES }; } }, set(v) { try { localStorage.setItem('asa-admin-msg', JSON.stringify(v)); } catch { } } };
let VOLET = 'coachs', QUI = null;
const matchsCoachs = () => withExt({ up: S.ST.up || [], past: S.ST.past || [] }, { up: S.EXT.up, past: S.EXT.past });
export const listeCoachs = () => { const W = matchsCoachs(); return destinatairesCoachs(S.ENT).map(C => ({ ...C, N: nouveautes(C.teams, S.COA, W, S.CH, TODAY) })); };
const depuis = C => { const l = C.teams.map(t => (etatEnvoye(S.COA, t) || {}).le); return l.every(Boolean) ? 'Dernier envoi : ' + fd([...l].sort()[0]) : 'Aucun envoi enregistré : changements des derniers imports'; };
export function message() {
  const L = listeCoachs(), R = reglages.get(), neufs = L.filter(c => c.N.items.length), nb = L.reduce((n, c) => n + c.N.items.length, 0);
  const C = L.find(c => c.id === QUI) || neufs[0] || L[0]; QUI = C ? C.id : null;
  volets(nb, neufs.length);
  if (!C) { $('#coachs').innerHTML = '<p class="empty">La liste des entraîneurs n\'a pas pu être lue : recharge la page.</p>'; return; }
  const txt = texteCoach(C, C.N, R), cache = masquees(C.N, R), pl = cache > 1 ? 's' : '';
  const bascule = (k, t) => `<label class="cmt"><input type="checkbox" data-regl="${k}"${R[k] ? ' checked' : ''}><i aria-hidden="true"></i>${t}</label>`;
  $('#coachs').innerHTML = `<div class="cml"><h3>Coachs</h3><div class="cmq">${L.map(c => { const n = c.N.items.length; return `<button type="button" data-coach="${esc(c.id)}" aria-pressed="${c.id === C.id}"><b>${esc(c.id)}</b><span>${esc(c.teams.map(t => nomCourt(t, { seniors: false })).join(', '))}</span>${n ? `<em class="ixt ixm">${n}</em>` : '<em class="cmo">à jour</em>'}</button>`; }).join('')}</div>
   ${neufs.length ? '<button class="cp" type="button" id="coTous">Tout marquer comme envoyé</button>' : ''}</div>
  <div class="cma"><h3>Aperçu pour ${esc(prenoms(C.noms))}</h3><p class="note">${esc(depuis(C))}</p><div class="cmw"><div class="cmb" id="wa">${txt ? esc(txt).replace(/\*([^*\n]+)\*/g, '<b>$1</b>') : '<i>Rien de nouveau à lui annoncer.</i>'}</div></div></div>
  <div class="cmr hsb"><h3>Régler le message</h3>${bascule('dates', 'Dates fixées et changements')}${bascule('nouveaux', 'Nouveaux matchs')}${bascule('resultats', 'Résultats')}
   ${cache ? `<p class="note">${cache} information${pl} masquée${pl} par ces réglages : « Marquer comme envoyé » ne ${cache > 1 ? 'les' : 'la'} proposera plus.</p>` : ''}
   ${txt ? `<div class="cmx"><a class="btn pri" href="${esc(lienWa(txt))}" target="_blank" rel="noopener">Ouvrir WhatsApp</a><button class="btn" type="button" data-copy="${esc(txt)}">Copier le message</button><button class="btn" type="button" id="coFait">Marquer comme envoyé</button></div><p class="note">Le destinataire se choisit dans WhatsApp : aucun numéro n'est enregistré ici.</p>` : ''}</div>`;
}
// Les trois destinataires, en tête de l'onglet
function volets(nb, nc) {
  const E = mairieEtat(), n = E.ajoutes.length + E.modifies.length + E.retires.length, dû = $('#rappel') && !!$('#rappel').innerHTML;
  const lundi = dow(TODAY) === 1 && !(E.snap && S.MAIR.le === TODAY), s = k => k > 1 ? 's' : '';
  const V = [['coachs', 'Coachs', nb ? ['ixm', nb + ' nouveauté' + s(nb)] : ['ixf', 'À jour'], 'Un message par coach', nb ? `${nc} coach${s(nc)} à prévenir` : 'Personne à prévenir'],
    ['mairie', 'Mairie', lundi ? ['ixm', 'À envoyer aujourd\'hui'] : !E.snap ? ['ixr', 'Jamais envoyé'] : n ? ['ixm', n + ' changement' + s(n)] : ['ixf', 'À jour'], 'Planning hebdomadaire', `${E.L.length} match${s(E.L.length)} à venir, chaque lundi`],
    ['n2', 'N2', dû ? ['ixm', 'À envoyer'] : ['ixr', 'Rien à envoyer'], 'Calendrier de la saison', 'À renvoyer si une date change']];
  $('#volets').innerHTML = V.map(([k, t, [c, e], b, d]) => `<button type="button" class="cmv" data-volet="${k}" aria-pressed="${k === VOLET}"><span class="cmh">${t}<em class="ixt ${c}">${e}</em></span><b>${b}</b><small>${d}</small></button>`).join('');
  for (const [k] of V) $('#volet-' + k).hidden = k !== VOLET;
}
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.regl; if (!k) return; reglages.set({ ...reglages.get(), [k]: e.target.checked }); message(); const el = document.querySelector(`[data-regl="${k}"]`); if (el) el.focus(); });
document.addEventListener('click', async e => {
  const v = e.target.closest('[data-volet]'); if (v) { VOLET = v.dataset.volet; message(); const b = document.querySelector(`.cmv[data-volet="${VOLET}"]`); if (b && v.classList.contains('cmv')) b.focus(); return; }
  const q = e.target.closest('[data-coach]'); if (q) { QUI = q.dataset.coach; message(); const b = document.querySelector('.cmq [aria-pressed="true"]'); if (b) b.focus(); return; }
  if (e.target.id === 'coFait' || e.target.id === 'coTous') {
    const L = listeCoachs(), tous = e.target.id === 'coTous', teams = tous ? L.flatMap(c => c.teams) : L.find(c => c.id === QUI).teams, avant = QUI;
    QUI = null; // le coach suivant à prévenir s'affiche tout seul
    if (!await saveSettings({ COA: marquerEnvoye(S.COA, teams, matchsCoachs(), TODAY) }, 'Message aux coachs envoyé : ' + teams.map(t => nomCourt(t)).join(', ') + ' (' + TODAY + ')', 'Enregistré : le prochain message ne contiendra que les changements à partir d\'aujourd\'hui.')) QUI = avant;
    return;
  }
  if (e.target.id === 'n2Done') { const y = +e.target.dataset.y; await saveSettings({ N2S: { saison: y, le: TODAY } }, 'Calendrier N2 envoyé à la mairie (' + y + '-' + (y + 1) + ')', 'Enregistré : le rappel ne s\'affichera plus.'); return; }
});
