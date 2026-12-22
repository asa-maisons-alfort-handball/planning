import { analyse, sty, nomCourt, catEquipe, aContacter, limiteSaisie, CONTRAINTES, nice, PLAGES, shade, esc, add, monOf, wkOf, wkLabel, dow, fds, fdl, hm, fh, maj, pictoSvg, rangCreneau } from '../model.js';
import { chip } from '../ui.js';
import { $, TODAY, S, atJ, mins, pretOf, couvre, saveSettings } from './core.js';
import { ligneGesthand } from './alertes.js';
import { jourMois } from './messages.js';

/* ---------- Planification : un week-end à la fois ----------
   Sur ordinateur, un match proposé se glisse à la souris vers un autre horaire : c'est un essai, gardé dans la page (ESS) et jamais enregistré.
   Les autres propositions se recalent autour. « Noter comme décidé » l'enregistre comme le bouton « Décidé » d'À conclure. */
let SEM = null, SEL = null, ESS = []; // semaine affichée, code du match choisi, essais [{ code, le, h, essai }]
let AE = null;                        // analyse avec les essais
const AVEC = Object.entries(CONTRAINTES.filter(c => c.type === 'eviter').reduce((o, c) => ((o[c.avec] = o[c.avec] || []).push(c), o), {}));

// Niveau d'un match à conclure : lb = libre (anneau vide), sv = à surveiller (« ! »), imp = essai hors règles (« × »), sc = aucun créneau (« × »), dc = décidé
const NIV = { dc: 'Décidé', lb: 'Libre', sv: 'À surveiller', imp: 'Impossible', sc: 'Aucun créneau' };
const dot = lv => `<i class="sgd ${lv}" aria-hidden="true">${{ sv: '!', sc: '×', imp: '×', dc: '✓' }[lv] || ''}</i>`;
const nivSug = s => !s ? 'sc' : s.non && s.non.length ? 'imp' : s.pin && !s.essai ? 'dc' : s.sv ? 'sv' : 'lb';
const niveau = m => nivSug(AE.sug[m.code]);
const pastille = lv => `<span class="sgp ${lv}">${dot(lv)}${NIV[lv]}</span>`;
const BULLE = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M2.5 3h11v7h-6l-3 2.5V10h-2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const FL = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const coach = m => niveau(m) === 'sv' && aContacter(m) ? `<span class="sgk" title="${esc(aContacter(m))}">${BULLE} coach à consulter</span>` : '';
const compteurs = todo => { const n = {}; todo.forEach(m => { const k = niveau(m); n[k] = (n[k] || 0) + 1; });
  return [['dc', 'décidé'], ['lb', 'sans contrainte'], ['sv', 'à surveiller'], ['imp', 'impossible'], ['sc', 'sans créneau']].filter(([k]) => n[k]).map(([k, t]) => n[k] + ' ' + t + (n[k] > 1 && (k === 'dc' || k === 'imp') ? 's' : '')).join(' · ') || 'rien à conclure'; };
const quand = m => rangCreneau(AE.sug[m.code]);
// motif : seulement les points à lever d'abord, sinon l'explication du créneau
const tableau = todo => { const ordre = { imp: 0, lb: 1, sv: 2, sc: 3, dc: 4 }, L = [...todo].sort((a, b) => ordre[niveau(a)] - ordre[niveau(b)] || quand(a).localeCompare(quand(b))), avec = L.some(coach);
  return `<div class="sgw"><table class="sgt"><thead><tr><th>Statut</th><th>Match</th><th>Créneau</th><th>Motif</th>${avec ? '<th>Coach</th>' : ''}</tr></thead><tbody>${L.map(m => { const lv = niveau(m), s = AE.sug[m.code];
    return `<tr class="${lv}"><td>${pastille(lv)}</td><td><button type="button" class="pll" data-sel="${esc(m.code)}"><b>${esc(nomCourt(m.team))}</b> contre ${esc(m.opp)}</button></td><td>${s ? '<b>' + fds(s.d) + ' à ' + hm(s.t) + '</b>' + (s.essai ? ' (essai)' : '') : '—'}</td><td>${s ? esc(s.note || '—') : 'aucun créneau libre ce week-end'}</td>${avec ? '<td>' + coach(m) + '</td>' : ''}</tr>`; }).join('')}</tbody></table></div>`; };

