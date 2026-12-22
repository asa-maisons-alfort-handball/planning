import { CONGES, esc, fds, hm, nomCourt, rang, wkLabel } from '../model.js';
import { chip, ha } from '../ui.js';
import { $, TODAY, S } from './core.js';
import { demDe } from './demandes.js';
import { datesReport, possible, mailReport } from './report.js';

/* ---------- Planification, volet « Date de report » (calculs dans report.js) ---------- */
let VUE = 'semaine', CODE = '', TOUT = false, COCH = new Set(); // volet affiché, match à reporter, liste complète, week-ends cochés pour le mail
const VUS = 6;
const signe = v => v === 'non' ? '<svg viewBox="0 0 24 24" width="17" height="17" role="img" aria-label="non"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#a31016" stroke-width="3" stroke-linecap="round"/></svg>'
  : v === 'sv' ? '<i class="sgd sv" role="img" aria-label="à vérifier">!</i>'
    : '<svg viewBox="0 0 24 24" width="17" height="17" role="img" aria-label="oui"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#0f7a4a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const lignes = m => datesReport(m, { UP: S.UP, AN: S.AN, ENT: S.ENT, conges: CONGES, today: TODAY });
const choisir = code => { CODE = code; TOUT = false; const m = S.UP.find(x => x.code === code); COCH = new Set(m ? lignes(m).filter(possible).slice(0, 2).map(x => x.wk) : []); };
const mailDe = (m, L) => mailReport(m, L.filter(x => COCH.has(x.wk)));

function resultat(m) {
  const L = lignes(m), bons = L.filter(possible), vus = TOUT ? L : L.slice(0, VUS), n = L.filter(x => COCH.has(x.wk)).length, d = demDe(m.code), cl = m.home ? ' dom' : '';
  if (!L.length) return '<p class="empty">Plus aucun week-end avant la fin de la saison.</p>';
  const tete = `<div class="rpl rph${cl}" aria-hidden="true"><span>Week-end</span><span>Équipe</span><span>Coach</span><span>Congés</span>${m.home ? '<span>Palais</span>' : ''}</div>`;
  const ligne = x => `<li class="rpl${cl}${x === bons[0] ? ' mieux' : ''}"><label><input type="checkbox" data-coch="${x.wk}"${COCH.has(x.wk) ? ' checked' : ''}><span><b>${esc(x.big)}</b>${x.creneau ? ' ' + esc(fds(x.creneau.d).slice(0, 4)) + ' ' + hm(x.creneau.t) : ''}${x === bons[0] ? '<em class="ixt ixf">conseillé</em>' : ''}${x.meme ? '<em class="ixt ixr">même week-end</em>' : ''}</span></label>
   <span>${signe(x.equipe)}</span><span>${signe(x.coach)}</span><span>${signe(x.conge)}</span>${m.home ? `<span>${signe(x.palais)}</span>` : ''}${x.notes.length ? `<small>${esc(x.notes.join(' ; '))}</small>` : ''}</li>`;
  return `<div class="plg"><div class="hsb">${tete}<ul class="rpu">${vus.map(ligne).join('')}</ul>${L.length > VUS ? `<button class="btn" type="button" data-rtout="1">${TOUT ? 'N\'afficher que les meilleurs' : 'Voir les ' + (L.length - VUS) + ' autres week-ends'}</button>` : ''}</div>
  <aside class="pnl0"><h3>Proposer au club adverse</h3><p class="note">Coche les dates à proposer. Mets la COC en copie.</p>
   <pre class="wa pre rpm" id="repMail">${esc(mailDe(m, L))}</pre>
   <div class="pnb"><button class="btn pri" type="button" id="repCop" data-copy="${esc(mailDe(m, L))}"${n ? '' : ' disabled'}>Copier le mail</button>${d ? '<a class="btn" href="#demarches">Voir la démarche en cours</a>' : `<button class="btn" type="button" data-suivre="${esc(m.code)}" data-ty="report">Noter dans Démarches</button>`}</div></aside></div>
  <p class="note">Le site connaît les matchs du club, les entraîneurs, les congés et le Palais des Sports, pas le calendrier du club adverse${m.home ? '' : ' ni sa salle'}. Seuls les week-ends sont étudiés, pas les soirs de semaine. ${m.k === 'N2' ? 'Nationale 2 : à moins de 60 jours du match, le report doit être validé par la COC fédérale.' : 'Report sur une autre semaine : saisie dans Gesthand, avec un justificatif envoyé à la COC.'}</p>`;
}
export function reports() {
  document.querySelectorAll('#plSel [data-pv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pv === VUE)));
  $('#pds').hidden = VUE !== 'semaine'; $('#rep').hidden = VUE !== 'report'; if (VUE !== 'report') return;
  // matchs programmables : pas ceux d'un autre club (R1), ni ceux déjà commencés
  const M = S.UP.filter(m => !m.ext && (!m.dated || m.le >= TODAY)).sort((a, b) => rang(a).localeCompare(rang(b)));
  if (!M.some(m => m.code === CODE)) { const r = S.DEM.find(d => d.ty === 'report' && ['envoyer', 'attente'].includes(d.st) && (d.codes || []).some(c => M.some(m => m.code === c))); if (r) choisir(r.codes.find(c => M.some(m => m.code === c))); else CODE = ''; }
  const m = M.find(x => x.code === CODE);
  $('#rep').innerHTML = `<label class="fld rps">Match à reporter<select id="repM"><option value="">Choisir un match…</option>${M.map(x => `<option value="${esc(x.code)}"${x.code === CODE ? ' selected' : ''}>${esc(`${x.dated ? fds(x.le) + ' ' + hm(x.t) : wkLabel(x.wk).big + ', non fixé'} · ${nomCourt(x.team)} ${x.home ? 'contre' : 'à'} ${x.opp}`)}</option>`).join('')}</select></label>
  ${m ? `<p class="rpt">${chip(m.k, m.team, nomCourt(m.team))} ${ha(m)} <span>${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b>, ${m.dated ? fds(m.le) + ' à ' + hm(m.t) : 'week-end du ' + esc(wkLabel(m.wk).big) + ', pas encore fixé'}</span></p>${resultat(m)}` : '<p class="empty">Choisis un match : le site croise les matchs du club, les entraîneurs, les congés et le Palais des Sports, et classe les week-ends du meilleur au moins bon.</p>'}`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-pv],[data-rep],[data-rtout]'); if (!t) return;
  if (t.dataset.rep) { choisir(t.dataset.rep); VUE = 'report'; if (location.hash !== '#planification') location.hash = '#planification'; else window.scrollTo(0, 0); }
  else if (t.dataset.pv) VUE = t.dataset.pv;
  else TOUT = !TOUT;
  reports();
});
document.addEventListener('change', e => {
  if (e.target.id === 'repM') { choisir(e.target.value); reports(); $('#repM').focus(); }
  const w = e.target.dataset && e.target.dataset.coch; if (!w) return;
  if (e.target.checked) COCH.add(w); else COCH.delete(w);
  const m = S.UP.find(x => x.code === CODE), txt = mailDe(m, lignes(m)), b = $('#repCop'); // la liste reste en place : le focus ne bouge pas
  $('#repMail').textContent = txt; b.dataset.copy = txt; b.textContent = 'Copier le mail'; b.disabled = !COCH.size;
});
