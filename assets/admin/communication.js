import { withExt, esc, fd, hm, nomCourt, nomLong } from '../model.js';
import { REGLAGES, destinatairesCoachs, nouveautes, texteCoach, masquees, marquerEnvoye, etatEnvoye, lienWa } from './messages.js';
import { $, TODAY, S, say, bloque, saveSettings, atJ, SITE } from './core.js';
import { btn, ficheHtml, ligne, signal, section, bloc, vide } from './socle.js';
import { duo } from './duo.js';
import { mairieDue, etatMairie } from './lundi.js';

/* ---------- Planning pour la mairie (envoi hebdomadaire) ----------
   Matchs à domicile au Palais des Sports et aux Juilliottes. Les matchs ajoutés ou modifiés depuis le dernier envoi sont en rouge
   (demande du service des sports, 15/09/2026) ; les matchs retirés sont listés à part. L'état du dernier envoi est gardé dans settings.json. */
const lieuM = m => m.pds ? 'Palais des Sports' : atJ(m) ? 'Gymnase des Juilliottes' : '';
const cleM = m => [m.le, m.t, lieuM(m)].join('|');
export const mairieMatchs = () => S.UP.filter(m => m.home && m.dated && m.le >= TODAY && lieuM(m)).sort((a, b) => (a.le + String(a.t).padStart(5, '0')).localeCompare(b.le + String(b.t).padStart(5, '0')));
// Planning à envoyer : rien d'envoyé depuis lundi, et au moins un match à domicile à venir
export const mairieAFaire = () => mairieDue(S.MAIR, TODAY) && mairieMatchs().length > 0;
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
    return `<tr class="${r ? 'r' : ''}"><td>${esc(fd(m.le))}</td><td>${esc(horaire(m))}</td><td>${esc(lieuM(m))}</td><td>${esc(nomLong(m.team))}</td><td>${esc(m.opp)}</td><td>${r ? (mod ? 'MODIFIÉ (avant : ' + esc(fd(mod[1].k.split('|')[0]) + ' ' + hm(+mod[1].k.split('|')[1]) + ', ' + mod[1].k.split('|')[2]) + ')' : 'AJOUTÉ') : ''}</td></tr>`; };
  const ret = E.retires.map(o => { const [d, t, l] = o.k.split('|'); return `<tr class="r"><td>${esc(fd(d))}</td><td>${esc(hm(+t))}</td><td>${esc(l)}</td><td>${esc(nomLong(o.team))}</td><td>${esc(o.opp)}</td><td>RETIRÉ</td></tr>`; }).join('');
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
const ADRESSES = [MA.marc, MA.fred].join('; ');
const ccClub = { get() { try { return localStorage.getItem('asa-cc-club') || ''; } catch { return ''; } }, set(v) { try { localStorage.setItem('asa-cc-club', v); } catch { } } };

/* ---------- Mairie et N2 : le mail à gauche, ce qu'on en fait à droite (au-dessus sur téléphone) ---------- */
const destHtml = k => `<div class="a-dest"><div class="a-dr1"><p>À : service des sports, 2 adresses<small>${esc(ADRESSES)}</small></p><button class="btn" type="button" data-copy="${esc(ADRESSES)}" aria-label="Copier les adresses">Copier</button></div>`
  + `<label for="cc-${k}">Cc du club (facultatif)</label><div class="a-dr1"><input id="cc-${k}" class="ccin" type="text" value="${esc(ccClub.get())}" placeholder="adresses séparées par des points-virgules"><button class="btn" type="button" data-ccb aria-label="Copier les adresses en copie">Copier</button></div></div>`;
