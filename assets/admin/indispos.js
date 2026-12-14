import { esc, fd } from '../model.js';
import { $, TODAY, S, app, say, saved, commit, stOut } from './core.js';

/* ---------- indisponibilités ---------- */
// Disponibilités des salles : indisponibilités du Palais (indispos) et créneaux prêtés aux Juilliottes (prets). Les dates passées sont retirées à chaque enregistrement.
async function saveDisp(ind, prets, what) {
  ind = ind.filter(i => i.d >= TODAY).sort((a, b) => a.d.localeCompare(b.d)); prets = prets.filter(i => i.d >= TODAY).sort((a, b) => a.d.localeCompare(b.d));
  try { await commit({ 'data/settings.json': stOut({ indispos: ind, prets }) }, 'Disponibilités des salles : ' + what); S.IND = ind; S.PRETS = prets; app.render(); saved('Enregistré. Le site sera à jour d\'ici une à deux minutes.'); }
  catch (err) { say('Enregistrement refusé par GitHub (' + err.message + ').'); }
}
const juiF = () => { const j = $('#indS').value === 'jui'; $('#indDe').value = j ? ($('#indDe').value || '13:00') : ''; document.querySelectorAll('.fld.jo').forEach(x => { x.hidden = false; }); $('#lDe').textContent = j ? 'De' : 'De (facultatif)'; };
$('#indS').addEventListener('change', juiF);
$('#indForm').addEventListener('submit', async e => {
  e.preventDefault(); const d = $('#indD').value; if (!d) return;
  if ($('#indS').value === 'pds') { const m = $('#indM').value.trim() || 'Indisponible', de = $('#indDe').value || null, a = de ? $('#indA').value || null : null; await saveDisp(S.IND.filter(i => i.d !== d).concat([de ? { d, m, de, a } : { d, m }]), S.PRETS, 'Palais indisponible le ' + d); }
  else { const de = $('#indDe').value || '13:00', a = $('#indA').value || null, m = $('#indM').value.trim(); await saveDisp(S.IND, S.PRETS.filter(i => i.d !== d).concat([{ d, s: 'Juilliottes', de, a, m }]), 'Juilliottes prêtées le ' + d); }
  $('#indForm').reset(); juiF();
});
export function indispos() {
  const rows = [...S.IND.filter(i => i.d >= TODAY).map(i => ({ ...i, t: 'pds' })), ...S.PRETS.filter(i => i.d >= TODAY).map(i => ({ ...i, t: 'jui' }))].sort((a, b) => a.d.localeCompare(b.d) || a.t.localeCompare(b.t));
  $('#indList').innerHTML = rows.map(i => `<li><b style="white-space:nowrap;min-width:9.5em">${fd(i.d)}</b><span class="sal">${i.t === 'pds' ? 'Palais des Sports' : 'Gymnase des Juilliottes'}</span><span class="typ ${i.t === 'pds' ? 'off' : 'on'}">${i.t === 'pds' ? 'Indisponible' : 'Créneau prêté'}</span><span style="flex:1">${i.de ? (i.a ? 'De ' + i.de + ' à ' + i.a : 'À partir de ' + i.de) + (i.m ? ' · ' : '') : i.t === 'pds' ? 'Toute la journée · ' : ''}${esc(i.m || '')}</span><button class="cp" data-del="${i.t}|${esc(i.d)}">Retirer</button></li>`).join('') || '<li class="note">Aucune date à venir.</li>';
}
document.addEventListener('click', async e => {
  const de = e.target.closest('[data-del]'); if (de) { const [t, d] = de.dataset.del.split('|'); await saveDisp(t === 'pds' ? S.IND.filter(i => i.d !== d) : S.IND, t === 'jui' ? S.PRETS.filter(i => i.d !== d) : S.PRETS, 'retrait du ' + d); return; }
});
