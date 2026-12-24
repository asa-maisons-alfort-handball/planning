import { CONGES, esc, fd, hm, nomCourt, rang, wkLabel } from '../model.js';
import { $, TODAY, S, app } from './core.js';
import { demDe } from './demandes.js';
import { bloc, section, vide, signal, ligneMatch, ficheHtml, btn, montrerFiche, fermerPanneau } from './socle.js';
import { nb } from './changements.js';
import { datesReport, possible, mailReport } from './report.js';

/* ---------- Planification, volet « Date de report » (calculs dans report.js) ----------
   Week-ends classés à gauche, mail au club adverse à droite ; sur téléphone, le mail s'ouvre dans le panneau du bas. */
let VUE = 'semaine', CODE = '', TOUT = false, COCH = new Set(); // volet affiché, match à reporter, liste complète, week-ends cochés pour le mail
const VUS = 6;
export const volet = () => VUE;
const lignes = m => datesReport(m, { UP: S.UP, AN: S.AN, ENT: S.ENT, conges: CONGES, today: TODAY });
const choisir = code => { CODE = code; TOUT = false; const m = S.UP.find(x => x.code === code); COCH = new Set(m ? lignes(m).filter(possible).slice(0, 2).map(x => x.wk) : []); };
const match = () => S.UP.find(x => x.code === CODE);
const coches = (m, L = lignes(m)) => L.filter(x => COCH.has(x.wk));

// « équipe, coach et congés libres » : seulement ce qui l'est ; le reste est dit dans le signal
const CRIT = [['equipe', 'équipe'], ['coach', 'coach'], ['conge', 'congés'], ['palais', 'Palais']];
export function libre(x) {
  const l = CRIT.filter(([k]) => x[k] === 'ok').map(([, t]) => t); if (!l.length) return '';
  return (l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l[0]) + (l.length > 1 || l[0] === 'congés' ? ' libres' : ' libre');
}
const ligneWe = (x, mieux) => `<label class="a-cw"><input type="checkbox" data-coch="${x.wk}"${COCH.has(x.wk) ? ' checked' : ''}><span class="a-cd"><b>${esc(x.big)}</b>${x.creneau ? ` <span>${esc(fd(x.creneau.d).split(' ')[0])} ${hm(x.creneau.t)}</span>` : ''}</span>`
  + `<span class="a-ce">${mieux ? '<span class="a-cons">Conseillé</span>' : ''}</span><small>${libre(x)}</small>${x.notes.length ? signal(possible(x) ? 'verif' : 'urgent', [x.meme ? 'même week-end' : '', ...x.notes].filter(Boolean).join(' ; ')) : x.meme ? signal('info', 'même week-end') : ''}</label>`;

