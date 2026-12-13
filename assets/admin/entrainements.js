import { esc, JOURS, hh } from '../model.js';
import { chip } from '../ui.js';
import { $, S } from './core.js';

// Grille des entraînements de la saison (data/entrainements.json) : jours, horaires, salles, entraîneurs (prénom et initiale)
export function entrainements() {
  const el = $('#entr'); if (!el) return;
  if (!S.ENT) { el.innerHTML = '<p class="empty">Calendrier des entraînements indisponible.</p>'; return; }
  const sl = S.ENT.salles, order = Object.keys(sl);
  const rows = S.ENT.equipes.map(e => { const kk = e.team && (/^N2/.test(e.team) ? 'N2' : /^Seniors/.test(e.team) ? 'SEN' : e.team.slice(0, 3));
    const lab = e.team ? chip(kk, e.team) : `<span class="tm" style="background:var(--soft);color:var(--ink)">${esc(e.label)}</span>`;
    const cells = [1, 2, 3, 4, 5, 6].map(j => `<td>${e.cr.filter(c => c.j === j).map(c => `<span class="trs s-${c.s}" title="${esc(sl[c.s])}${c.n ? ' · ' + esc(c.n) : ''}">${esc(hh(c.de) + '-' + hh(c.a))}${c.n ? '*' : ''}</span>`).join('')}</td>`).join('');
    return `<tr><th>${lab}<small>${esc(e.label)}</small></th>${cells}<td class="co">${esc(e.coachs.join(', ') || '')}</td></tr>`; }).join('');
  el.innerHTML = `<div class="trw"><table class="trt"><thead><tr><th></th>${JOURS.slice(1, 7).map(j => `<th>${j.replace('.', '')}</th>`).join('')}<th>Entraîneurs</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="trl">${order.map(c => `<span class="trs s-${c}">${esc(sl[c])}</span>`).join('')}</div>
  <p class="note">Source : ${esc(S.ENT.source)}. Les matchs qui tombent sur un de ces créneaux (équipe, entraîneur ou Palais) apparaissent dans Conflits. * selon disponibilité.</p>`;
}
