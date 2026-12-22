import { esc, fd, debutSaison, RECURRENTES } from '../model.js';
import { recurrentes, mailRecurrentes } from './lundi.js';
import { $, TODAY, S, saveSettings } from './core.js';

/* ---------- indisponibilités ---------- */
// Disponibilités des salles : indisponibilités du Palais (indispos) et créneaux prêtés aux Juilliottes (prets). Les dates passées sont gardées jusqu'à la fin de la saison (bilan), puis retirées.
async function saveDisp(ind, prets, what) {
  ind = ind.filter(i => i.d >= debutSaison(TODAY)).sort((a, b) => a.d.localeCompare(b.d)); prets = prets.filter(i => i.d >= debutSaison(TODAY)).sort((a, b) => a.d.localeCompare(b.d));
  return saveSettings({ IND: ind, PRETS: prets }, 'Disponibilités des salles : ' + what, 'Enregistré. Le site sera à jour d\'ici une à deux minutes.');
}
const juiF = () => { const j = $('#indS').value === 'jui'; $('#indDe').value = j ? ($('#indDe').value || '13:00') : ''; document.querySelectorAll('.fld.jo').forEach(x => { x.hidden = false; }); $('#lDe').textContent = j ? 'De' : 'De (facultatif)'; };
$('#indS').addEventListener('change', juiF);
$('#indForm').addEventListener('submit', async e => {
  e.preventDefault(); const d = $('#indD').value; if (!d) return;
  let ok;
  if ($('#indS').value === 'pds') { const m = $('#indM').value.trim() || 'Indisponible', de = $('#indDe').value || null, a = de ? $('#indA').value || null : null; ok = await saveDisp(S.IND.filter(i => i.d !== d).concat([de ? { d, m, de, a } : { d, m }]), S.PRETS, 'Palais indisponible le ' + d); }
  else { const de = $('#indDe').value || '13:00', a = $('#indA').value || null, m = $('#indM').value.trim(); ok = await saveDisp(S.IND, S.PRETS.filter(i => i.d !== d).concat([{ d, s: 'Juilliottes', de, a, m }]), 'Juilliottes prêtées le ' + d); }
  if (ok) { $('#indForm').reset(); juiF(); } // en cas d'échec, la saisie reste dans le formulaire
});
export const reviennent = () => recurrentes(RECURRENTES, { indispos: S.IND, archive: S.BIL, today: TODAY });
function recurrentesHtml() {
  const R = reviennent(), reste = R.lignes.filter(x => !x.notee).length;
  $('#recur').innerHTML = `<h3 class="t3">Indisponibilités qui reviennent : saison ${esc(R.saison)}</h3>
   <p class="how">Les demander à la mairie avant la sortie des calendriers. Une date est « notée » dès qu'elle figure ci-dessus avec ce motif.</p>
   <ul class="indl">${R.lignes.map(x => `<li><b class="rnom">${esc(x.nom)}</b><span class="rq">${esc(x.quand)}${x.dernier ? ' · dernière : ' + esc(fd(x.dernier)) + ' ' + x.dernier.slice(0, 4) : ''}</span><span class="typ ${x.notee ? 'on' : 'off'}">${x.notee ? 'Notée' : 'À demander'}</span></li>`).join('')}</ul>
   ${reste ? `<button class="btn" type="button" data-copy="${esc(mailRecurrentes(R))}">Copier le mail à la mairie</button>` : ''}`;
}
export function indispos() {
  recurrentesHtml();
  const rows = [...S.IND.filter(i => i.d >= TODAY).map(i => ({ ...i, t: 'pds' })), ...S.PRETS.filter(i => i.d >= TODAY).map(i => ({ ...i, t: 'jui' }))].sort((a, b) => a.d.localeCompare(b.d) || a.t.localeCompare(b.t));
  $('#indList').innerHTML = rows.map(i => `<li><b style="white-space:nowrap;min-width:9.5em">${esc(fd(i.d))}</b><span class="sal">${i.t === 'pds' ? 'Palais des Sports' : 'Gymnase des Juilliottes'}</span><span class="typ ${i.t === 'pds' ? 'off' : 'on'}">${i.t === 'pds' ? 'Indisponible' : 'Créneau prêté'}</span><span style="flex:1">${i.de ? esc(i.a ? 'De ' + i.de + ' à ' + i.a : 'À partir de ' + i.de) + (i.m ? ' · ' : '') : i.t === 'pds' ? 'Toute la journée · ' : ''}${esc(i.m || '')}</span><button class="cp" data-del="${i.t}|${esc(i.d)}">Retirer</button></li>`).join('') || '<li class="note">Aucune date à venir.</li>';
}
document.addEventListener('click', async e => {
  const de = e.target.closest('[data-del]'); if (de) { const [t, d] = de.dataset.del.split('|'); await saveDisp(t === 'pds' ? S.IND.filter(i => i.d !== d) : S.IND, t === 'jui' ? S.PRETS.filter(i => i.d !== d) : S.PRETS, 'retrait du ' + d); return; }
});
