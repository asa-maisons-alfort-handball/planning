import { keepPlaces, majLimites, enrich, esc, hm, mn, pad, diff, cleanCode, cumulerChangements, disparus, equipesVidees, nonReconnus, resumeImport, evenements, ajouterJournal, controleSaisie, decidesAGarder, fds, nomCourt } from '../model.js';
import { JOURS_CHANGEMENTS, DISPARUS_MAX } from '../reglages.js';
import { chip, ICO } from '../ui.js';
import { lignes, lignesPerdus, etat, nb } from './changements.js';
import { $, S, TODAY, app, say, commit, local, avecBilan, stOut, saveSettings } from './core.js';

/* ---------- import ---------- */
let XL = null;
function loadXL() { if (XL) return XL; XL = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'assets/vendor/xlsx.full.min.js'; /* SheetJS 0.18.5, hébergé sur le site */ s.onload = () => ok(window.XLSX); s.onerror = () => { XL = null; ko(new Error('lib')); }; document.head.appendChild(s); }); return XL; }
const nk = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
function cd(v) { if (v instanceof Date) return v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate()); const s = String(v || '').trim(); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]); m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : ''; }
function ch(v) { if (v instanceof Date) return pad(v.getHours()) + ':' + pad(v.getMinutes()); if (typeof v === 'number' && v < 1) return hm(Math.round(v * 1440)); const t = mn(v); return t == null ? '' : hm(t); }
const sv = v => String(v ?? '').trim();
async function readFile(f) {
  const X = await loadXL(); const buf = await f.arrayBuffer(); let wb;
  if (/\.csv$/i.test(f.name)) {
    let txt = new TextDecoder('utf-8').decode(buf); if (txt.includes(String.fromCharCode(65533))) txt = new TextDecoder('windows-1252').decode(buf);
    const h = txt.split('\n')[0]; wb = X.read(txt, { type: 'string', FS: (h.match(/;/g) || []).length > (h.match(/,/g) || []).length ? ';' : ',', raw: true });
  } else wb = X.read(buf, { type: 'array', cellDates: true });
  for (const n of wb.SheetNames) {
    // « EXPORT AGENDA » : un titre précède les en-têtes ; on n'en lit que les colonnes utiles aux dates limites
    const lignes = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true }), e = lignes.findIndex(l => l.map(nk).includes('date limite saisie'));
    if (e >= 0) {
      const H = lignes[e].map(nk), v = (l, c) => l[H.indexOf(c)];
      return { agenda: lignes.slice(e + 1).map(l => ({ comp: sv(v(l, 'competition')), j: sv(v(l, 'journee')), rec: sv(v(l, 'recevant')), vis: sv(v(l, 'visiteur')), lim: cd(v(l, 'date limite saisie')) })) };
    }
    const rows = X.utils.sheet_to_json(wb.Sheets[n], { defval: '', raw: true }); if (!rows.length) continue;
    const R = rows.map(r => { const o = {}; for (const k in r) o[nk(k)] = r[k]; return o; });
    if (!('club rec' in R[0]) || !('competition' in R[0])) continue;
    const past = 'sc rec' in R[0];
    // On ne garde que les informations sur les matchs : aucun nom ni numéro de personne.
    const out = R.filter(r => r.competition).map(r => ({
      code: cleanCode(r['code renc']), sem: sv(r.semaine), comp: sv(r.competition), poule: sv(r.poule), j: sv(r.j), le: cd(r.le), h: ch(r.horaire), rec: sv(r['club rec']), vis: sv(r['club vis']),
      ...(past ? { scr: sv(r['sc rec']), scv: sv(r['sc vis']) } : { salle: sv(r['nom salle']), adr: sv(r['adresse salle']), cp: sv(r.cp), ville: sv(r.ville) })
    }));
    return { past, out };
  }
  throw new Error('format');
}
/* ---------- étapes 2 et 3 : fichiers déposés, contrôle, publication ----------
   F : fichiers déposés, un par sorte (ils peuvent arriver l'un après l'autre) ; P : ce qui serait publié, recalculé à chaque affichage */
