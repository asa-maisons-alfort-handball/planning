import { keepPlaces, majLimites, enrich, esc, hm, mn, pad, diff, cleanCode, cumulerChangements } from '../model.js';
import { JOURS_CHANGEMENTS } from '../reglages.js';
import { $, S, app, say, commit, local, avecBilan, stOut, saveSettings } from './core.js';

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
async function onFiles(files) {
  if (!files.length) return;
  $('#prev').innerHTML = '<div class="prev">Lecture des fichiers…</div>';
  try {
    let nu = null, np = null, ag = null; for (const f of files) { const r = await readFile(f); if (r.agenda) ag = r.agenda; else if (r.past) np = r.out; else nu = r.out; }
    let lim = null, dates = '';
    if (ag) {
      const up = nu || S.ST.up, todo = up.map(enrich).filter(m => m.home && !m.dated);
      lim = majLimites(S.LIM, ag, up);
      const lues = majLimites(null, ag, up);
      if (!Object.keys(lues).length) throw new Error('agenda');
      dates = `<p>Dates limites de saisie : lues pour <b>${todo.filter(m => lues[m.code]).length}</b> des ${todo.length} match(s) à conclure (${Object.keys(lues).length} match(s) à domicile au total).</p>`;
    }
    const acts = () => `<div class="acts"><button class="btn pri" id="publish">${local() ? 'Enregistrer sur cet appareil' : 'Publier sur le site'}</button><button class="btn" id="cancel">Annuler</button></div>`;
    // Le fichier des dates limites seul n'est pas un import : ni historique, ni changements, ni message pour les coachs
    if (ag && !nu && !np) { S.PENDING = { lim, names: files.map(f => f.name) }; $('#prev').innerHTML = `<div class="prev"><h3 class="t3g">Prêt à publier</h3>${dates}${acts()}</div>`; return; }
    const d = diff(S.ST.up, nu || S.ST.up, S.ST.past, np), at = new Date().toISOString();
    S.PENDING = { lim, planning: { up: nu || S.ST.up, past: keepPlaces(S.ST.up, S.ST.past, np || S.ST.past), importedAt: at }, changes: { at, items: nu ? d.items : [], results: d.results, cumul: cumulerChangements(S.CH, nu ? d.items : [], at, JOURS_CHANGEMENTS) }, names: files.map(f => f.name) };
    const g = ty => S.PENDING.changes.items.filter(x => x.ty === ty).length;
    $('#prev').innerHTML = `<div class="prev"><h3 class="t3g">Prêt à publier</h3>
     <p>${nu ? `<b>${nu.length}</b> rencontres à venir` : 'Rencontres à venir : inchangées'} · ${np ? `<b>${np.length}</b> rencontres passées` : 'rencontres passées : inchangées'}</p>
     <p>${g('conclu')} nouvelle(s) conclusion(s), ${g('modif')} changement(s) de date ou d'horaire, ${g('nouveau')} nouveau(x) match(s), ${S.PENDING.changes.results.length} résultat(s).</p>
     ${!nu || !np ? '<p class="note">Un seul des deux fichiers a été déposé : l\'autre partie du planning reste telle qu\'elle est en ligne.</p>' : ''}
     ${dates}${acts()}</div>`;
  } catch (err) {
    S.PENDING = null;
    $('#prev').innerHTML = `<div class="prev">${err.message === 'agenda' ? 'Aucune date limite de ce fichier ne correspond à un match à domicile du planning.' : err.message === 'format' ? 'Ce fichier ne ressemble pas à un export « Rencontres à venir » ou « Rencontres passées » de Gesthand.' : err.message === 'lib' ? 'Impossible de charger le lecteur de fichiers. Réessaie dans un instant.' : 'Lecture impossible : ' + esc(err.message)}</div>`;
  }
}
async function publish() {
  const b = $('#publish'); b.disabled = true; b.textContent = 'Publication…';
  if (!S.PENDING.planning) {
    if (await saveSettings({ LIM: S.PENDING.lim }, 'Dates limites de saisie (EXPORT AGENDA)', 'Dates limites de saisie enregistrées.')) { S.PENDING = null; $('#prev').innerHTML = ''; }
    else b.disabled = false, b.textContent = local() ? 'Enregistrer sur cet appareil' : 'Publier sur le site';
    return;
  }
  try {
    const entry = { at: S.PENDING.changes.at, source: 'fichiers', up: S.PENDING.planning.up.length, past: S.PENDING.planning.past.length, changes: S.PENDING.changes.items.length, results: S.PENDING.changes.results.length };
    const hist = [entry, ...S.HIST].slice(0, 100);
    const v = { ...S, ST: S.PENDING.planning, LIM: S.PENDING.lim || S.LIM }, a = avecBilan(v);
    const r = await commit({ ...a.fichiers, ...(S.PENDING.lim ? { 'data/settings.json': stOut(v) } : {}), 'data/planning.json': S.PENDING.planning, 'data/changes.json': S.PENDING.changes, 'data/imports.json': { imports: hist } }, 'Import Gesthand du ' + new Date().toLocaleString('fr-FR') + '\n\nFichiers : ' + S.PENDING.names.join(', '));
    S.ST = S.PENDING.planning; S.CH = S.PENDING.changes; S.HIST = hist; S.BIL = a.BIL; S.LIM = v.LIM; S.PENDING = null; app.render();
    if (r === 'queued') { $('#prev').innerHTML = `<div class="prev"><h3 class="t3g">Enregistré sur cet appareil</h3><p>Pas de connexion avec GitHub : l'import est gardé ici, et le site public n'est pas encore à jour. Clique sur « Envoyer à GitHub » en haut de la page quand la connexion sera revenue. Le message pour les coachs est déjà prêt dans l'onglet « Communication ».</p><div class="acts"><a class="btn pri" href="#communication">Voir le message</a></div></div>`; return; }
    $('#prev').innerHTML = `<div class="prev"><h3 class="t3g">Publié</h3><p>Le site et les agendas seront à jour d'ici une à deux minutes. Le message pour les coachs est prêt dans l'onglet « Communication ».</p><div class="acts"><a class="btn pri" href="#communication">Voir le message</a></div></div>`;
  } catch (err) { b.disabled = false; b.textContent = local() ? 'Enregistrer sur cet appareil' : 'Publier sur le site'; say(err.status === 409 ? err.message : err.status ? 'Publication refusée par GitHub (' + err.message + '). Vérifie que ton jeton n\'a pas expiré.' : 'Enregistrement impossible (' + err.message + ').'); }
}
const drop = $('#drop');
$('#file').addEventListener('change', e => { onFiles([...e.target.files]); e.target.value = ''; });
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); onFiles([...e.dataTransfer.files]); });
document.addEventListener('click', e => {
  if (e.target.id === 'publish') publish();
  if (e.target.id === 'cancel') { S.PENDING = null; $('#prev').innerHTML = ''; }
});
