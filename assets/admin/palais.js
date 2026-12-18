import { sty, nomCourt, aContacter, CONTRAINTES, nice, PLAGES, shade, esc, add, monOf, wkOf, wkLabel, dow, fds, hm, fh, pictoSvg } from '../model.js';
import { $, TODAY, S, atJ, mins, pretOf, couvre } from './core.js';

const AVEC = Object.entries(CONTRAINTES.filter(c => c.type === 'eviter').reduce((o, c) => ((o[c.avec] = o[c.avec] || []).push(c), o), {}));
// Niveau d'un créneau proposé : lb = libre (anneau vide), sv = à surveiller (point plein, « ! »), sc = aucun créneau (point rouge, « × »)
const dot = lv => `<i class="sgd ${lv}" aria-hidden="true">${{ sv: '!', sc: '×' }[lv] || ''}</i>`;
const NIV = { lb: 'Libre', sv: 'À surveiller', sc: 'Aucun créneau' };
const BULLE = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M2.5 3h11v7h-6l-3 2.5V10h-2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const niveau = m => { const x = S.AN.sug[m.code]; return x ? (x.sv ? 'sv' : 'lb') : 'sc'; };
const compteurs = todo => { const n = { lb: 0, sv: 0, sc: 0 }; todo.forEach(m => n[niveau(m)]++);
  return `<span class="sgs">${[['lb', 'sans contrainte'], ['sv', 'à surveiller'], ['sc', 'sans créneau']].filter(([k]) => n[k]).map(([k, t]) => `<span class="sgc ${k}">${dot(k)}${n[k]} ${t}</span>`).join('')}</span>`; };
// Tableau des matchs à conclure : libres d'abord, puis à surveiller, puis sans créneau ; la colonne coach n'apparaît que s'il y en a un à consulter (matchs à surveiller seulement)
const tableau = todo => { const ordre = { lb: 0, sv: 1, sc: 2 }, L = [...todo].sort((a, b) => ordre[niveau(a)] - ordre[niveau(b)] || (S.AN.sug[a.code] ? S.AN.sug[a.code].d + S.AN.sug[a.code].t : '').localeCompare(S.AN.sug[b.code] ? S.AN.sug[b.code].d + S.AN.sug[b.code].t : ''));
  const coach = m => niveau(m) === 'sv' && aContacter(m) ? `<span class="sgk" title="${esc(aContacter(m))}">${BULLE} coach à consulter</span>` : '', avec = L.some(m => coach(m));
  return `<div class="sgw"><table class="sgt"><thead><tr><th>Statut</th><th>Match</th><th>Créneau proposé</th><th>Motif</th>${avec ? '<th>Coach</th>' : ''}</tr></thead><tbody>${L.map(m => { const lv = niveau(m), s = S.AN.sug[m.code];
    return `<tr class="${lv}"><td><span class="sgp ${lv}">${dot(lv)}${NIV[lv]}</span></td><td><b>${esc(nomCourt(m.team))}</b> contre ${esc(m.opp)}</td><td>${s ? '<b>' + fds(s.d) + ' à ' + hm(s.t) + '</b>' : '—'}</td><td>${s ? esc(s.note || '—') : 'aucun créneau libre ce week-end'}</td>${avec ? '<td>' + coach(m) + '</td>' : ''}</tr>`; }).join('')}</tbody></table></div>`; };