const vide = () => ({ up: null, past: null, ag: null, noms: {} });
const SORTES = { up: 'Rencontres à venir', past: 'Rencontres passées', ag: 'EXPORT AGENDA' };
let F = vide(), P = null, voir = false, info = '', occupe = false;
const ERR = {
  agenda: 'Aucune date limite de ce fichier ne correspond à un match à domicile du planning.',
  format: 'Ce fichier ne ressemble pas à un export « Rencontres à venir », « Rencontres passées » ou « EXPORT AGENDA » de Gesthand.',
  vide: 'Ce fichier ne contient aucun match.',
  lib: 'Impossible de charger le lecteur de fichiers. Réessaie dans un instant.'
};
async function onFiles(files) {
  if (!files.length || occupe) return;
  occupe = true; say(''); info = '<p>Lecture des fichiers…</p>'; importer();
  const G = { ...F, noms: { ...F.noms } }, vus = new Set(); let f0;
  try {
    for (const f of files) {
      f0 = f; const r = await readFile(f), s = r.agenda ? 'ag' : r.past ? 'past' : 'up';
      if (vus.has(s)) throw new Error('double:' + s);
      vus.add(s); G[s] = r.agenda || r.out; G.noms[s] = f.name;
      if (!G[s].length) throw new Error('vide');
    }
    if (G.ag && !Object.keys(majLimites(null, G.ag, G.up || S.ST.up)).length) throw new Error('agenda');
    F = G; info = ''; voir = false;
  } catch (err) {
    const d = /^double:(.*)/.exec(err.message);
    info = `<p class="avert"><b>${esc(f0.name)}</b> : ${d ? `il y a deux fichiers « ${SORTES[d[1]]} ». Dépose un seul fichier de chaque sorte.` : ERR[err.message] || 'lecture impossible (' + esc(err.message) + ').'}</p>`;
  }
  occupe = false; importer();
}
// Ce que donnerait la publication des fichiers déposés, avec les contrôles
function preparer() {
  if (!F.up && !F.past && !F.ag) return null;
  const lim = F.ag ? majLimites(S.LIM, F.ag, F.up || S.ST.up) : null, noms = Object.values(F.noms);
  // Le fichier des dates limites seul n'est pas un import : ni historique, ni changements, ni message pour les coachs
  if (!F.up && !F.past) return { lim, noms, perdus: [] };
  const at = new Date().toISOString(), d = diff(S.ST.up, F.up || S.ST.up, S.ST.past, F.past), items = F.up ? d.items : [];
  const planning = { up: F.up || S.ST.up, past: keepPlaces(S.ST.up, S.ST.past, F.past || S.ST.past), importedAt: at };
  const { perdus, joues } = disparus(S.ST, planning, TODAY, !F.past);
  return { lim, noms, planning, perdus, joues, inconnus: nonReconnus([...(F.up || []), ...(F.past || [])]), changes: { at, items, results: d.results, cumul: cumulerChangements(S.CH, items, at, JOURS_CHANGEMENTS) } };
}
const ecart = (n, avant) => n === avant ? 'comme en ligne' : Math.abs(n - avant) + (n > avant ? ' de plus' : ' de moins') + ' qu\'en ligne';
const boite = (n, t, etatB = '') => `<div class="imk ${etatB}"><b>${n}</b><span>${t}</span></div>`;