// démarche à ne pas oublier, sous le mail
const RAPPEL = m => m.k === 'N2' ? 'À moins de 60 jours du match : report à faire valider par la COC fédérale.' : 'Autre semaine : envoyer un justificatif à la COC.';
function mail(m) {
  const L = coches(m), n = L.length, d = demDe(m.code), txt = mailReport(m, L);
  $('#rpF').innerHTML = ficheHtml({ titre: 'Proposer au club adverse', etat: signal('info', (n ? nb(n, 'week-end') + (n > 1 ? ' cochés' : ' coché') : 'Aucun week-end coché') + ', COC en copie'),
    corps: `<pre class="a-mail" id="repMail" tabindex="0" aria-label="Texte du mail">${esc(txt)}</pre><p>${RAPPEL(m)}</p>`,
    boutons: [{ t: 'Copier le mail', attr: `id="repCop" data-copy="${esc(txt)}"${n ? '' : ' disabled'}` }, d ? { t: 'Voir la démarche en cours', href: '#demarches', attr: `data-aller="d:${esc(d.id)}"` } : { t: 'Noter dans Démarches', attr: `data-suivre="${esc(m.code)}" data-ty="report"` }] });
  const b = $('#rpEcr'); b.textContent = 'Écrire au club adverse' + (n ? ` (${nb(n, 'date')})` : ''); b.disabled = !n;
}
export function reports() {
  document.querySelectorAll('#plSel [data-pv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pv === VUE)));
  $('#pds').hidden = VUE !== 'semaine'; $('#rep').hidden = VUE !== 'report'; app.etat(); if (VUE !== 'report') return;
  // matchs programmables : pas ceux d'un autre club (R1), ni ceux déjà commencés
  const M = S.UP.filter(m => !m.ext && (!m.dated || m.le >= TODAY)).sort((a, b) => rang(a).localeCompare(rang(b)));
  if (!M.some(m => m.code === CODE)) { const r = S.DEM.find(d => d.ty === 'report' && ['envoyer', 'attente'].includes(d.st) && (d.codes || []).some(c => M.some(m => m.code === c))); if (r) choisir(r.codes.find(c => M.some(m => m.code === c))); else CODE = ''; }
  const m = M.find(x => x.code === CODE), opt = x => `${nomCourt(x.team, { seniors: false })} ${x.home ? 'contre' : 'à'} ${x.opp} · ${x.dated ? fd(x.le) + ' · ' + hm(x.t) : wkLabel(x.wk).big + ', non fixé'}`;
  $('#rpM').innerHTML = `<div class="a-choix"><label>Match<select id="repM"><option value="">Choisir un match…</option>${M.map(x => `<option value="${esc(x.code)}"${x.code === CODE ? ' selected' : ''}>${esc(opt(x))}</option>`).join('')}</select></label>${m ? `<div class="a-recap">${ligneMatch(m, {}).replace(/^<button[^>]*>|<\/button>$/g, '')}</div>` : ''}</div>`;
  const L = m ? lignes(m) : [];
  $('#rpF').classList.toggle('a-sans', !L.length); $('#rpN').textContent = '';
  if (!L.length) { $('#rpF').innerHTML = ''; $('#rpL').innerHTML = vide(m ? 'Plus aucun week-end avant la fin de la saison.' : 'Choisis un match pour voir les week-ends possibles.'); return; }
  const mieux = L.find(possible), vus = TOUT ? L : L.slice(0, VUS);
  $('#rpL').innerHTML = section('Week-ends possibles', bloc(vus.map(x => ligneWe(x, x === mieux)).join('') + (L.length > VUS ? `<div class="a-suite">${btn({ t: TOUT ? 'N\'afficher que les meilleurs' : 'Voir les ' + (L.length - VUS) + ' autres week-ends', attr: 'data-rtout="1"' })}</div>` : '')))
    + '<button type="button" class="btn pri a-ecrire" id="rpEcr"></button>';
  $('#rpN').textContent = `Le site ne connaît pas le calendrier${m.home ? '' : ' ni la salle'} du club adverse. Seuls les week-ends sont étudiés.`;
  mail(m);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-pv],[data-rep],[data-rtout],#rpEcr'); if (!t) return;
  if (t.id === 'rpEcr') { montrerFiche($('#rpF'), 'Proposer au club adverse'); return; }
  if (t.dataset.rep) { choisir(t.dataset.rep); VUE = 'report'; fermerPanneau(); if (location.hash !== '#planification') location.hash = '#planification'; else window.scrollTo(0, 0); }
  else if (t.dataset.pv) VUE = t.dataset.pv;
  else TOUT = !TOUT;
  reports();
  if (t.dataset.rtout) $('#rpL [data-rtout]')?.focus({ preventScroll: true });
});
document.addEventListener('change', e => {
  if (e.target.id === 'repM') { choisir(e.target.value); reports(); $('#repM').focus(); }
  const w = e.target.dataset && e.target.dataset.coch; if (!w) return;
  if (e.target.checked) COCH.add(w); else COCH.delete(w);
  mail(match()); // la liste reste en place : le focus ne bouge pas
});