// Couleur d'équipe des hachures « horaire inconnu » (même teinte que ses blocs sur la frise)
const catDe = team => /^N2/.test(team) ? 'N2' : /^Seniors/.test(team) ? 'SEN' : (String(team).match(/^U\d+/) || ['AUT'])[0];
const hachure = team => { const k = (S.UP.find(m => m.team === team) || {}).k || catDe(team); return shade(k, team)[0]; };
export function palais() {
  const ind = new Set(S.IND.filter(i => !i.de).map(i => i.d)), cur = wkOf(TODAY), J = S.UP.filter(m => atJ(m) && m.dated && m.le >= TODAY);
  const wks = [...new Set([...S.UP.filter(m => m.pds && (m.dated ? m.le >= TODAY : true)).map(m => m.wk), ...S.IND.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...S.PRETS.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...J.map(m => m.wk)])].filter(k => k >= cur).sort();
  const blk = (s, e, m, p, span, extra = '') => { const l = Math.max(0, (s - p[0]) / span * 100), w = Math.max(2, (Math.min(e, p[1]) - Math.max(s, p[0])) / span * 100), sh = shade(m.k, m.team);
    const tn = nomCourt(m.team), who = (m.home ? '' : 'à ') + m.opp;
    const lv = m.sug ? (m.sv ? 'sv' : 'lb') : '';
    return `<span class="blk ${extra}${lv ? ' ' + lv : ''}${m.home ? '' : ' ext'}" style="--l:${l}%;--w:${w}%;${sty(sh)}" title="${esc(hm(s) + ' ' + m.team + (m.home ? ' contre ' : ' à ') + m.opp + (lv ? ' (' + NIV[lv].toLowerCase() + ')' : ''))}"><b>${lv ? dot(lv) : ''}${esc(tn)}</b> <span class="bt">${esc(hm(s))}</span><span class="bo">${m.sug ? 'proposé · ' : ''}${esc(who)}</span>${m.home ? '' : `<i class="xb" title="Extérieur">${pictoSvg(false, 13)}</i>`}</span>`; };
  // une couleur pastel par salle (le Palais garde l'orangé) ; rayures de même largeur partout
  const SALLES = { Juilliottes: '#a16207' }, AUTRES = ['#8b5cf6', '#14b8a6']; // ni bleu (information), ni vert (validation), ni rouge ou rose (équipes), ni gris-bleu (extérieur)
  const salleC = n => SALLES[n] || AUTRES[[...n].reduce((h, c) => h + c.charCodeAt(0), 0) % AUTRES.length]; // couleur stable pour une salle donnée
  const pastel = c => `color-mix(in srgb, ${c} 28%, var(--soft))`;
  const frame = d => { const p0 = PLAGES[dow(d)] || [18 * 60, 22 * 60 + 30], p = [p0[0], dow(d) === 6 ? 23 * 60 : p0[1]]; let ticks = ''; for (let h = Math.ceil(p[0] / 60) * 60; h < p[1]; h += 60) ticks += `<span class="tick" style="--l:${(h - p[0]) / (p[1] - p[0]) * 100}%"><i>${h / 60}h</i></span>`; return { p0, p, span: p[1] - p[0], ticks }; };
  // une journée = un bloc : axe des heures commun en haut, puis les frises (Palais, Juilliottes, matchs des coachs) collées
  const lane = d => { const { p, span } = frame(d), ax = []; for (let h = Math.ceil(p[0] / 60) * 60; h < p[1]; h += 60) ax.push(`<i style="--l:${(h - p[0]) / span * 100}%">${h / 60}h</i>`);
    return `<div class="dayb"><div class="dayh"><b>${fds(d)}</b><div class="axis">${ax.join('')}</div></div><div class="dbox">${lane0(d)}</div></div>`; };
  const lane0 = d => {
    const { p0, p, span, ticks } = frame(d), lb = fh(p0[0]) + '-' + fh(p0[1]);
    const pds = ind.has(d) ? `<div class="lane"><b><span class="d0">${fds(d)}</span><span class="sl">Palais des Sports</span><small>${lb}</small></b><div class="track off"><span class="off-l">Indisponible : ${esc((S.IND.find(i => i.d === d) || {}).m)}</span></div></div>`
      : `<div class="lane"><b><span class="d0">${fds(d)}</span><span class="sl">Palais des Sports</span><small>${lb}${S.IND.some(i => i.d === d && i.de) ? '<br>indispo. ' + S.IND.filter(i => i.d === d && i.de).map(i => i.de.replace(':00', 'h') + (i.a ? '-' + i.a.replace(':00', 'h') : '+')).join(', ') : ''}</small></b><div class="track">${S.IND.filter(i => i.d === d && i.de).map(i => { const a0 = mins(i.de), a1 = i.a ? mins(i.a) : p[1]; return `<span class="hors" style="--l:${Math.max(0, (a0 - p[0]) / span * 100)}%;--w:${Math.max(1, (Math.min(a1, p[1]) - Math.max(a0, p[0])) / span * 100)}%" title="Indisponible : ${esc(i.m)}"></span>`; }).join('')}${ticks}${(S.AN.booked[d] || []).map(([s, e, m]) => blk(s, e, m, p, span, (m.sug ? 'sug' : '') + (S.AN.clash.has(m.code) && !m.sug ? ' clash' : ''))).join('')}</div></div>`;
    // matchs des équipes dont un entraîneur joue (ex. R1 pour le coach des U13 · 1) : le créneau et la marge de trajet, en hachuré
    const oth = AVEC.flatMap(([team, cs]) => S.UP.filter(o => o.team === team && o.dated && o.le === d && !o.pds).map(o => [o, cs])).map(([o, cs]) => {
      const c = cs[0], whole = c.avantExt == null && !o.home, a0 = whole ? p[0] : o.t - (c.avantExt ?? c.avant), a1 = whole ? p[1] : o.t + o.dur + (c.apresExt ?? c.apres);
      const vc = salleC(nice(o.ville || o.salle || '?')), sh0 = shade(o.k, o.team), z = `<span class="hors" style="--hc:${pastel(vc)};--tc:${sh0[1] === '#fff' ? sh0[0] : '#a3121b'};--l:${Math.max(0, (a0 - p[0]) / span * 100)}%;--w:${Math.max(1, (Math.min(a1, p[1]) - Math.max(a0, p[0])) / span * 100)}%" title="${esc('Entraîneur indisponible : ' + c.raison)}"></span>`;
      return `<div class="lane sub co"><b style="background:color-mix(in srgb, ${vc} 10%, var(--bg))"><span class="d0">${fds(d)}</span><span class="sl">${esc(o.team)}</span><small>${o.home ? 'domicile' : 'à ' + esc(nice(o.ville || o.salle || '?'))} · coach ${esc(cs.map(x => nomCourt(x.team)).join(', '))}</small></b><div class="track">${z}${ticks}${o.t < p[1] ? blk(o.t, o.t + o.dur, o, p, span) : ''}</div></div>`; }).join('');
    // équipes dont l'entraîneur doit être libre et dont l'horaire est encore inconnu (calendrier non publié, match pas fixé) : toute la journée est à surveiller
    const incs = Object.values(S.AN.sug).filter(x => x && x.d === d && x.inc && x.inc.length);
    const inconnu = [...new Set(incs.flatMap(x => x.inc))].map(av => `<div class="lane sub co"><b><span class="d0">${fds(d)}</span><span class="sl">${esc(nomCourt(av))}</span><small>horaire inconnu · coach ${esc([...new Set(incs.filter(x => x.inc.includes(av)).map(x => nomCourt(x.team)))].join(', '))}</small></b><div class="track"><span class="hors unk" style="--hc:${hachure(av)}" title="Horaire du match inconnu"></span>${ticks}<span class="unkl">match pas encore programmé : il peut tomber à tout moment</span></div></div>`).join('');
    const pr = pretOf(d), jm = J.filter(m => m.le === d);
    if (!pr && !jm.length) return pds + oth + inconnu;
    const a0 = pr ? mins(pr.de) : p[1], a1 = pr && pr.a ? mins(pr.a) : p[1];
    const jc = pastel(salleC('Juilliottes')), hors = `<span class="hors" style="--hc:${jc};--w:${Math.max(0, (a0 - p[0]) / span * 100)}%"></span>` + (a1 < p[1] ? `<span class="hors fin" style="--hc:${jc};--l:${(a1 - p[0]) / span * 100}%"></span>` : '');
    const sub = pr ? 'prêté ' + (pr.a ? 'de ' + pr.de.replace(':00', 'h') + ' à ' + pr.a.replace(':00', 'h') : 'dès ' + pr.de.replace(':00', 'h')) : 'non prêté';
    return pds + `<div class="lane sub"><b><span class="d0">${fds(d)}</span><span class="sl">Gymnase des Juilliottes</span><small>${sub}</small></b><div class="track">${hors}${ticks}${jm.map(m => blk(m.t, m.t + m.dur, m, p, span, couvre(m) ? '' : 'clash')).join('')}</div></div>` + oth + inconnu;
  };
  $('#pds').innerHTML = wks.length ? wks.map(k => { const sat = add(monOf(k), 5), todo = S.AN.A.todo.filter(m => m.wk === k);
    const L = wkLabel(k);
    const wd = [...new Set(S.UP.filter(m => m.wk === k && m.dated && m.home && m.le !== sat && m.le !== add(sat, 1)).map(m => m.le))].sort(); // match à domicile en semaine (rare)
    return `<div class="week" style="margin-top:26px"><h2>${L.big}<small>${L.small}</small>${compteurs(todo)}</h2>${wd.map(lane).join('')}${lane(sat)}${lane(add(sat, 1))}
    ${todo.length ? tableau(todo) : ''}</div>`; }).join('') : '<p class="empty">Aucun match à domicile à venir.</p>';
}