function envoi(k, { objet, texte, titre, etat, boutons }) {
  $('#' + k + 'L').innerHTML = section('Le mail', bloc(`<p class="a-objet">${esc(objet)}</p><div class="a-mail">${esc(texte)}</div>`, 'a-courrier'));
  $('#' + k + 'F').innerHTML = `<div class="a-ft"><h2>${esc(titre)}</h2></div><p class="a-gris">${esc(etat)}</p><div class="a-bts">${boutons.map((b, i) => btn(b, !i)).join('')}</div>${destHtml(k)}`;
}
const copier = (objet, texte) => ({ t: 'Copier le texte du mail', attr: `data-copy="${esc('Objet : ' + objet + '\n\n' + texte)}"` });
document.addEventListener('input', e => { if (!e.target.classList.contains('ccin')) return; ccClub.set(e.target.value.trim()); document.querySelectorAll('.ccin').forEach(i => { if (i !== e.target) i.value = e.target.value; }); });
document.addEventListener('click', async e => { if (!e.target.closest('[data-ccb]')) return; try { await navigator.clipboard.writeText(ccClub.get()); say(ccClub.get() ? 'Copié.' : 'Aucune adresse en copie.'); } catch { bloque('Copie refusée par le navigateur.', 'Sélectionne le texte et copie-le à la main.'); } });
const s_ = n => n > 1 ? 's' : '';
const phrase = t => t.endsWith('.') ? t : t + '.'; // « déc. » finit déjà par un point
export function mairie() {
  const E = mairieEtat(), n = E.ajoutes.length + E.modifies.length + E.retires.length, a = E.ajoutes.length, m = E.modifies.length, r = E.retires.length;
  const etat = E.snap
    ? `${phrase('Dernier envoi : ' + fd(S.MAIR.le))} Depuis : ${a} ajouté${s_(a)}, ${m} modifié${s_(m)}, ${r} retiré${s_(r)} (en rouge dans le document). ${E.L.length} match${s_(E.L.length)} à domicile à venir.`
    : `${E.L.length} match${s_(E.L.length)} à domicile à venir. Aucun envoi enregistré : au prochain, seuls les changements seront en rouge.`;
  const objet = 'ASA Handball - Calendrier des matchs à domicile (mise à jour du ' + fd(TODAY) + ')';
  const texte = 'Bonjour,\n\nVeuillez trouver ci-joint le calendrier mis à jour des matchs de l\'ASA Handball au Palais des Sports et au gymnase des Juilliottes.' + (E.snap ? '\nLes matchs ajoutés, modifiés ou retirés depuis le dernier envoi (' + fd(S.MAIR.le) + ') sont indiqués en rouge' + (n ? ' (' + n + ').' : ' (aucun changement).') : '') + '\n\nCordialement\nASA MAISONS-ALFORT HANDBALL\nSite web : https://www.maisons-alfort-handball.com/';
  envoi('mairie', { objet, texte, titre: 'Planning de la mairie', etat, boutons: [{ t: 'Ouvrir le document (PDF)', attr: 'id="mairiePrint"' }, copier(objet, texte), { t: 'Marquer comme envoyé', attr: 'id="mairieDone"' }] });
}
document.addEventListener('click', async e => {
  if (e.target.id === 'mairiePrint') { const w = window.open('', '_blank'); if (!w) { bloque('Fenêtre bloquée.', 'Le navigateur l\'a refusée : autorise les fenêtres de ce site, puis recommence.', { orange: true }); return; } w.document.write(mairieHtml(mairieEtat())); w.document.close(); setTimeout(() => w.print(), 500); }
  if (e.target.id === 'mairieDone') {
    const L = mairieMatchs(), snap = { le: TODAY, m: Object.fromEntries(L.map(m => [m.code, { k: cleM(m), team: m.team, opp: m.opp }])) };
    await saveSettings({ MAIR: snap }, 'Calendrier envoyé à la mairie (' + TODAY + ')', 'Enregistré : les prochains changements seront comptés à partir d\'aujourd\'hui.');
  }
});
// Rappel : de mai à août, tant que le calendrier N2 de la saison à venir n'est pas marqué comme envoyé
export const n2Du = () => { const y = +TODAY.slice(0, 4), mo = +TODAY.slice(5, 7); return mo >= 5 && mo <= 8 && !(S.N2S && S.N2S.saison === y); };
// Saison du calendrier N2 : celle des matchs N2 connus (de juillet à juin)
const saisonN2 = () => { const mo0 = +TODAY.slice(5, 7); if (mo0 >= 5 && mo0 <= 8) { const a = +TODAY.slice(0, 4); return { a, txt: a + '-' + (a + 1) }; } const d = S.UP.filter(m => m.k === 'N2' && m.dated).map(m => m.le).sort()[0] || TODAY, y = +d.slice(0, 4), mo = +d.slice(5, 7); const a = mo >= 7 ? y : y - 1; return { a, txt: a + '-' + (a + 1) }; };
export function mailN2() {
  const dû = n2Du(), y = +TODAY.slice(0, 4), objet = 'ASA Handball - Calendrier des matchs Nationale 2';
  const texte = 'Bonjour,\n\nVous trouverez ci-joint le calendrier des matchs de Nationale 2 pour la saison ' + saisonN2().txt + ' de handball, également disponible ici : ' + SITE + 'calendrier-n2.pdf\nMerci de bien vouloir prendre en compte ce calendrier pour la mise à disposition du Palais des Sports sur l\'ensemble de la saison.\n\nCordialement\nASA MAISONS-ALFORT HANDBALL\nSite web : https://www.maisons-alfort-handball.com/';
  const etat = (dû ? 'À envoyer à la mairie, pour qu\'elle bloque le Palais des Sports sur la saison.' : (S.N2S && S.N2S.le ? phrase('Envoyé le ' + fd(S.N2S.le)) : 'Rien à envoyer.')) + ' À renvoyer seulement si une date à domicile change ; Coupe de France à part.';
  envoi('n2', { objet, texte, titre: 'Calendrier N2 de la saison', etat, boutons: [{ t: 'Ouvrir le PDF', href: 'calendrier-n2.pdf', attr: 'target="_blank" rel="noopener"' }, copier(objet, texte), ...(dû ? [{ t: 'Marquer comme envoyé', attr: `id="n2Done" data-y="${y}"` }] : [])] });
}

