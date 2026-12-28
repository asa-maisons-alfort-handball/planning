import { keepPlaces, majLimites, enrich, esc, hm, mn, pad, diff, cleanCode, cumulerChangements, disparus, equipesVidees, nonReconnus, resumeImport, evenements, ajouterJournal, controleSaisie, decidesAGarder, recodes, recoder, fd, nomCourt } from '../model.js';
import { JOURS_CHANGEMENTS, DISPARUS_MAX } from '../reglages.js';
import { chip, ICO } from '../ui.js';
import { changements, perdusEn, rangees, phrases, etat, nb } from './changements.js';
import { section, bloc, vide as rien, signal, debloque } from './socle.js';
import { pastille } from './cadre.js';
import { $, S, TODAY, app, say, bloque, echec, commit, local, avecBilan, stOut, saveSettings } from './core.js';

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
let F = vide(), P = null, voir = false, FAIT = '', occupe = false; // FAIT : compte rendu de la dernière publication, à l'étape 3
const ERR = {
  agenda: 'Aucune date limite de ce fichier ne correspond à un match à domicile du planning.',
  format: 'Ce fichier ne ressemble pas à un export « Rencontres à venir », « Rencontres passées » ou « EXPORT AGENDA » de Gesthand.',
  vide: 'Ce fichier ne contient aucun match.',
  lib: 'Impossible de charger le lecteur de fichiers. Réessaie dans un instant.'
};
async function onFiles(files) {
  if (!files.length || occupe) return;
  occupe = true; say(''); debloque(); importer();
  const G = { ...F, noms: { ...F.noms } }, vus = new Set(); let f0;
  try {
    for (const f of files) {
      f0 = f; const r = await readFile(f), s = r.agenda ? 'ag' : r.past ? 'past' : 'up';
      if (vus.has(s)) throw new Error('double:' + s);
      vus.add(s); G[s] = r.agenda || r.out; G.noms[s] = f.name;
      if (!G[s].length) throw new Error('vide');
    }
    if (G.ag && !Object.keys(majLimites(null, G.ag, G.up || S.ST.up)).length) throw new Error('agenda');
    F = G; FAIT = ''; voir = false;
  } catch (err) {
    const d = /^double:(.*)/.exec(err.message);
    bloque(f0.name + ' :', d ? `il y a deux fichiers « ${SORTES[d[1]]} ». Dépose un seul fichier de chaque sorte.` : ERR[err.message] || 'lecture impossible (' + err.message + ').');
  }
  occupe = false; importer();
}
// Ce que donnerait la publication des fichiers déposés, avec les contrôles
function preparer() {
  if (!F.up && !F.past && !F.ag) return null;
  const noms = Object.values(F.noms);
  // matchs recréés sous un nouveau code : le planning en ligne est lu avec les nouveaux codes, comme les réglages à enregistrer
  const codes = F.up || F.past ? recodes(S.ST, { up: F.up || S.ST.up, past: F.past || S.ST.past }) : [];
  const vieux = recoder(S.ST, codes);
  const lim = F.ag ? majLimites(recoder(S.LIM, codes), F.ag, F.up || vieux.up) : null;
  // Le fichier des dates limites seul n'est pas un import : ni historique, ni changements, ni message pour les coachs
  if (!F.up && !F.past) return { lim, noms, perdus: [] };
  const at = new Date().toISOString(), d = diff(vieux.up, F.up || vieux.up, vieux.past, F.past), items = F.up ? d.items : [];
  const planning = { up: F.up || vieux.up, past: keepPlaces(vieux.up, vieux.past, F.past || vieux.past), importedAt: at };
  const { perdus, joues } = disparus(vieux, planning, TODAY, !F.past);
  return { lim, noms, planning, codes, vieux, perdus, joues, inconnus: nonReconnus([...(F.up || []), ...(F.past || [])]), changes: { at, items, results: d.results, cumul: cumulerChangements(recoder(S.CH, codes), items, at, JOURS_CHANGEMENTS) } };
}
const rang = (nom, val, cl = '') => `<li${cl ? ` class="${cl}"` : ''}><span>${nom}</span><span>${val}</span></li>`;
const ecart = (n, avant) => n === avant ? '' : `<small>${Math.abs(n - avant)} ${n > avant ? 'de plus' : 'de moins'} qu'en ligne</small>`;
const titre = '<h2 class="a-eh"><span class="a-num" aria-hidden="true">3</span><span>Vérifier et publier</span></h2>';
const arrete = () => !!P && P.perdus.length > DISPARUS_MAX;
// phrase d'état sous le titre de l'onglet ; vide : celle du dernier import
export function etatImport() {
  if (!P) return '';
  if (arrete()) return `Import arrêté : ${nb(P.perdus.length, 'match')} disparaîtraient du site.`;
  if (!P.planning) return 'Dates limites de saisie à enregistrer.';
  const n = P.changes.items.length + P.changes.results.length;
  return n ? `${nb(n, 'changement')} à vérifier avant de publier.` : 'Aucune date ne change : rien à vérifier.';
}
function limitesLues() {
  const todo = (F.up || S.ST.up).map(enrich).filter(m => m.home && !m.dated), lues = majLimites(null, F.ag, F.up || S.ST.up);
  return `${todo.filter(m => lues[m.code]).length} sur ${nb(todo.length, 'match')} à conclure`;
}
// étape 3 : rien de déposé, publié, import arrêté, ou prêt à publier
function etape3() {
  const lib = local() ? 'Enregistrer sur cet appareil' : 'Publier l\'import';
  if (!P) return titre + (FAIT ? FAIT : `<p class="a-gris">Dépose les fichiers : tu verras ici ce qui change. Rien n'est publié avant ton accord.</p><div class="a-bts"><button class="btn pri" type="button" disabled>${lib}</button></div>`);
  if (arrete()) {
    const eq = equipesVidees(P.perdus, P.planning), n = P.perdus.length;
    return `<h2 class="a-eh">${n} matchs ont disparu</h2><p class="a-rge">Import arrêté, rien n'est publié</p>
      <p>${eq.length ? `Plus aucun match à venir pour ${eq.map(t => esc(nomCourt(t))).join(', ')} : l'export est sans doute filtré.` : 'L\'export est sans doute incomplet.'} Refais-le dans Gesthand avec toutes les semaines et toutes les équipes, puis dépose-le à nouveau.</p>
      <p class="a-gris">Le site compte ${S.ST.up.length + S.ST.past.length} matchs, cet import ${P.planning.up.length + P.planning.past.length}.</p>
      <div class="a-bts a-une"><button class="btn pri" id="gfNon" type="button">Ne rien publier</button>${voir ? '' : `<button class="btn" id="gfVoir" type="button">Voir les ${n} matchs</button>`}</div>`
      + (voir ? `<h3>Matchs disparus</h3>${phrases(perdusEn(P.perdus, ''))}<p class="a-gris">S'ils ont vraiment été retirés de Gesthand (nouvelle saison, poule refaite), l'import peut être publié.</p><div class="a-bts a-une"><button class="btn" id="publish" type="button">${local() ? 'Enregistrer quand même' : 'Publier quand même'}</button></div>`
        : '<p class="a-gris">Publier malgré tout reste possible, après avoir vu cette liste.</p>');
  }
  let l = '', avis = '';
  if (P.planning) {
    const p = P.planning, x = P.perdus.length, u = P.inconnus.length;
    l += rang('Matchs à venir', p.up.length + (F.up ? ecart(p.up.length, S.ST.up.length) : '<small>fichier non déposé</small>'));
    l += rang('Matchs passés', p.past.length + (F.past ? ecart(p.past.length, S.ST.past.length) : '<small>fichier non déposé</small>'));
    l += rang(x > 1 ? 'Matchs disparus' : 'Match disparu', (x ? '' : ICO.ok) + x, x ? 'a-verif' : 'a-ok');
    l += rang(u > 1 ? 'Équipes non reconnues' : 'Équipe non reconnue', (u ? '' : ICO.ok) + u, u ? 'a-urgent' : 'a-ok');
    const j = P.joues.length;
    if (P.codes.length) avis += `<p class="a-orange">${nb(P.codes.length, 'match recréé', 'matchs recréés')} dans Gesthand sous un nouveau code (même compétition, journée et équipes) : ${P.codes.map(c => { const m = enrich(c.m); return esc(`${nomCourt(m.team, { seniors: false })} ${m.home ? 'contre' : 'à'} ${m.opp}, ${c.de} → ${c.vers}`); }).join(' ; ')}. ${P.codes.length > 1 ? 'Ils ne sont pas comptés comme disparus.' : 'Il n\'est pas compté comme disparu.'}</p>`;
    if (j) avis += `<p class="a-orange">${nb(j, 'match joué', 'matchs joués')} ne ${j > 1 ? 'sont' : 'est'} plus dans « Rencontres à venir ». Dépose aussi « Rencontres passées », sinon ${j > 1 ? 'ils manqueront' : 'il manquera'} sur le site.</p>`;
    if (u) avis += `<p class="a-rge">${P.inconnus.map(m => esc(`${m.rec} – ${m.vis} (${m.comp})`)).join(' ; ')} : ces matchs seront mal classés sur le site.</p>`;
  } else avis = '<p>Les matchs ne changent pas.</p>';
  if (P.lim) l += rang('Dates limites lues', limitesLues());
  return `${titre}<ul class="a-kv">${l}</ul>${avis}<div class="a-bts a-paire"><button class="btn pri" id="publish" type="button">${lib}</button><button class="btn" id="cancel" type="button">Annuler</button></div>
    <p class="a-gris">Noms et numéros de téléphone retirés des fichiers.</p>`;
}

export function importer() {
  P = preparer(); S.PENDING = P;
  if (P) FAIT = '';
  const arret = arrete();
  $('#imp').classList.toggle('a-stop', arret);
  // étapes 1 et 2
  const etape = (id, ok, n) => { const c = $(id); c.classList.toggle('ok', ok); c.querySelector('.a-num').innerHTML = ok ? ICO.ok : n; };
  etape('#im1', !!P, 1); etape('#im2', !!(F.up && F.past), 2);
  const fichier = (s, nom) => {
    if (!F[s]) return rang(nom, s === 'ag' ? 'facultatif' : 'à déposer');
    if (s === 'ag') return rang(nom, ICO.ok + 'dates limites', 'a-ok');
    const moins = arret ? S.ST[s].length - F[s].length : 0;
    return moins > 0 ? rang(nom, `${nb(F[s].length, 'match')}, ${moins} de moins qu'en ligne`, 'a-urgent') : rang(nom, ICO.ok + nb(F[s].length, 'match'), 'a-ok');
  };
  $('#imF').innerHTML = Object.entries(SORTES).map(([s, nom]) => fichier(s, nom)).join('');
  const n = Object.keys(SORTES).filter(s => F[s]).length, d = $('#drop');
  d.classList.toggle('a-ajout', n > 0); d.classList.toggle('a-lit', occupe); d.hidden = n === 3 && !occupe;
  $('#im3').innerHTML = etape3();
  // ce qui change, sous les deux premières étapes
  let h = '';
  if (P && P.planning) {
    const { items, results } = P.changes, l = rangees(changements(items, results, P.vieux.up).concat(arret ? [] : perdusEn(P.perdus)));
    if (l || !arret) h = section(arret ? 'Ce qui changerait' : 'Ce qui va changer', l ? bloc(l) : rien('Aucune date, aucun résultat ne change.'));
  }
  $('#prev').innerHTML = h;
  controle();
  app.etat();
}

