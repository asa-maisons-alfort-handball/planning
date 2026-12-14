import { sty, CONTRAINTES, nice, PLAGES, shade, esc, add, monOf, wkOf, wkLabel, dow, fds, hm, fh } from '../model.js';
import { $, TODAY, S, atJ, mins, pretOf, couvre } from './core.js';

const AVEC = Object.entries(CONTRAINTES.filter(c => c.type === 'eviter').reduce((o, c) => ((o[c.avec] = o[c.avec] || []).push(c), o), {}));
export function palais() {
  const ind = new Set(S.IND.filter(i => !i.de).map(i => i.d)), cur = wkOf(TODAY), J = S.UP.filter(m => atJ(m) && m.dated && m.le >= TODAY);
  const wks = [...new Set([...S.UP.filter(m => m.pds && (m.dated ? m.le >= TODAY : true)).map(m => m.wk), ...S.IND.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...S.PRETS.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...J.map(m => m.wk)])].filter(k => k >= cur).sort();
  const blk = (s, e, m, p, span, extra = '') => { const l = Math.max(0, (s - p[0]) / span * 100), w = Math.max(2, (Math.min(e, p[1]) - Math.max(s, p[0])) / span * 100), sh = shade(m.k, m.team);
    const tn = m.team.replace(' · équipe ', ' éq.').replace(' ans', '').replace(' (Entente)', ''), who = (m.home ? '' : 'à ') + m.opp;
    return `<span class="blk ${extra}${m.home ? '' : ' ext'}" style="left:${l}%;width:${w}%;${sty(sh)}" title="${esc(hm(s) + ' ' + m.team + (m.home ? ' contre ' : ' à ') + m.opp)}"><b>${esc(tn)}</b> <span class="bt">${esc(hm(s))}</span><span class="bo">${m.sug ? 'proposé · ' : ''}${esc(who)}</span>${m.home ? '' : '<i class="xb">EXT</i>'}</span>`; };
  // une couleur pastel par salle (le Palais garde l'orangé) ; rayures de même largeur partout
  const SALLES = { Juilliottes: '#3b82f6' }, AUTRES = ['#8b5cf6', '#10b981', '#ec4899', '#14b8a6', '#a16207', '#6366f1'];
  const salleC = n => SALLES[n] || AUTRES[[...n].reduce((h, c) => h + c.charCodeAt(0), 0) % AUTRES.length]; // couleur stable pour une salle donnée
  const pastel = c => `color-mix(in srgb, ${c} 28%, var(--soft))`;
  const frame = d => { const p0 = PLAGES[dow(d)] || [18 * 60, 22 * 60 + 30], p = [p0[0], dow(d) === 6 ? 23 * 60 : p0[1]]; let ticks = ''; for (let h = Math.ceil(p[0] / 60) * 60; h < p[1]; h += 60) ticks += `<span class="tick" style="left:${(h - p[0]) / (p[1] - p[0]) * 100}%"><i>${h / 60}h</i></span>`; return { p0, p, span: p[1] - p[0], ticks }; };
  // une journée = un bloc : axe des heures commun en haut, puis les frises (Palais, Juilliottes, matchs des coachs) collées
  const lane = d => { const { p, span } = frame(d), ax = []; for (let h = Math.ceil(p[0] / 60) * 60; h < p[1]; h += 60) ax.push(`<i style="left:${(h - p[0]) / span * 100}%">${h / 60}h</i>`);
    return `<div class="dayb"><div class="dayh"><b>${fds(d)}</b><div class="axis">${ax.join('')}</div></div><div class="dbox">${lane0(d)}</div></div>`; };
  const lane0 = d => {
    const { p0, p, span, ticks } = frame(d), lb = fh(p0[0]) + '-' + fh(p0[1]);
    const pds = ind.has(d) ? `<div class="lane"><b><span class="d0">${fds(d)}</span><span class="sl">Palais des Sports</span><small>${lb}</small></b><div class="track off"><span class="off-l">Indisponible : ${esc((S.IND.find(i => i.d === d) || {}).m)}</span></div></div>`
      : `<div class="lane"><b><span class="d0">${fds(d)}</span><span class="sl">Palais des Sports</span><small>${lb}${S.IND.some(i => i.d === d && i.de) ? '<br>indispo. ' + S.IND.filter(i => i.d === d && i.de).map(i => i.de.replace(':00', 'h') + (i.a ? '-' + i.a.replace(':00', 'h') : '+')).join(', ') : ''}</small></b><div class="track">${S.IND.filter(i => i.d === d && i.de).map(i => { const a0 = mins(i.de), a1 = i.a ? mins(i.a) : p[1]; return `<span class="hors" style="left:${Math.max(0, (a0 - p[0]) / span * 100)}%;width:${Math.max(1, (Math.min(a1, p[1]) - Math.max(a0, p[0])) / span * 100)}%" title="Indisponible : ${esc(i.m)}"></span>`; }).join('')}${ticks}${(S.AN.booked[d] || []).map(([s, e, m]) => blk(s, e, m, p, span, (m.sug ? 'sug' : '') + (S.AN.clash.has(m.code) && !m.sug ? ' clash' : ''))).join('')}</div></div>`;
    // matchs des équipes dont un entraîneur joue (ex. R1 pour le coach des U13 éq. 1) : le créneau et la marge de trajet, en hachuré
    const oth = AVEC.flatMap(([team, cs]) => S.UP.filter(o => o.team === team && o.dated && o.le === d && !o.pds).map(o => [o, cs])).map(([o, cs]) => {
      const c = cs[0], whole = c.avantExt == null && !o.home, a0 = whole ? p[0] : o.t - (c.avantExt ?? c.avant), a1 = whole ? p[1] : o.t + o.dur + (c.apresExt ?? c.apres);
      const vc = salleC(nice(o.ville || o.salle || '?')), sh0 = shade(o.k, o.team), z = `<span class="hors" style="--hc:${pastel(vc)};--tc:${sh0[1] === '#fff' ? sh0[0] : '#a3121b'};left:${Math.max(0, (a0 - p[0]) / span * 100)}%;width:${Math.max(1, (Math.min(a1, p[1]) - Math.max(a0, p[0])) / span * 100)}%" title="${esc('Entraîneur indisponible : ' + c.raison)}"></span>`;
      return `<div class="lane sub co"><b style="background:color-mix(in srgb, ${vc} 10%, var(--bg))"><span class="d0">${fds(d)}</span><span class="sl">${esc(o.team)}</span><small>${o.home ? 'domicile' : 'à ' + esc(nice(o.ville || o.salle || '?'))} · coach ${esc(cs.map(x => x.team.replace(' · équipe ', ' éq.')).join(', '))}</small></b><div class="track">${z}${ticks}${o.t < p[1] ? blk(o.t, o.t + o.dur, o, p, span) : ''}</div></div>`; }).join('');
    const pr = pretOf(d), jm = J.filter(m => m.le === d);
    if (!pr && !jm.length) return pds + oth;
    const a0 = pr ? mins(pr.de) : p[1], a1 = pr && pr.a ? mins(pr.a) : p[1];
    const jc = pastel(salleC('Juilliottes')), hors = `<span class="hors" style="--hc:${jc};left:0;width:${Math.max(0, (a0 - p[0]) / span * 100)}%"></span>` + (a1 < p[1] ? `<span class="hors" style="--hc:${jc};left:${(a1 - p[0]) / span * 100}%;right:0"></span>` : '');
    const sub = pr ? 'prêté ' + (pr.a ? 'de ' + pr.de.replace(':00', 'h') + ' à ' + pr.a.replace(':00', 'h') : 'dès ' + pr.de.replace(':00', 'h')) : 'non prêté';
    return pds + `<div class="lane sub"><b><span class="d0">${fds(d)}</span><span class="sl">Gymnase des Juilliottes</span><small>${sub}</small></b><div class="track">${hors}${ticks}${jm.map(m => blk(m.t, m.t + m.dur, m, p, span, couvre(m) ? '' : 'clash')).join('')}</div></div>` + oth;
  };
  $('#pds').innerHTML = wks.length ? wks.map(k => { const sat = add(monOf(k), 5), todo = S.AN.A.todo.filter(m => m.wk === k);
    const L = wkLabel(k);
    const wd = [...new Set(S.UP.filter(m => m.wk === k && m.dated && m.home && m.le !== sat && m.le !== add(sat, 1)).map(m => m.le))].sort(); // match à domicile en semaine (rare)
    return `<div class="week" style="margin-top:26px"><h2>${L.big}<small>${L.small}</small></h2>${wd.map(lane).join('')}${lane(sat)}${lane(add(sat, 1))}
    ${todo.length ? `<ul class="sugl">${todo.map(m => { const s = S.AN.sug[m.code]; return `<li>${esc(m.team)} contre ${esc(m.opp)} : ${s ? 'proposé <b>' + fds(s.d) + ' à ' + hm(s.t) + '</b>' + (s.note ? ' (' + esc(s.note) + ')' : '') : '<b>aucun créneau libre ce week-end</b>'}</li>`; }).join('')}</ul>` : ''}</div>`; }).join('') : '<p class="empty">Aucun match à domicile à venir.</p>';
}