export function importer() {
  P = preparer(); S.PENDING = P;
  const bloque = !!P && P.perdus.length > DISPARUS_MAX, pret = !!P;
  // étape 1 et 2
  const etape = (id, ok, n) => { const c = $(id); c.classList.toggle('ok', ok); c.querySelector('.imn').innerHTML = ok ? ICO.ok : n; };
  etape('#im1', pret, 1); etape('#im2', !!(F.up && F.past), 2);
  $('#imF').innerHTML = Object.entries(SORTES).map(([s, nom]) => `<li class="${F[s] ? 'ok' : ''}">${F[s] ? ICO.ok : '<i></i>'}<b>${nom}</b><span>${F[s] ? (s === 'ag' ? 'dates limites' : nb(F[s].length, 'match')) : s === 'ag' ? 'facultatif' : 'à déposer'}</span></li>`).join('');
  // étape 3
  const lib = local() ? 'Enregistrer sur cet appareil' : 'Publier l\'import';
  let v = info;
  if (!pret && !info) v = '<p>Rien n\'est publié avant que tu cliques sur « Publier ». Les noms et numéros de téléphone sont retirés des fichiers.</p>';
  if (pret) {
    const n = P.changes ? P.changes.items.length : 0, r = P.changes ? P.changes.results.length : 0;
    v += bloque ? `<p class="avert"><b>Import arrêté</b> : ${nb(P.perdus.length, 'match')} disparaîtraient du site.</p>`
      : `<p>${P.planning ? `<b>${n ? nb(n, 'changement') : 'Aucun changement'}</b>, ${r ? nb(r, 'nouveau résultat', 'nouveaux résultats') : 'aucun résultat nouveau'}.` : '<b>Dates limites de saisie</b> seulement : les matchs ne changent pas.'} Les noms et numéros de téléphone ont été retirés.</p>`;
    v += `<div class="acts">${bloque ? '' : `<button class="btn pri" id="publish" type="button">${lib}</button>`}<button class="btn" id="cancel" type="button">Annuler</button></div>`;
  }
  $('#imV').innerHTML = v;
  // contrôles, sous les trois étapes
  let h = '';
  if (bloque) {
    const eq = equipesVidees(P.perdus, P.planning);
    h += `<div class="gf"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 4l9 16H3zM12 10v4M12 17v.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg><div>
     <h3>${P.perdus.length} matchs ont disparu</h3>
     <p>Le site en compte ${S.ST.up.length + S.ST.past.length} (à venir et passés), cet import ${P.planning.up.length + P.planning.past.length}. ${eq.length ? `Plus aucun match à venir pour ${eq.map(t => esc(nomCourt(t))).join(', ')} : l'export est sans doute filtré.` : 'L\'export est peut-être incomplet.'} Refais l'export dans Gesthand (toutes les semaines, toutes les équipes), puis dépose-le à nouveau.</p>
     <div class="acts"><button class="btn pri" id="gfNon" type="button">Ne rien publier</button>${voir ? '' : `<button class="btn" id="gfVoir" type="button">Voir les ${P.perdus.length} matchs</button>`}</div>
     ${voir ? `<ul class="ix">${lignesPerdus(P.perdus)}</ul><p>Si ces matchs ont vraiment été retirés de Gesthand (nouvelle saison, poule refaite), l'import peut être publié.</p><div class="acts"><button class="btn" id="publish" type="button">${local() ? 'Enregistrer quand même' : 'Publier quand même'}</button></div>` : ''}</div></div>`;
  }
  if (P && P.planning) {
    const { items, results } = P.changes, l = lignes(items, results, S.ST.up) + (bloque ? '' : lignesPerdus(P.perdus)), p = P.planning;
    h += `<div class="imb"><h3>Ce qui va changer sur le site</h3>${l ? `<ul class="ix">${l}</ul>` : '<p class="empty">Aucune date, aucun résultat ne change.</p>'}</div>
    <div class="imb imw"><h3>Contrôle de l'import</h3><div class="imks">${boite(p.up.length, 'matchs à venir, ' + (F.up ? ecart(p.up.length, S.ST.up.length) : 'inchangés (fichier non déposé)'))}${boite(p.past.length, 'matchs passés, ' + (F.past ? ecart(p.past.length, S.ST.past.length) : 'inchangés (fichier non déposé)'))}${boite(P.perdus.length, P.perdus.length > 1 ? 'matchs disparus' : 'match disparu', bloque ? 'ko' : P.perdus.length ? '' : 'ok')}${boite(P.inconnus.length, P.inconnus.length > 1 ? 'équipes non reconnues' : 'équipe non reconnue', P.inconnus.length ? 'ko' : 'ok')}</div>
    ${P.joues.length ? `<p class="avert">${nb(P.joues.length, 'match joué', 'matchs joués')} ne ${P.joues.length > 1 ? 'sont' : 'est'} plus dans « Rencontres à venir ». Dépose aussi « Rencontres passées », sinon ${P.joues.length > 1 ? 'ils manqueront' : 'il manquera'} sur le site.</p>` : ''}
    ${P.inconnus.length ? `<p class="avert">Équipe non reconnue : ${P.inconnus.map(m => esc(`${m.rec} – ${m.vis} (${m.comp})`)).join(' ; ')}. Ces matchs seront mal classés sur le site.</p>` : ''}</div>`;
  }
  if (P && P.lim) {
    const up = F.up || S.ST.up, todo = up.map(enrich).filter(m => m.home && !m.dated), lues = majLimites(null, F.ag, up);
    h += `<p class="note">Dates limites de saisie : lues pour <b>${todo.filter(m => lues[m.code]).length}</b> des ${nb(todo.length, 'match')} à conclure (${nb(Object.keys(lues).length, 'match')} à domicile au total).</p>`;
  }
  $('#prev').innerHTML = h;
  controle();
}

/* ---------- contrôle après saisie : créneaux décidés dans « À conclure », comparés à Gesthand ---------- */
const RS = { conforme: ['ixf', 'conforme'], ecart: ['ixm', 'à vérifier'], attente: ['ixr', 'pas encore saisi'], absent: ['ixm', 'match introuvable'] };
function controle() {
  const neuf = !!P && !!P.planning && P.perdus.length <= DISPARUS_MAX; // import arrêté : on compare au planning en ligne
  const L = controleSaisie(S.DEC, neuf ? P.planning : S.ST), ko = L.filter(d => d.st === 'ecart' || d.st === 'absent').length;
  $('#nIm').textContent = ko || '';
  $('#ctl').innerHTML = L.length ? `<div class="imb"><h3>Contrôle après saisie</h3><p class="note">Le créneau noté « Décidé » dans À conclure, comparé à ${neuf ? 'ce que Gesthand renvoie dans les fichiers déposés' : 'ce que Gesthand contenait au dernier import'}.${ko ? ' En cas d\'écart, corrige la saisie dans Gesthand ; si c\'est Gesthand qui a raison, « Garder Gesthand ».' : ''}</p>
   <ul class="cs"><li class="csh"><span>Équipe</span><span>Décidé</span><span>Lu dans Gesthand</span><span>Résultat</span></li>${L.map(d => `<li><span>${(m => m ? chip(m.k, m.team, nomCourt(m.team)) : esc(d.code))(d.m || S.UP.find(m => m.code === d.code))}</span><span><small>Décidé</small>${fds(d.le)} à ${esc(d.h)}</span><span><small>Gesthand</small>${!d.m ? 'absent de l\'export' : d.st === 'attente' ? 'sans date' : d.st === 'ecart' ? '<b>' + etat(d.m) + '</b>' : etat(d.m)}</span><span class="csr"><span class="ixt ${RS[d.st][0]}">${RS[d.st][1]}</span>${d.st === 'ecart' || d.st === 'absent' ? `<button class="cp" data-decno="${esc(d.code)}">${d.st === 'ecart' ? 'Garder Gesthand' : 'Retirer'}</button>` : ''}</span></li>`).join('')}</ul></div>` : '';
}

async function publish() {
  const b = $('#publish'), X = P, lib = b.textContent; if (!X || occupe) return;
  occupe = true; say(''); b.disabled = true; b.textContent = 'Publication…';
  const rate = () => { occupe = false; b.disabled = false; b.textContent = lib; };
  if (!X.planning) {
    const F0 = F; F = vide(); // vidé avant l'enregistrement, qui réaffiche l'onglet
    if (await saveSettings({ LIM: X.lim }, 'Dates limites de saisie (EXPORT AGENDA)', 'Dates limites de saisie enregistrées.')) { occupe = false; importer(); }
    else { F = F0; rate(); }
    return;
  }
  try {
    const { items, results, at } = X.changes, dec = decidesAGarder(S.DEC, S.ST, TODAY);
    const entry = { at, source: 'fichiers', up: X.planning.up.length, past: X.planning.past.length, changes: items.length, results: results.length, resume: resumeImport(items, results), ...(X.perdus.length ? { disparus: X.perdus.length } : {}) };
    const hist = [entry, ...S.HIST].slice(0, 100);
    const v = { ...S, ST: X.planning, LIM: X.lim || S.LIM, DEC: dec }, a = avecBilan(v);
    const jrn = S.JRN && ajouterJournal(S.JRN, evenements(S.ST, X.planning, at), S.ST.importedAt);
    const r = await commit({ ...a.fichiers, ...(X.lim || dec.length !== S.DEC.length ? { 'data/settings.json': stOut(v) } : {}), 'data/planning.json': X.planning, 'data/changes.json': X.changes, 'data/imports.json': { imports: hist }, ...(jrn ? { 'data/journal.json': jrn } : {}) }, 'Import Gesthand du ' + new Date().toLocaleString('fr-FR') + '\n\nFichiers : ' + X.noms.join(', ') + (X.perdus.length > DISPARUS_MAX ? '\nConfirmé malgré ' + X.perdus.length + ' matchs disparus' : ''));
    S.ST = X.planning; S.CH = X.changes; S.HIST = hist; S.BIL = a.BIL; S.LIM = v.LIM; S.DEC = dec; S.JRN = jrn; F = vide(); voir = false; occupe = false;
    info = (r === 'queued' ? '<p><b>Enregistré sur cet appareil.</b> Pas de connexion avec GitHub : le site public n\'est pas encore à jour. Clique sur « Envoyer à GitHub » en haut de la page quand la connexion sera revenue.</p>'
      : '<p><b>Publié.</b> Le site et les agendas seront à jour d\'ici une à deux minutes.</p>') + '<p>Les messages pour les coachs sont prêts.</p><div class="acts"><a class="btn pri" href="#communication">Voir le message</a></div>';
    app.render();
  } catch (err) { rate(); say(err.status === 409 ? err.message : err.status ? 'Publication refusée par GitHub (' + err.message + '). Vérifie que ton jeton n\'a pas expiré.' : 'Enregistrement impossible (' + err.message + ').'); }
}
const drop = $('#drop');
$('#file').addEventListener('change', e => { onFiles([...e.target.files]); e.target.value = ''; });
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); onFiles([...e.dataTransfer.files]); });
document.addEventListener('click', e => {
  if (occupe) return;
  if (e.target.id === 'publish') publish();
  if (e.target.id === 'cancel' || e.target.id === 'gfNon') { F = vide(); info = ''; voir = false; importer(); }
  if (e.target.id === 'gfVoir') { voir = true; importer(); }
});