/* ---------- Un message par coach ----------
   Changements depuis son dernier envoi (« Marquer comme envoyé », état par équipe : voir messages.js), sinon ceux des imports récents. */
const reglages = { get() { try { return { ...REGLAGES, ...JSON.parse(localStorage.getItem('asa-admin-msg')) }; } catch { return { ...REGLAGES }; } }, set(v) { try { localStorage.setItem('asa-admin-msg', JSON.stringify(v)); } catch { } } };
let VOLET = 'coachs';
const ecran = duo('com', 'Message au coach');
const matchsCoachs = () => withExt({ up: S.ST.up || [], past: S.ST.past || [] }, { up: S.EXT.up, past: S.EXT.past });
export const listeCoachs = () => { const W = matchsCoachs(); return destinatairesCoachs(S.ENT).map(C => ({ ...C, N: nouveautes(C.teams, S.COA, W, S.CH, TODAY) })); };
const depuis = C => { const l = C.teams.map(t => (etatEnvoye(S.COA, t) || {}).le); return l.every(Boolean) ? 'Dernier envoi : ' + fd([...l].sort()[0]) : 'Aucun envoi enregistré : changements des derniers imports'; };
const equipes = c => c.teams.map(t => nomCourt(t, { seniors: false })).join(', ');
const RG = [['dates', 'Dates fixées et changements'], ['nouveaux', 'Nouveaux matchs'], ['resultats', 'Résultats']];
function fiche(C) {
  const R = reglages.get(), txt = texteCoach(C, C.N, R), cache = masquees(C.N, R), pl = cache > 1 ? 's' : '';
  const corps = `<p class="a-gris">${esc(depuis(C))}</p><div class="a-mail" id="wa">${txt ? esc(txt).replace(/\*([^*\n]+)\*/g, '<b>$1</b>') : 'Rien de nouveau à lui annoncer.'}</div>`;
  const apres = `<div class="a-regl"><h3>Dans le message</h3>${RG.map(([k, t]) => `<label><input type="checkbox" data-regl="${k}"${R[k] ? ' checked' : ''}>${t}</label>`).join('')}${cache ? `<p class="a-gris">${cache} information${pl} masquée${pl} par ces réglages : « Marquer comme envoyé » ne ${cache > 1 ? 'les' : 'la'} proposera plus.</p>` : ''}</div>`;
  const boutons = txt ? [{ t: 'Ouvrir WhatsApp', href: lienWa(txt), attr: 'target="_blank" rel="noopener"' }, { t: 'Copier le message', attr: `data-copy="${esc(txt)}"` }, { t: 'Marquer comme envoyé', attr: 'id="coFait"' }] : [];
  return ficheHtml({ titre: C.id, etat: esc(equipes(C)), corps, boutons, apres });
}
export function message() {
  const L = listeCoachs(), neufs = L.filter(c => c.N.items.length), ajour = L.filter(c => !c.N.items.length);
  volets(neufs.length);
  if (!L.length) { ecran.montrer(vide('La liste des entraîneurs n\'a pas pu être lue : recharge la page.'), new Map(), null); return; }
  const rang = c => { const n = c.N.items.length; return ligne({ texte: c.id, detail: equipes(c), fort: true, sig: signal(n ? 'verif' : 'info', n ? n + ' nouveauté' + s_(n) : 'rien à envoyer'), attr: `data-k="${esc(c.id)}"` }); };
  const html = (neufs.length ? section('Maintenant', bloc(neufs.map(rang).join('')), btn({ t: 'Tout marquer comme envoyé', attr: 'id="coTous"' })) : section('Maintenant', vide('Personne à prévenir.', true)))
    + (ajour.length ? section('À jour', bloc(ajour.map(rang).join(''))) : '');
  ecran.montrer(html, new Map(L.map(c => [c.id, () => fiche(c)])), (neufs[0] || L[0]).id);
}
// Les trois destinataires : sous-onglets sous le titre, chacun avec son état
function volets(nc) {
  const E = mairieEtat(), n = E.ajoutes.length + E.modifies.length + E.retires.length;
  const V = [['coachs', 'Coachs', nc || 'à jour'], ['mairie', 'Mairie', etatMairie(E.snap && S.MAIR, TODAY, n, E.L.length)], ['n2', 'N2', n2Du() ? 'à envoyer' : 'à jour']];
  $('#volets').innerHTML = V.map(([k, t, e]) => `<button type="button" data-volet="${k}" aria-pressed="${k === VOLET}">${t} · ${esc(String(e))}</button>`).join('');
  for (const [k] of V) $('#volet-' + k).hidden = k !== VOLET;
}
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.regl; if (!k) return; reglages.set({ ...reglages.get(), [k]: e.target.checked }); message(); const el = document.querySelector(`[data-regl="${k}"]`); if (el) el.focus({ preventScroll: true }); });
document.addEventListener('click', async e => {
  const v = e.target.closest('[data-volet]'); if (v) { VOLET = v.dataset.volet; message(); if (v.closest('#volets')) $(`#volets [data-volet="${VOLET}"]`).focus(); return; }
  if (e.target.id === 'coFait' || e.target.id === 'coTous') {
    const L = listeCoachs(), tous = e.target.id === 'coTous', qui = ecran.sel, teams = tous ? L.flatMap(c => c.teams) : L.find(c => c.id === qui).teams;
    if (!await saveSettings({ COA: marquerEnvoye(S.COA, teams, matchsCoachs(), TODAY) }, 'Message aux coachs envoyé : ' + teams.map(t => nomCourt(t)).join(', ') + ' (' + TODAY + ')', 'Enregistré : le prochain message ne contiendra que les changements à partir d\'aujourd\'hui.')) return;
    const suivant = listeCoachs().find(c => c.N.items.length && c.id !== qui); if (suivant) ecran.choisir(suivant.id); // le coach suivant à prévenir s'affiche tout seul
    return;
  }
  if (e.target.id === 'n2Done') { const y = +e.target.dataset.y; await saveSettings({ N2S: { saison: y, le: TODAY } }, 'Calendrier N2 envoyé à la mairie (' + y + '-' + (y + 1) + ')', 'Enregistré : le rappel ne s\'affichera plus.'); }
});