/* ---------- Frises ---------- */
// Couleur d'équipe des hachures « horaire inconnu » (même teinte que ses blocs sur la frise)
const hachure = team => { const k = (S.UP.find(m => m.team === team) || {}).k || catEquipe(team); return shade(k, team)[0]; };
// une couleur pastel par salle ; ni bleu (information), ni vert (validation), ni rouge ou rose (équipes), ni gris-bleu (extérieur)
const SALLES = { Juilliottes: '#a16207' }, AUTRES = ['#8b5cf6', '#14b8a6'];
const salleC = n => SALLES[n] || AUTRES[[...n].reduce((h, c) => h + c.charCodeAt(0), 0) % AUTRES.length]; // couleur stable pour une salle donnée
const pastel = c => `color-mix(in srgb, ${c} 28%, var(--soft))`;
const indJour = d => S.IND.find(i => i.d === d && !i.de);
const heures = i => i.de.replace(':00', 'h') + (i.a ? '-' + i.a.replace(':00', 'h') : ' et après');
// Fenêtre d'heures affichée : le samedi commence à 13h, sauf si quelque chose a lieu plus tôt
function fenetre(d) {
  const p0 = PLAGES[dow(d)] || [18 * 60, 22 * 60 + 30], fin = dow(d) === 6 ? 23 * 60 : p0[1];
  const debuts = [...(AE.booked[d] || []).map(b => b[0]), ...S.UP.filter(m => atJ(m) && m.dated && m.le === d).map(m => m.t), ...(pretOf(d) ? [mins(pretOf(d).de)] : []),
    ...AVEC.flatMap(([team, cs]) => S.UP.filter(o => o.team === team && o.dated && o.le === d && !(cs[0].avantExt == null && !o.home)).map(o => o.t - (o.pds ? cs[0].avant : cs[0].avantExt ?? cs[0].avant)))];
  const deb = Math.max(0, Math.min(dow(d) === 6 ? 13 * 60 : p0[0], ...debuts.map(t => Math.floor(t / 60) * 60)));
  return { p0, p: [deb, fin], span: fin - deb };
}
const pos = (t, f) => (t - f.p[0]) / f.span * 100;
const larg = (a, b, f) => Math.max(1, (Math.min(b, f.p[1]) - Math.max(a, f.p[0])) / f.span * 100);
const traits = f => { let h = ''; for (let t = Math.ceil(f.p[0] / 60) * 60; t < f.p[1]; t += 60) h += `<span class="tick" style="--l:${pos(t, f)}%"></span>`; return h; };
const axe = f => { let h = ''; for (let t = Math.ceil(f.p[0] / 60) * 60; t <= f.p[1]; t += 60) h += `<i style="--l:${pos(t, f)}%">${t / 60}h</i>`; return `<div class="axis" aria-hidden="true">${h}</div>`; };
function bloc(a, b, m, f, extra = '') {
  const s = m.sug ? AE.sug[m.code] : null, lv = s ? nivSug(s) : '', mot = s ? (s.essai ? 'essai' : s.pin ? 'décidé' : 'proposé') : '';
  const st = `--l:${Math.max(0, pos(a, f))}%;--w:${Math.max(2, larg(a, b, f))}%;${sty(shade(m.k, m.team))}`, glisse = !!s;
  const dit = `${m.team} ${m.home ? 'contre' : 'à'} ${m.opp}, ${hm(a)}${mot ? ', ' + mot + (lv === 'dc' ? '' : ' (' + NIV[lv].toLowerCase() + ')') : ''}`;
  return `<button type="button" class="blk ${extra}${s ? ' sug ' + lv + (s.essai ? ' essai' : '') : ''}${m.home ? '' : ' ext'}${SEL === m.code ? ' on' : ''}" data-sel="${esc(m.code)}"${glisse ? ` data-gl="${esc(m.code)}"` : ''} style="${st}" title="${esc(dit)}" aria-label="${esc(dit)}"><b>${lv ? dot(lv) : ''}${esc(nomCourt(m.team, { seniors: false }))}</b><span class="bt">${esc(hm(a))}</span><span class="bo">${m.home ? '' : 'à '}${esc(m.opp)}</span>${m.home ? '' : `<i class="xb" title="Extérieur">${pictoSvg(false, 13)}</i>`}</button>`;
}
// Frises secondaires : Juilliottes, matchs des équipes où jouent des entraîneurs, équipes dont l'horaire est inconnu
const sous = (titre, detail, dedans, cl = '') => `<p class="plc"><b>${titre}</b>${detail ? ' · ' + detail : ''}</p><div class="track pls ${cl}">${dedans}</div>`;
function secondaires(d, f) {
  const out = [], pr = pretOf(d), jm = S.UP.filter(m => atJ(m) && m.dated && m.le === d);
  if (pr || jm.length) {
    const a0 = pr ? mins(pr.de) : f.p[1], a1 = pr && pr.a ? mins(pr.a) : f.p[1], c = pastel(salleC('Juilliottes'));
    const hors = (a0 > f.p[0] ? `<span class="hors" style="--hc:${c};--w:${larg(f.p[0], a0, f)}%"></span>` : '') + (a1 < f.p[1] ? `<span class="hors fin" style="--hc:${c};--l:${pos(a1, f)}%"></span>` : '');
    out.push(sous('Gymnase des Juilliottes', pr ? 'prêté ' + (pr.a ? 'de ' + pr.de.replace(':00', 'h') + ' à ' + pr.a.replace(':00', 'h') : 'dès ' + pr.de.replace(':00', 'h')) : 'non prêté', hors + traits(f) + jm.map(m => bloc(m.t, m.t + m.dur, m, f, couvre(m) ? '' : 'clash')).join('')));
  }
  for (const [team, cs] of AVEC) for (const o of S.UP.filter(x => x.team === team && x.dated && x.le === d && !x.pds)) {
    const c = cs[0], whole = c.avantExt == null && !o.home, a0 = whole ? f.p[0] : o.t - (c.avantExt ?? c.avant), a1 = whole ? f.p[1] : o.t + o.dur + (c.apresExt ?? c.apres), sh = shade(o.k, o.team), ou = nice(o.ville || o.salle || '?');
    out.push(sous(esc(o.team), (o.home ? 'domicile, ' : 'à ') + esc(ou) + ' · entraîneur des ' + esc(cs.map(x => nomCourt(x.team)).join(', ')),
      `<span class="hors" style="--tc:${sh[1] === '#fff' ? sh[0] : '#a3121b'};--l:${Math.max(0, pos(a0, f))}%;--w:${larg(a0, a1, f)}%" title="${esc('Entraîneur indisponible : ' + c.raison)}"></span>${traits(f)}${o.t < f.p[1] ? bloc(o.t, o.t + o.dur, o, f) : ''}`, 'plco'));
  }
  const incs = Object.values(AE.sug).filter(x => x && x.d === d && x.inc && x.inc.length);
  for (const av of new Set(incs.flatMap(x => x.inc))) out.push(sous(esc(nomCourt(av)), 'horaire inconnu · entraîneur des ' + esc([...new Set(incs.filter(x => x.inc.includes(av)).map(x => nomCourt(x.team)))].join(', ')),
    `<span class="hors unk" style="--hc:${hachure(av)}" title="Horaire du match inconnu"></span>${traits(f)}<span class="unkl">match pas encore programmé : il peut tomber à tout moment</span>`, 'plco'));
  return out.join('');
}
function journee(d) {
  const f = fenetre(d), i = indJour(d), part = S.IND.filter(x => x.d === d && x.de), L = AE.booked[d] || [];
  const zones = part.map(x => { const a = mins(x.de), b = x.a ? mins(x.a) : f.p[1]; return `<span class="hors" style="--l:${Math.max(0, pos(a, f))}%;--w:${larg(a, b, f)}%" title="Indisponible : ${esc(x.m)}"></span>`; }).join('');
  const palaisF = i ? `<div class="track plp off"><span class="off-l">Indisponible : ${esc(i.m)}</span></div>`
    : `<div class="track plp"${d >= TODAY ? ` data-jour="${d}" data-p0="${f.p[0]}" data-span="${f.span}"` : ''}>${zones}${traits(f)}${L.map(([a, b, m]) => bloc(a, b, m, f, AE.clash.has(m.code) && !m.sug ? 'clash' : '')).join('')}</div>`;
  // téléphone : une liste au lieu de la frise
  const jm = S.UP.filter(m => atJ(m) && m.dated && m.le === d).map(m => [m.t, m.t + m.dur, m]);
  const liste = [...L, ...jm].sort((x, y) => x[0] - y[0]).map(([a, b, m]) => { const s = m.sug ? AE.sug[m.code] : null, lv = s ? nivSug(s) : '';
    return `<li><button type="button" class="plr ${s ? 'sug ' + lv : ''}${SEL === m.code ? ' on' : ''}" data-sel="${esc(m.code)}"${s ? '' : ` style="${sty(shade(m.k, m.team))}"`}><span class="plh">${hm(a)}</span><span><b>${esc(nomCourt(m.team, { seniors: false }))}</b> contre ${esc(m.opp)}${atJ(m) ? ' · Juilliottes' : ''}</span><small>${fh(b - a)}</small></button></li>`; }).join('');
  return `<div class="plj"><h3>${esc(maj(fdl(d)))} · Palais des Sports<small>${fh(f.p0[0])}-${fh(f.p0[1])}${part.length ? ' · indisponible ' + part.map(heures).join(', ') : ''}</small></h3>
   <div class="plf">${axe(f)}${palaisF}${secondaires(d, f)}</div>
   <div class="plm">${i ? `<p class="note">Indisponible : ${esc(i.m)}</p>` : ''}${liste ? `<ul>${liste}</ul>` : i ? '' : '<p class="note">Aucun match.</p>'}</div></div>`;
}