/* ---------- contrôle après saisie : créneaux décidés dans « À conclure », comparés à Gesthand ---------- */
function controle() {
  const neuf = !!P && !!P.planning && !arrete(); // import arrêté : on compare au planning en ligne
  const L = controleSaisie(neuf ? recoder(S.DEC, P.codes) : S.DEC, neuf ? P.planning : S.ST), ko = L.filter(d => d.st === 'ecart' || d.st === 'absent').length;
  pastille('importer', ko);
  const etatDe = d => d.st === 'conforme' ? signal('fait', 'conforme') : d.st === 'attente' ? signal('info', 'pas encore saisi dans Gesthand')
    : d.st === 'absent' ? signal('urgent', 'match introuvable dans l\'export') : signal('verif', 'Gesthand : ' + etat(d.m));
  const ligneDe = d => { const m = d.m || S.UP.find(x => x.code === d.code);
    return `<div class="a-lg a-dc">${m ? chip(m.k, m.team, nomCourt(m.team, { seniors: false })) : `<span>${esc(d.code)}</span>`}<span class="a-qd"><b>${esc(fd(d.le))}</b> · ${esc(d.h)}</span>${etatDe(d)}${d.st === 'ecart' || d.st === 'absent' ? `<button class="btn" type="button" data-garde="${esc(d.code)}">${d.st === 'ecart' ? 'Garder Gesthand' : 'Retirer'}</button>` : ''}</div>`; };
  $('#ctl').innerHTML = L.length ? section('Créneaux décidés', bloc(L.map(ligneDe).join(''))) : '';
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
    // codes reportés dans les réglages (créneaux décidés, démarches, dates limites, envois aux coachs, conflits résolus) et le journal
    const R = recoder({ DEC: S.DEC, DEM: S.DEM, LIM: S.LIM, COA: S.COA, RES: S.RES, JRN: S.JRN, BIL: S.BIL }, X.codes);
    const { items, results, at } = X.changes, dec = decidesAGarder(R.DEC, X.vieux, TODAY);
    const entry = { at, source: 'fichiers', up: X.planning.up.length, past: X.planning.past.length, changes: items.length, results: results.length, resume: resumeImport(items, results), ...(X.perdus.length ? { disparus: X.perdus.length } : {}) };
    const hist = [entry, ...S.HIST].slice(0, 100);
    const v = { ...S, ...R, ST: X.planning, LIM: X.lim || R.LIM, DEC: dec }, a = avecBilan(v);
    const jrn = R.JRN && ajouterJournal(R.JRN, evenements(X.vieux, X.planning, at), S.ST.importedAt);
    const r = await commit({ ...a.fichiers, ...(X.lim || X.codes.length || dec.length !== S.DEC.length ? { 'data/settings.json': stOut(v) } : {}), 'data/planning.json': X.planning, 'data/changes.json': X.changes, 'data/imports.json': { imports: hist }, ...(jrn ? { 'data/journal.json': jrn } : {}) }, 'Import Gesthand du ' + new Date().toLocaleString('fr-FR') + '\n\nFichiers : ' + X.noms.join(', ') + (X.perdus.length > DISPARUS_MAX ? '\nConfirmé malgré ' + X.perdus.length + ' matchs disparus' : ''));
    S.ST = X.planning; S.CH = X.changes; S.HIST = hist; S.BIL = a.BIL; S.LIM = v.LIM; S.DEC = dec; S.DEM = v.DEM; S.COA = v.COA; S.RES = v.RES; S.JRN = jrn; F = vide(); voir = false; occupe = false;
    FAIT = (r === 'queued' ? '<p class="a-orange"><b>Enregistré sur cet appareil.</b> Pas de connexion avec GitHub : le site public n\'est pas encore à jour. Clique sur « Envoyer à GitHub » en haut de la page quand la connexion sera revenue.</p>'
      : '<p class="a-bien"><b>Publié.</b> Le site et les agendas seront à jour d\'ici une à deux minutes.</p>') + '<p>Les messages pour les coachs sont prêts.</p><div class="a-bts"><a class="btn pri" href="#communication">Voir le message</a></div>';
    app.render();
  } catch (err) { rate(); echec(err, 'Publication impossible.'); }
}
const zone = $('#im2');
$('#file').addEventListener('change', e => { onFiles([...e.target.files]); e.target.value = ''; });
$('#drop').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#file').click(); } });
// les fichiers peuvent être lâchés sur toute l'étape 2
zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('a-sur'); });
zone.addEventListener('dragleave', e => { if (!zone.contains(e.relatedTarget)) zone.classList.remove('a-sur'); });
zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('a-sur'); onFiles([...e.dataTransfer.files]); });
document.addEventListener('click', e => {
  if (occupe) return;
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'publish') publish();
  else if (t.id === 'cancel' || t.id === 'gfNon') { F = vide(); voir = false; importer(); }
  else if (t.id === 'gfVoir') { voir = true; importer(); }
  else if (t.dataset.garde) saveSettings({ DEC: S.DEC.filter(d => d.code !== t.dataset.garde) }, 'Créneau décidé retiré', 'Créneau retiré du contrôle.');
});
