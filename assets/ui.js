// Morceaux d'affichage communs au site public et à la page d'administration.
import { CATS, esc, shade, fds, hm, stOf, add, monOf, fd, wkOf } from './model.js';

const SV = p => `<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="${p}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
export const ICO = { h: SV('M2 8 8 2.5 14 8M3.5 7v6.5h9V7'), a: SV('M2 8h11M9 4l4 4-4 4'), ok: SV('M3 8.5l3.2 3L13 4.5') };

export const chip = (k, team) => { const s = shade(k, team); return `<span class="tm" style="background:${s[0]};color:${s[1]}">${esc(team)}</span>`; };
export const ha = m => m.home ? `<span class="ha h">${ICO.h}Domicile</span>` : `<span class="ha a">${ICO.a}Extérieur</span>`;
const salle = m => m.salle ? esc(m.salle) + (m.ville && !m.pds ? ' · ' + esc(m.ville) : '') : 'salle à venir';

export function rowHtml(m, past, clash) {
  const cl = !past && clash && clash.has(m.code);
  const s = cl ? 'clash' : stOf(m, past);
  const st = past ? `<span class="score">${esc(m.home ? m.scr : m.scv)} – ${esc(m.home ? m.scv : m.scr)}</span>`
    : cl ? '<span class="tag t-bad">Chevauchement</span>'
      : !m.dated ? (m.home ? '<span class="tag t-todo">À conclure</span>' : '<span class="tag t-wait">Attente adversaire</span>')
        : `<span class="tag t-ok">${ICO.ok}Conclu</span>`;
  const when = m.dated ? `${fds(m.le)}<small>${hm(m.t)}</small>` : `À fixer<small>sem. ${esc(m.wk.slice(5))}</small>`;
  const where = m.dated || m.home ? salle(m) : '';
  return `<div class="row ${m.home ? 'home' : 'away'} s-${s}"><div class="when">${when}</div><div class="hab">${ha(m)}</div><div class="tmw">${chip(m.k, m.team)}</div>
 <div class="vs">${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b><small>${esc(m.kind)} · ${esc(m.poule)}${where ? ' · ' + where : ''}</small></div><div class="st">${st}</div></div>`;
}

// Liste par semaine. up/past : rencontres déjà filtrées. ind : Map date -> motif.
export function weeksHtml(up, past, { TODAY, showPast, ind, clash }) {
  const cur = wkOf(TODAY), W = {};
  for (const m of up) { if (!showPast && m.dated && m.le < TODAY) continue; (W[m.wk] = W[m.wk] || { up: [], past: [] }).up.push(m); }
  if (showPast) for (const m of past) (W[m.wk] = W[m.wk] || { up: [], past: [] }).past.push(m);
  const ks = Object.keys(W).filter(k => k && (showPast || k >= cur)).sort();
  if (!ks.length) return '<p class="empty">Aucun match pour ce filtre.</p>';
  return ks.map(k => {
    const mon = monOf(k), sat = add(mon, 5), sun = add(mon, 6), w = W[k];
    const key = m => m.dated ? m.le + hm(m.t) : '9';
    const L = [...w.past.map(m => [m, 1]), ...w.up.filter(m => !w.past.some(p => p.code && p.code === m.code)).map(m => [m, 0])]
      .sort((a, b) => key(a[0]) < key(b[0]) ? -1 : key(a[0]) > key(b[0]) ? 1 : 0);
    const c = { todo: 0, wait: 0, done: 0 }; for (const [m, p] of L) if (!p) c[stOf(m, 0)]++;
    const bad = [sat, sun].filter(d => ind.has(d));
    return `<div class="week"><h2>Semaine ${+k.slice(5)}<small>${fd(sat)} et ${fd(sun)}${k === cur ? ' · cette semaine' : ''}</small>${c.done ? `<span class="wc ok">${c.done} conclu${c.done > 1 ? 's' : ''}</span>` : ''}${c.todo ? `<span class="wc td">${c.todo} à conclure</span>` : ''}${c.wait ? `<span class="wc wt">${c.wait} en attente</span>` : ''}</h2>
  ${bad.length ? `<p class="warn">Palais des Sports indisponible ${bad.map(fd).join(' et ')} : ${esc(ind.get(bad[0]))}</p>` : ''}
  ${L.map(([m, p]) => rowHtml(m, p, clash)).join('')}</div>`;
  }).join('');
}

export function legendHtml(up) {
  const cs = Object.keys(CATS).filter(k => k !== 'AUT' && up.some(m => m.k === k));
  return `<span>${ha({ home: true })} à domicile</span><span>${ha({ home: false })} à l'extérieur</span>`
    + cs.map(k => { const tn = [...new Set(up.filter(m => m.k === k).map(m => m.team))].sort();
      return `<span><b>${CATS[k][0]}</b>${tn.map(t => `<i class="sw" style="background:${shade(k, t)[0]}" title="${esc(t)}"></i>`).join('')}</span>`; }).join('')
    + `<span>équipe 1 la plus foncée</span><span><i class="sw o"></i>conclu</span><span><i class="sw t"></i>à conclure</span><span><i class="sw w"></i>attente adversaire</span>`;
}
