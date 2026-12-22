// Onglet Historique, « L'histoire d'un match » : ses étapes (imports, démarches, créneau décidé) sur une ligne de temps
import { esc, fds, enrich, histoireMatch, journalEnLigne, quandTxt } from '../model.js';
import { $, S } from './core.js';

let choisi = '';
export function histoire() {
  const evts = journalEnLigne(S.JRN, S.ST.importedAt), sel = $('#hmS');
  const matchs = new Map([...S.ST.past, ...S.ST.up].map(m => [m.code, enrich(m)]));
  // Seuls les matchs qui ont une histoire : un changement noté, une démarche ou un créneau décidé
  const codes = new Set([...evts.map(e => e.code), ...S.DEM.flatMap(d => d.codes || []), ...S.DEC.map(d => d.code)]);
  const L = [...codes].map(c => matchs.get(c)).filter(Boolean).sort((a, b) => (a.team + a.le).localeCompare(b.team + b.le, 'fr', { numeric: true }));
  sel.innerHTML = '<option value="">Choisir un match</option>' + L.map(m => `<option value="${esc(m.code)}">${esc(`${m.team} ${m.home ? 'contre' : 'à'} ${m.opp}${m.le ? ' · ' + fds(m.le) : ''}`)}</option>`).join('');
  sel.value = matchs.has(choisi) && codes.has(choisi) ? choisi : '';
  const m = matchs.get(sel.value), z = $('#hmV');
  if (!m) { z.innerHTML = ''; return; }
  const H = histoireMatch(m.code, { evts, demandes: S.DEM, decides: S.DEC });
  z.innerHTML = `<p><b>${esc(m.team)} ${m.home ? 'contre' : 'à'} ${esc(m.opp)}</b><br><span class="note">${esc(m.comp || '')} · code ${esc(m.code)} · aujourd'hui : ${esc(quandTxt(m))}</span></p>
  ${H.length ? `<ol class="hml">${H.map(x => `<li><small>${esc(fds(x.at))}</small><b>${esc(x.titre)}</b><span>${x.avant ? `<s>${esc(x.avant)}</s> → ` : ''}${esc(x.detail)}</span></li>`).join('')}</ol>` : '<p class="note">Aucune étape notée pour ce match.</p>'}
  <p class="note">Reconstituée à partir de vos imports (depuis le 7 décembre) et de vos démarches. La date d'une étape d'import est celle de l'import.</p>`;
}
$('#hmS').addEventListener('change', () => { choisi = $('#hmS').value; histoire(); });
// Depuis une démarche : « Histoire » ouvre l'onglet sur ce match
document.addEventListener('click', e => {
  const b = e.target.closest('[data-hist]'); if (!b) return;
  choisi = b.dataset.hist; location.hash = '#historique'; histoire();
  requestAnimationFrame(() => $('#hmBloc').scrollIntoView({ block: 'start' }));
});