/* ---------- Match choisi ---------- */
const decide = code => S.DEC.find(x => x.code === code);
function panneau(m) {
  if (!m) return '';
  const tete = (etat, quoi, avert) => `<div class="pnh">${chip(m.k, m.team, nomCourt(m.team))}${etat}<small>${esc(m.code)}</small></div><h3>${m.home ? 'contre' : 'à'} ${esc(m.opp)}</h3><p class="pnq${avert ? ' avert' : ''}">${quoi}</p>`;
  const rep = m.ext ? '' : `<button class="btn" type="button" data-rep="${esc(m.code)}">Trouver une date de report</button>`;
  if (m.dated) return tete('<span class="ixt ixr">Fixé</span>', fds(m.le) + ' à ' + hm(m.t), false) + `<p class="note">${m.ext ? 'Match programmé par un autre club.' : 'Match déjà fixé dans Gesthand : il ne se déplace pas ici.'}</p><div class="pnb">${rep}</div>`;
  const s = AE.sug[m.code], lv = niveau(m), l = limiteSaisie(m, S.LIM), ess = s && s.essai, dc = decide(m.code);
  const points = s && s.pin ? [...s.non, ...AE.verifier(m, s.d, s.t).sv] : [];
  const dit = p => esc(maj(p)).replace(/ ([:;])/g, '\u00a0$1');
  const motif = points.length > 1 ? `<ul class="pnl">${points.map(p => `<li>${dit(p)}</li>`).join('')}</ul>` : `<p>${dit(points[0] || (s ? s.note || 'Aucune contrainte connue : on peut conclure.' : 'Aucun créneau libre au Palais des Sports ce week-end-là.'))}</p>`;
  const autres = AE.autres(m).map(c => `<button class="cp" type="button" data-ess="${esc(m.code)}" data-le="${c.d}" data-h="${hm(c.t)}"${c.sv.length ? ` title="${esc('À surveiller : ' + c.sv.join(' ; '))}"` : ''}>${esc(maj(fds(c.d).slice(0, 4)))} ${hm(c.t)}</button>`).join('');
  return tete(pastille(lv), s ? maj(fds(s.d)) + ' à ' + hm(s.t) + (ess ? ' (essai)' : '') : 'Pas de créneau', lv !== 'lb' && lv !== 'dc') + motif + (coach(m) ? `<p>${coach(m)}</p>` : '')
    + (autres ? `<div class="pna"><p>Autres créneaux possibles</p><div>${autres}</div></div>` : '')
    + `<div class="pnb">${s ? `<button class="btn pri" type="button" data-copy="${esc(ligneGesthand(m, { le: s.d, h: hm(s.t) }))}">Copier pour Gesthand</button>` : ''}
     ${s && (ess || !dc) ? `<button class="btn" type="button" data-plok="${esc(m.code)}">Noter comme décidé</button>` : ''}
     ${ess ? `<button class="btn" type="button" data-plno="${esc(m.code)}">Annuler l'essai</button>` : dc ? `<button class="btn" type="button" data-decno="${esc(m.code)}">Oublier la décision</button>` : ''}
     ${s && lv !== 'imp' ? '' : rep}</div>
    <p class="pnd${l.d < add(TODAY, 8) ? ' avert' : ''}">À conclure avant le ${jourMois(l.d)}${l.estimee ? ' (estimé)' : ''}</p>`;
}

/* ---------- Affichage ---------- */
const semaines = () => { const J = S.UP.filter(m => atJ(m) && m.dated && m.le >= TODAY), cur = wkOf(TODAY);
  return [...new Set([...S.UP.filter(m => m.pds && (m.dated ? m.le >= TODAY : true)).map(m => m.wk), ...S.IND.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...S.PRETS.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...J.map(m => m.wk), ...Object.values(AE.sug).filter(Boolean).map(s => wkOf(s.d))])].filter(k => k >= cur).sort(); };
const AIDE = 'Glisse un match proposé pour essayer un autre horaire : les règles sont revérifiées et les autres propositions se recalent. Rien n\'est enregistré tant que tu ne cliques pas sur «\u00a0Noter comme décidé\u00a0».';
const AIDE_TEL = 'Touche un match proposé pour voir le détail et essayer un autre créneau. Rien n\'est enregistré tant que tu ne touches pas «\u00a0Noter comme décidé\u00a0».';
export function palais() {
  // un essai disparaît quand le match est fixé dans Gesthand ou quand ce créneau vient d'être noté comme décidé
  ESS = ESS.filter(e => S.UP.some(m => m.code === e.code && !m.dated) && !S.DEC.some(x => x.code === e.code && x.le === e.le && x.h === e.h));
  AE = ESS.length ? analyse(S.UP, S.IND, TODAY, S.ENT, [...S.DEC.filter(x => !ESS.some(e => e.code === x.code)), ...ESS]) : S.AN;
  const W = semaines(), todoDe = k => AE.A.todo.filter(m => m.wk === k);
  if (!W.length) { $('#pds').innerHTML = '<p class="empty">Aucun match à domicile à venir.</p>'; return; }
  if (!W.includes(SEM)) SEM = W.find(k => todoDe(k).length) || W[0];
  const sat = add(monOf(SEM), 5), dim = add(sat, 1), todo = todoDe(SEM), i = W.indexOf(SEM);
  // jours de semaine avec un match à domicile ou un créneau décidé (rare)
  const sem = [...new Set([...S.UP.filter(m => m.wk === SEM && m.dated && m.home).map(m => m.le), ...Object.values(AE.sug).filter(s => s && wkOf(s.d) === SEM).map(s => s.d)])].filter(d => d !== sat && d !== dim).sort();
  const jours = [...sem, sat, dim], visibles = [...todo, ...S.UP.filter(m => m.dated && jours.includes(m.le) && (m.home || AVEC.some(([t]) => t === m.team))), ...jours.flatMap(d => (AE.booked[d] || []).map(b => S.UP.find(m => m.code === b[2].code)))];
  if (!visibles.some(m => m && m.code === SEL)) SEL = (todo.find(m => ['sv', 'imp'].includes(niveau(m))) || todo[0] || visibles[0] || {}).code || null;
  const sans = todo.filter(m => !AE.sug[m.code]), L = wkLabel(SEM), choisi = S.UP.find(m => m.code === SEL), bons = ESS.filter(e => !AE.sug[e.code].non.length);
  const nav = (k, lab, d) => `<button class="btn" type="button" data-sem="${k || ''}" aria-label="${lab}"${k ? '' : ' disabled'}>${FL(d)}</button>`;
  const reste = W.filter(k => todoDe(k).length);
  $('#pds').innerHTML = `<div class="pln">${nav(W[i - 1], 'Week-end précédent', 'M15 5l-7 7 7 7')}<div><h2>${esc(L.big)}</h2><p>${esc(L.small)} · ${compteurs(todo)}</p></div>${nav(W[i + 1], 'Week-end suivant', 'M9 5l7 7-7 7')}</div>
  ${reste.length ? `<div class="plw" role="group" aria-label="Week-ends à conclure"><span>À conclure</span>${reste.map(k => `<button type="button" data-sem="${k}" aria-pressed="${k === SEM}">${esc(wkLabel(k).big)}<b>${todoDe(k).length}</b></button>`).join('')}</div>` : ''}
  ${ESS.length ? `<div class="ccb"><div><b>${ESS.length} horaire${ESS.length > 1 ? 's' : ''} à l'essai</b><span>${ESS.map(e => { const m = S.UP.find(x => x.code === e.code); return esc(nomCourt(m.team) + ' ' + fds(e.le) + ' ' + e.h); }).join(' · ')}</span></div>${bons.length > 1 ? `<button class="btn pri" type="button" data-plok="*">Noter les ${bons.length} comme décidés</button>` : ''}<button class="btn" type="button" data-plno="*">Tout annuler</button></div>` : ''}
  <div class="plg"><div class="plz">${jours.map(journee).join('')}
   ${sans.length ? `<div class="pla"><b>Sans créneau ce week-end</b>${sans.map(m => `<button type="button" class="plq${SEL === m.code ? ' on' : ''}" data-sel="${esc(m.code)}" data-gl="${esc(m.code)}">${dot('sc')}<b>${esc(nomCourt(m.team))}</b> contre ${esc(m.opp)}</button>`).join('')}</div>` : ''}
   <div class="plk"><span><i class="fx"></i>Fixé</span><span><i class="blk sug lb"></i>Proposé, libre</span><span><i class="blk sug sv"></i>Proposé, à surveiller</span><span><i class="blk sug essai"></i>Essai</span><span><i class="blk sug dc"></i>Décidé</span></div>
   ${todo.length ? `<p class="plinfo" id="plInfo" role="status"><span class="pls1">${AIDE}</span><span class="pls2">${AIDE_TEL}</span></p>` : ''}</div>
   ${choisi ? `<aside class="pnl0" id="plPan" aria-label="Match choisi">${panneau(choisi)}</aside>` : ''}</div>
  ${todo.length ? tableau(todo) : ''}`;
}

/* ---------- Actions ---------- */
const essayer = (code, le, h) => { ESS = ESS.filter(e => e.code !== code); const s = S.AN.sug[code]; if (!(s && s.d === le && hm(s.t) === h && s.pin)) ESS.push({ code, le, h, essai: true }); SEL = code; palais(); };
const rendreFocus = code => { const b = document.querySelector('#pds .plf [data-sel="' + CSS.escape(code) + '"]'); if (b) b.focus({ preventScroll: true }); };
let apresGlisse = false; // le clic qui suit un glisser-déposer ne compte pas
document.addEventListener('click', async e => {
  if (apresGlisse) { apresGlisse = false; if (e.target.closest('#pds')) return; }
  const t = e.target.closest('#pds [data-sem],#pds [data-sel],#pds [data-ess],#pds [data-plok],#pds [data-plno]'); if (!t) return;
  const x = t.dataset;
  if (x.sem !== undefined) { if (!x.sem) return; SEM = x.sem; SEL = null; palais(); }
  else if (x.ess) essayer(x.ess, x.le, x.h);
  else if (x.sel) { SEL = x.sel; palais(); rendreFocus(SEL); if (matchMedia('(max-width:1249px)').matches) $('#plPan').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  else if (x.plno) { ESS = x.plno === '*' ? [] : ESS.filter(k => k.code !== x.plno); palais(); }
  else if (x.plok) {
    const codes = x.plok === '*' ? ESS.filter(k => !AE.sug[k.code].non.length).map(k => k.code) : [x.plok];
    const neufs = codes.map(code => ({ code, le: AE.sug[code].d, h: hm(AE.sug[code].t), at: TODAY }));
    saveSettings({ DEC: S.DEC.filter(k => !codes.includes(k.code)).concat(neufs) }, neufs.length > 1 ? 'Créneaux décidés' : 'Créneau décidé', (neufs.length > 1 ? neufs.length + ' créneaux notés. Il reste à les' : 'Créneau noté. Il reste à le') + ' saisir dans Gesthand ; le prochain import vérifiera la saisie.');
  }
});
// Clavier, sur un match proposé : flèches gauche et droite = un quart d'heure, haut et bas = l'autre jour
document.addEventListener('keydown', e => {
  const b = e.target.closest && e.target.closest('#pds .plf [data-gl]'), s = b && AE.sug[b.dataset.gl]; if (!s) return;
  const pas = { ArrowLeft: -15, ArrowRight: 15 }[e.key], jour = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!pas && !jour) return;
  e.preventDefault();
  const J = [...document.querySelectorAll('#pds [data-jour]')], k = J.findIndex(z => z.dataset.jour === s.d), z = J[k + (jour || 0)]; if (!z) return;
  const t = Math.min(Math.max(s.t + (pas || 0), +z.dataset.p0), +z.dataset.p0 + +z.dataset.span - s.dur), code = b.dataset.gl;
  essayer(code, z.dataset.jour, hm(t)); rendreFocus(code);
});

/* ---------- Glisser-déposer, à la souris seulement ---------- */
let G = null;
const lacher = () => { if (!G) return; document.body.classList.remove('glisse'); G = null; };
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('#pds [data-gl]'); apresGlisse = false;
  if (!b || e.pointerType !== 'mouse' || e.button || innerWidth < 700) return;
  const m = S.UP.find(x => x.code === b.dataset.gl), s = AE.sug[m.code], r = b.getBoundingClientRect();
  G = { m, b, x: e.clientX, y: e.clientY, dx: s ? e.clientX - r.left : 20, dur: s ? s.dur : m.dur, actif: false, but: null };
});
document.addEventListener('pointermove', e => {
  if (!G) return;
  if (!G.actif) {
    if (Math.hypot(e.clientX - G.x, e.clientY - G.y) < 5) return;
    G.actif = true; document.body.classList.add('glisse');
    if (!G.b.classList.contains('blk')) { const n = document.createElement('div'); n.className = 'blk sug'; n.innerHTML = `<b>${esc(nomCourt(G.m.team))}</b><span class="bt"></span>`; G.b = n; }
    // zones vertes : tous les horaires que les règles autorisent pour ce match
    for (const z of document.querySelectorAll('#pds [data-jour]')) {
      const p0 = +z.dataset.p0, span = +z.dataset.span, ok = []; for (let t = p0; t <= p0 + span - G.m.dur; t += 15) if (!AE.verifier(G.m, z.dataset.jour, t).non.length) { const d = ok[ok.length - 1]; if (d && d[1] === t - 15) d[1] = t; else ok.push([t, t]); }
      z.insertAdjacentHTML('afterbegin', ok.map(([a, b]) => `<span class="plv" style="--l:${(a - p0) / span * 100}%;--w:${(b + G.m.dur - a) / span * 100}%"></span>`).join(''));
    }
  }
  e.preventDefault();
  const z = [...document.querySelectorAll('#pds [data-jour]')].find(k => { const r = k.getBoundingClientRect(); return e.clientY >= r.top - 14 && e.clientY <= r.bottom + 14 && e.clientX > r.left - 60 && e.clientX < r.right + 60; });
  G.b.classList.toggle('dehors', !z); const info = $('#plInfo');
  if (!z) { G.but = null; if (info) info.textContent = 'Dépose le match sur une journée du Palais des Sports.'; return; }
  const r = z.getBoundingClientRect(), p0 = +z.dataset.p0, span = +z.dataset.span;
  const t = Math.min(Math.max(Math.round((p0 + (e.clientX - G.dx - r.left) / r.width * span) / 15) * 15, p0), p0 + span - G.dur), v = AE.verifier(G.m, z.dataset.jour, t);
  if (G.b.parentElement !== z) z.append(G.b);
  G.b.style.setProperty('--l', (t - p0) / span * 100 + '%'); G.b.style.setProperty('--w', G.dur / span * 100 + '%');
  G.b.classList.add('vol'); G.b.classList.toggle('imp', v.non.length > 0); G.b.classList.toggle('sv', !v.non.length && v.sv.length > 0);
  const pt = G.b.querySelector('.sgd'), lv = v.non.length ? 'imp' : v.sv.length ? 'sv' : 'lb'; if (pt) pt.outerHTML = dot(lv);
  G.b.querySelector('.bt').textContent = hm(t); G.but = { d: z.dataset.jour, h: hm(t) };
  if (info) info.textContent = `${nomCourt(G.m.team)}, ${fds(z.dataset.jour)} à ${hm(t)} : ` + (v.non.length ? 'impossible, ' + v.non.join(' ; ') : v.sv.length ? 'à surveiller, ' + v.sv.join(' ; ') : 'possible, aucune contrainte connue') + '.';
});
document.addEventListener('pointerup', () => { if (!G) return; const { actif, but, m } = G; lacher(); if (!actif) return; apresGlisse = true; setTimeout(() => { apresGlisse = false; }, 0); if (but) essayer(m.code, but.d, but.h); else palais(); });
const annuler = () => { if (G && G.actif) { lacher(); palais(); } else G = null; };
document.addEventListener('pointercancel', annuler);
document.addEventListener('keydown', e => { if (e.key === 'Escape') annuler(); });
