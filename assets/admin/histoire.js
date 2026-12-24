// Onglet Historique, « L'histoire d'un match » : ses étapes (imports, démarches, créneau décidé) sur une ligne de temps
import { esc, fd, nomCourt, enrich, histoireMatch, journalEnLigne, quandTxt } from '../model.js';
import { joli } from './changements.js';
import { $, S } from './core.js';

let choisi = '';
export function histoire() {
  const evts = journalEnLigne(S.JRN, S.ST.importedAt), sel = $('#hmS');
  const matchs = new Map([...S.ST.past, ...S.ST.up].map(m => [m.code, enrich(m)]));
  // Seuls les matchs qui ont une histoire : un changement noté, une démarche ou un créneau décidé
  const codes = new Set([...evts.map(e => e.code), ...S.DEM.flatMap(d => d.codes || []), ...S.DEC.map(d => d.code)]);
  const L = [...codes].map(c => matchs.get(c)).filter(Boolean).sort((a, b) => (a.team + a.le).localeCompare(b.team + b.le, 'fr', { numeric: true }));
  sel.innerHTML = '<option value="">Choisir un match</option>' + L.map(m => `<option value="${esc(m.code)}">${esc(`${nomCourt(m.team, { seniors: false })} ${m.home ? 'contre' : 'à'} ${m.opp}${m.le ? ' · ' + fd(m.le) : ''}`)}</option>`).join('');
  sel.value = matchs.has(choisi) && codes.has(choisi) ? choisi : '';
  const m = matchs.get(sel.value), z = $('#hmV');
  if (!m) { z.innerHTML = ''; return; }
  const H = histoireMatch(m.code, { evts, demandes: S.DEM, decides: S.DEC });
  const t = x => esc(joli(x, m.le || x.at));
  z.innerHTML = `${H.length ? `<ol class="a-hm">${H.map(x => `<li><small>${esc(fd(x.at))}</small><span><b>${esc(x.titre)}</b> : ${x.avant ? `<s>${t(x.avant)}</s> → ` : ''}${t(x.detail)}</span></li>`).join('')}</ol>` : '<p class="a-gris">Aucune étape notée pour ce match.</p>'}
  <p class="a-gris">${esc([m.comp, m.code].filter(Boolean).join(' · '))} · aujourd'hui : ${t(quandTxt(m))}</p>`;
}
$('#hmS').addEventListener('change', () => { choisi = $('#hmS').value; histoire(); });
// Depuis une démarche : « Histoire » ouvre l'onglet sur ce match
document.addEventListener('click', e => {
  const b = e.target.closest('[data-hist]'); if (!b) return;
  choisi = b.dataset.hist; location.hash = '#historique'; histoire();
  setTimeout(() => $('#hmBloc').scrollIntoView({ block: 'start' }), 60); // après le changement d'onglet, qui remonte en haut de page
});
