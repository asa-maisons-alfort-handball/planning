import { analyse, sty, nomCourt, catEquipe, limiteSaisie, CONTRAINTES, nice, PLAGES, shade, esc, add, monOf, wkOf, wkLabel, dow, fd, fdl, hm, maj, rangCreneau } from '../model.js';
import { $, TODAY, S, app, atJ, mins, pretOf, couvre, saveSettings } from './core.js';
import { ligneMatch, signal, section, bloc, vide, ficheHtml, btn } from './socle.js';
import { duo } from './duo.js';
import { nb } from './changements.js';
import { conclure, ligneGesthand, competition, decide, creneauDe, coach, copierLignes } from './conclure.js';
import { prochaineLimite } from './lundi.js';
import { jourMois } from './messages.js';

/* ---------- Planification : un week-end à la fois ----------
   Ordinateur (1280 px et plus) : frise horizontale, un match proposé se glisse à la souris. Tablette et téléphone : week-end à la verticale, « Autres créneaux » dans la fiche.
   Un horaire glissé ou choisi est un essai, gardé dans la page (ESS) et jamais enregistré ; les autres propositions se recalent autour. « Décidé » l'enregistre comme dans À conclure. */
const ecran = duo('pl', 'Match');
let SEM = null, ESS = [], TOUS = false; // semaine affichée, essais [{ code, le, h, essai }], « Noter les N comme décidés » attend sa confirmation
let AE = null;                          // analyse avec les essais
const grand = matchMedia('(min-width:1280px)');
export const essais = () => ESS.length;
const AVEC = Object.entries(CONTRAINTES.filter(c => c.type === 'eviter').reduce((o, c) => ((o[c.avec] = o[c.avec] || []).push(c), o), {}));
const analyser = L => L.length ? analyse(S.UP, S.IND, TODAY, S.ENT, [...S.DEC.filter(x => !L.some(e => e.code === x.code)), ...L]) : S.AN;
const essaiDe = m => ESS.find(e => e.code === m.code);
const creneau = m => creneauDe(AE.sug[m.code]);
const impossible = s => !!(s && s.non && s.non.length);

/* ---------- blocs de la frise ---------- */
// Match à conclure : contour encre (rien à vérifier), orange (à vérifier), pointillés (essai), vert (décidé), rouge (impossible). Match fixé : couleur de l'équipe.
const etatBloc = s => s.essai ? impossible(s) ? 'a-essai a-imp' : 'a-essai' : impossible(s) ? 'a-imp' : s.pin ? 'a-dec' : s.sv ? 'a-sv' : '';
const DIT = s => s.essai ? impossible(s) ? 'à l\'essai, impossible' : 'à l\'essai' : impossible(s) ? 'impossible' : s.pin ? 'décidé' : s.sv ? 'proposé, à vérifier' : 'proposé';
const court = m => nomCourt(m.team, { seniors: false });
function pave(a, b, m, f, clash = false) {
  const s = m.sug ? AE.sug[m.code] : null, dit = `${nomCourt(m.team)} ${m.home ? 'contre' : 'à'} ${m.opp}, ${hm(a)}${s ? ', ' + DIT(s) : ''}`;
  return `<button type="button" class="a-pv ${s ? 'a-pro ' + etatBloc(s) : ''}${clash ? ' a-clash' : ''}" data-k="${esc(m.code)}"${s ? ` data-gl="${esc(m.code)}"` : ''} style="${pos(a, b, f)}${s ? '' : ';' + sty(shade(m.k, m.team))}" title="${esc(dit)}" aria-label="${esc(dit)}"><b>${esc(court(m))}</b> <span class="a-ph">${esc(hm(a))}</span></button>`;
}
const pos = (a, b, f) => { const x = Math.max(a, f.deb), y = Math.min(b, f.fin); return `--d:${(x - f.deb) / f.span * 100}%;--l:${Math.max(1, (y - x) / f.span * 100)}%`; };
const fenetre = (deb, fin) => ({ deb, fin, span: fin - deb });
const pas = (f, r) => { let h = ''; for (let t = Math.ceil(f.deb / 60) * 60; t <= f.fin; t += 60) h += r(t); return h; };
const traits = f => pas(f, t => t > f.deb && t < f.fin ? `<i class="a-tr" style="${pos(t, t, f)}"></i>` : '');
const axe = f => `<div class="a-axe" aria-hidden="true">${pas(f, t => `<span${t === f.deb ? ' class="a-un"' : t === f.fin ? ' class="a-der"' : ''} style="${pos(t, t, f)}">${t / 60}h</span>`)}</div>`;
const zone = (a, b, f, { c = '', txt = '', cl = '' } = {}) => `<span class="a-zn ${cl}" style="${pos(a, b, f)}${c ? ';--c:' + c : ''}">${txt ? `<span class="a-zt">${txt}</span>` : ''}</span>`;
// Couleur d'équipe des hachures (même teinte que ses blocs)
const teinte = team => shade((S.UP.find(m => m.team === team) || {}).k || catEquipe(team), team)[0];
const indJour = d => S.IND.find(i => i.d === d && !i.de);
const indPart = d => S.IND.filter(i => i.d === d && i.de);
const h_ = s => s.replace(':00', 'h');
const pretDit = p => p ? 'prêté ' + (p.a ? 'de ' + h_(p.de) + ' à ' + h_(p.a) : 'dès ' + h_(p.de)) : 'non prêté';
const auxJ = d => S.UP.filter(m => atJ(m) && m.dated && m.le === d);
// Heures où un entraîneur est pris par le match d'une autre équipe (N2, R1), ou bande entière si l'horaire de ce match est inconnu
function bandes(d, f) {
  const out = [];
  for (const [team, cs] of AVEC) for (const o of S.UP.filter(x => x.team === team && x.dated && x.le === d && !x.pds)) {
    const c = cs[0], tout = c.avantExt == null && !o.home;
    out.push({ a: tout ? f.deb : o.t - (c.avantExt ?? c.avant), b: tout ? f.fin : o.t + o.dur + (c.apresExt ?? c.apres), team, m: o, qui: cs.map(x => nomCourt(x.team)).join(', '), ou: (o.home ? 'à domicile' : 'à ' + nice(o.ville || o.salle || '?')) });
  }
  const incs = Object.values(AE.sug).filter(x => x && x.d === d && x.inc && x.inc.length);
  for (const av of new Set(incs.flatMap(x => x.inc))) out.push({ a: f.deb, b: f.fin, team: av, qui: [...new Set(incs.filter(x => x.inc.includes(av)).map(x => nomCourt(x.team)))].join(', ') });
  return out;
}
const debutAEviter = d => AVEC.flatMap(([team, cs]) => S.UP.filter(o => o.team === team && o.dated && o.le === d && !o.pds && !(cs[0].avantExt == null && !o.home)).map(o => o.t - (cs[0].avantExt ?? cs[0].avant)));
const paves = (d, f) => (AE.booked[d] || []).map(([a, b, m]) => pave(a, b, m, f, AE.clash.has(m.code) && !m.sug)).join('');
const fermetures = (d, f) => indJour(d) ? zone(f.deb, f.fin, f, { txt: 'Palais indisponible : ' + esc(indJour(d).m) }) : indPart(d).map(x => zone(mins(x.de), x.a ? mins(x.a) : f.fin, f, { txt: 'Indisponible' })).join('');

/* ---------- ordinateur : une frise par jour ---------- */
function frise(d) {
  const p = PLAGES[dow(d)] || [18 * 60, 22 * 60 + 30], sam = dow(d) === 6, pr = pretOf(d), J = auxJ(d);
  // le samedi commence à 13h, sauf si quelque chose a lieu plus tôt
  const debuts = [...(AE.booked[d] || []).map(b => b[0]), ...J.map(m => m.t), ...(pr ? [mins(pr.de)] : []), ...debutAEviter(d)];
  const f = fenetre(Math.max(0, Math.min(sam ? 13 * 60 : p[0], ...debuts.map(t => Math.floor(t / 60) * 60))), sam ? 23 * 60 : Math.ceil(p[1] / 60) * 60);
  const part = indPart(d), dit = part.map(x => `indisponible ${h_(x.de)}${x.a ? '-' + h_(x.a) : ' et après'} : ${x.m}`).join(' ; ');
  const jui = pr || J.length ? `<p class="a-jj">Juilliottes <small>${pretDit(pr)}</small></p><div class="a-fr">${pr ? (mins(pr.de) > f.deb ? zone(f.deb, mins(pr.de), f) : '') + (pr.a && mins(pr.a) < f.fin ? zone(mins(pr.a), f.fin, f) : '') : zone(f.deb, f.fin, f)}${traits(f)}${J.map(m => pave(m.t, m.t + m.dur, m, f, !couvre(m))).join('')}</div>` : '';
  const B = bandes(d, f).map(x => `<div class="a-bd">${zone(x.a, x.b, f, { c: teinte(x.team) })}${x.m
    ? `<button type="button" class="a-bt" data-k="${esc(x.m.code)}">${esc(court(x.m))} ${esc(x.ou)} à ${hm(x.m.t)}, l'entraîneur des ${esc(x.qui)} y joue</button>`
    : `<span class="a-bt">${esc(nomCourt(x.team, { seniors: false }))} : horaire inconnu, l'entraîneur des ${esc(x.qui)} y joue</span>`}</div>`).join('');
  return `<div class="a-jr"><h3>${esc(maj(fdl(d).replace(/ \S+$/, '')))}${dit ? ' ' + signal('verif', dit) : ''}</h3>${axe(f)}<div class="a-fr"${d >= TODAY && !indJour(d) ? ` data-jour="${d}" data-p0="${f.deb}" data-span="${f.span}"` : ''}>${traits(f)}${fermetures(d, f)}${paves(d, f)}</div>${jui}${B}</div>`;
}
const cle = (cl, t) => `<span><i class="a-pv ${cl}"></i>${t}</span>`;
const legende = L => { const E = L.map(m => AE.sug[m.code]).filter(Boolean).map(etatBloc), a = c => E.some(e => e.split(' ').includes(c));
  return `<div class="a-leg">${cle('a-fixe', 'Fixé')}${cle('a-pro', 'À conclure')}${cle('a-pro a-sv', 'À vérifier')}${a('a-essai') ? cle('a-pro a-essai', 'À l\'essai') : ''}${a('a-dec') ? cle('a-pro a-dec', 'Décidé') : ''}${a('a-imp') ? cle('a-pro a-imp', 'Impossible') : ''}</div>`; };
const AIDE = 'Glisse un match pour essayer un autre horaire.';

/* ---------- tablette et téléphone : le week-end à la verticale ---------- */
function vertical(sat, dim) {
  const J = [sat, dim], de = [], a = [];
  for (const d of J) for (const [x, y] of AE.booked[d] || []) { de.push(x); a.push(y); }
  for (const d of J) de.push(...debutAEviter(d));
  const f = fenetre(Math.max(0, Math.min(600, ...de.map(t => Math.floor(t / 60) * 60))), Math.max(1320, ...a.map(t => Math.ceil(t / 60) * 60)));
  const col = d => { const B = bandes(d, f), n = B.length;
    return `<div class="a-col" style="--n:${n}">${traits(f)}${fermetures(d, f)}${paves(d, f)}${B.map((x, i) => { const t = x.m ? `${esc(court(x.m))} ${esc(x.ou)}, ${hm(x.m.t)}` : `${esc(nomCourt(x.team, { seniors: false }))}, horaire inconnu`, dedans = `${zone(x.a, x.b, f, { c: teinte(x.team) })}<span class="a-bt">${t}</span>`;
      return x.m ? `<button type="button" class="a-bv" style="--i:${n - 1 - i}" data-k="${esc(x.m.code)}">${dedans}</button>` : `<div class="a-bv" style="--i:${n - 1 - i}">${dedans}</div>`; }).join('')}</div>`; };
  const jour = d => `<h3>${esc(maj(fd(d).replace(/ \S+$/, '')))}</h3>`;
  return `<div class="a-vert" style="--h:${f.span / 60}"><span></span>${jour(sat)}${jour(dim)}${axe(f)}${col(sat)}${col(dim)}</div>`;
}
// Ce que la vue verticale ne montre pas : indisponibilités à certaines heures, Juilliottes, matchs en semaine
const lm = m => ligneMatch(m, { attr: `data-k="${esc(m.code)}"`, sig: AE.clash.has(m.code) ? signal('urgent', 'Chevauchement') : atJ(m) && !couvre(m) ? signal('urgent', 'Créneau non prêté') : '' });
const info = t => `<p class="a-note">${esc(t)}</p>`;
function ailleurs(sem, sat, dim) {
  const ind = [sat, dim].flatMap(d => indPart(d).map(x => info(`${maj(fd(d))} : Palais indisponible ${x.a ? 'de ' + h_(x.de) + ' à ' + h_(x.a) : 'dès ' + h_(x.de)} (${x.m})`))).join('');
  const jui = [...sem, sat, dim].filter(d => pretOf(d) || auxJ(d).length).map(d => info(`${maj(fd(d))} : Juilliottes, ${pretDit(pretOf(d))}`) + auxJ(d).map(lm).join('')).join('');
  const s = S.UP.filter(m => m.dated && m.pds && sem.includes(m.le)).map(lm).join('');
  return ind + jui + s ? section('À savoir ce week-end', bloc(ind + jui + s)) : '';
}

/* ---------- fiches ---------- */
const { fiche, abandonner } = conclure(ecran, 'pl', {
  vue: m => { const e = essaiDe(m); return { an: AE, cr: creneau(m), prop: e ? creneauDe(analyser(ESS.filter(x => x !== e)).sug[m.code]) : null, alt: e, dc: !e && decide(m), essai: !!e }; },
  choisir: (c, le, h) => essayer(c, le, h),
  // après « Décidé » : le match suivant du week-end qui n'est pas encore décidé
  suivant: c => { const L = liste(SEM), i = L.findIndex(m => m.code === c), n = L.slice(i + 1).concat(L.slice(0, i)).find(m => !decide(m)); return n ? n.code : null; }
});
const fixe = m => ficheHtml({ m, etat: signal('info', m.ext ? 'Match programmé par un autre club.' : 'Match déjà fixé dans Gesthand.') + (atJ(m) ? '<br>Gymnase des Juilliottes' : ''), points: AE.clash.has(m.code) ? ['chevauche un autre match au Palais'] : [], pied: competition(m),
  boutons: m.ext ? [] : [{ t: 'Trouver une date', attr: `data-rep="${esc(m.code)}"` }], principal: false });
function sigDe(m) {
  const s = AE.sug[m.code];
  if (!s) return signal('urgent', 'Aucun créneau libre');
  if (impossible(s)) return signal('urgent', s.essai ? 'À l\'essai, impossible' : 'Plus possible');
  return s.essai ? signal('info', 'à l\'essai') : s.pin ? signal('fait', 'Décidé') : s.sv ? signal('verif', coach(m, s) ? 'Coach à consulter' : 'À vérifier') : '';
}

/* ---------- affichage ---------- */
const liste = k => AE.A.todo.filter(m => m.wk === k).sort((a, b) => rangCreneau(AE.sug[a.code]).localeCompare(rangCreneau(AE.sug[b.code])));
const semaines = () => { const J = S.UP.filter(m => atJ(m) && m.dated && m.le >= TODAY), cur = wkOf(TODAY);
  return [...new Set([...S.UP.filter(m => m.pds && (m.dated ? m.le >= TODAY : true)).map(m => m.wk), ...S.IND.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...S.PRETS.filter(i => i.d >= TODAY).map(i => wkOf(i.d)), ...J.map(m => m.wk), ...Object.values(AE.sug).filter(Boolean).map(s => wkOf(s.d))])].filter(k => k >= cur).sort(); };
const FL = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
// « 30-31 janvier », « 31 janvier - 1er février »
const titre = sat => { const a = jourMois(sat), b = jourMois(add(sat, 1)); return a.split(' ')[1] === b.split(' ')[1] ? a.split(' ')[0] + '-' + b : a + ' - ' + b; };
function nav(W, sat) {
  const i = W.indexOf(SEM), n = k => AE.A.todo.filter(m => m.wk === k).length, R = W.filter(n), ici = n(SEM);
  const fl = (k, lab, d) => `<button class="btn" type="button" data-sem="${k || ''}" aria-label="${lab}"${k ? '' : ' disabled'}>${FL(d)}</button>`;
  const av = fl(W[i - 1], 'Week-end précédent', 'M15 5l-7 7 7 7'), ap = fl(W[i + 1], 'Week-end suivant', 'M9 5l7 7-7 7');
  const opt = (k, t) => `<option value="${k}"${k === SEM ? ' selected' : ''}>${esc(wkLabel(k).big)} · ${t}</option>`;
  if (grand.matches) return `<div class="a-nav"><div>${av}<h2>${esc(titre(sat))}</h2>${ap}</div>${R.length ? `<label>Autres week-ends à conclure<select id="plS">${ici ? '' : '<option value="">Choisir…</option>'}${R.map(k => opt(k, n(k))).join('')}</select></label>` : ''}</div>`;
  return `<div class="a-nav">${av}<select id="plS" aria-label="Week-end">${W.filter(k => n(k) || k === SEM).map(k => opt(k, n(k) + ' à conclure')).join('')}</select>${ap}</div>`;
}
// Plusieurs essais, ou un essai sur un autre week-end : la liste et les actions groupées
function barreEssais() {
  const ici = ESS.filter(e => (S.UP.find(m => m.code === e.code) || {}).wk === SEM);
  if (!ESS.length || ESS.length === 1 && ici.length) return '';
  const B = ESS.filter(e => !AE.sug[e.code].non.length), bons = B.length;
  if (!bons) TOUS = false;
  const dit = e => `${court(S.UP.find(x => x.code === e.code))} ${fd(e.le)} à ${e.h}`;
  const quoi = bons > 1 ? 'Noter les ' + bons + ' comme décidés' : bons ? 'Noter ' + court(S.UP.find(m => m.code === B[0].code)) + ' comme décidé' : '';
  const b = TOUS ? [{ t: 'Confirmer', attr: 'data-plok="1"' }, { t: 'Annuler', attr: 'data-pltous="0"' }] : [...(bons ? [{ t: quoi, attr: 'data-pltous="1"' }] : []), { t: 'Tout annuler', attr: 'data-plno="*"' }];
  return `<div class="a-bloc a-ess"><p><b>${TOUS ? esc(bons > 1 ? 'Noter ces ' + bons + ' créneaux comme décidés ?' : 'Noter ce créneau comme décidé ?') : nb(ESS.length, 'horaire') + ' à l\'essai :'}</b> ${esc(TOUS ? B.map(dit).join(' · ') : ESS.map(dit).join(' · '))}</p><div class="a-bts a-paire">${b.map((x, i) => btn(x, !i && bons > 0)).join('')}</div></div>`;
}
export function palais() {
  // un essai disparaît quand le match est fixé dans Gesthand ou quand ce créneau vient d'être noté comme décidé
  ESS = ESS.filter(e => S.UP.some(m => m.code === e.code && !m.dated) && !S.DEC.some(x => x.code === e.code && x.le === e.le && x.h === e.h));
  AE = analyser(ESS);
  const W = semaines();
  if (!W.length) { $('#plN').innerHTML = ''; ecran.montrer(vide('Aucun match à domicile à venir.'), new Map()); app.etat(); return; }
  if (!W.includes(SEM)) SEM = W.find(k => liste(k).length) || W[0];
  const sat = add(monOf(SEM), 5), dim = add(sat, 1), todo = liste(SEM), F = new Map();
  // jours de semaine avec un match à domicile ou un créneau décidé (rare)
  const sem = [...new Set([...S.UP.filter(m => m.wk === SEM && m.dated && m.home).map(m => m.le), ...Object.values(AE.sug).filter(s => s && wkOf(s.d) === SEM).map(s => s.d)])].filter(d => d !== sat && d !== dim).sort(), jours = [...sem, sat, dim];
  // tout match visible a sa fiche : à conclure ici, placé sur un de ces jours, ou match de l'équipe d'un entraîneur
  for (const m of [...todo, ...jours.flatMap(d => (AE.booked[d] || []).map(b => S.UP.find(m => m.code === b[2].code))), ...S.UP.filter(m => m.dated && jours.includes(m.le) && (m.home || AVEC.some(([t]) => t === m.team)))]) F.set(m.code, () => m.dated ? fixe(m) : fiche(m));
  const lignes = todo.filter(creneau).map(m => ligneGesthand(m, creneau(m))), p = prochaineLimite(S.AN.A.todo, S.LIM, S.DEC);
  const quand = p && todo.some(m => limiteSaisie(m, S.LIM).d === p.d) ? 'Maintenant' : 'Plus tard';
  const L = todo.length ? section(quand, bloc(todo.map(m => ligneMatch(m, { creneau: creneau(m), sig: sigDe(m), attr: `data-k="${esc(m.code)}"${AE.sug[m.code] ? '' : ` data-gl="${esc(m.code)}"`}` })).join('')), copierLignes(lignes)) : section('À conclure', vide('Rien à conclure ce week-end.', true));
  const vue = grand.matches ? `<div class="a-bloc a-frise">${jours.map(frise).join('')}${legende(todo)}${todo.length ? `<p class="a-aide" id="plInfo" role="status">${AIDE}</p>` : ''}</div>` : `<div class="a-bloc a-week">${vertical(sat, dim)}</div>`;
  $('#plN').innerHTML = nav(W, sat) + barreEssais();
  ecran.montrer(vue + (grand.matches ? L : L + ailleurs(sem, sat, dim)), F, (todo.find(m => { const s = AE.sug[m.code]; return s && (s.sv || impossible(s)); }) || todo[0] || {}).code || F.keys().next().value);
  app.etat();
}
grand.addEventListener('change', () => { if (S.AN) palais(); });

/* ---------- actions ---------- */
function essayer(code, le, h) {
  const autres = ESS.filter(e => e.code !== code), s = analyser(autres).sug[code];
  // revenir à la proposition du site (ou au créneau décidé) : il n'y a plus d'essai
  ESS = s && s.d === le && hm(s.t) === h ? autres : [...autres, { code, le, h, essai: true }];
  TOUS = false; abandonner(); palais(); ecran.choisir(code);
}
let apresGlisse = false; // le clic qui suit un glisser-déposer ne compte pas
document.addEventListener('click', e => { if (!apresGlisse) return; apresGlisse = false; if (e.target.closest('#pds')) { e.stopPropagation(); e.preventDefault(); } }, true);
const allerA = k => { SEM = k; abandonner(); palais(); };
document.addEventListener('change', e => { if (e.target.id === 'plS' && e.target.value) { allerA(e.target.value); $('#plS').focus(); } });
document.addEventListener('click', e => {
  const t = e.target.closest('#plN [data-sem],#plN [data-pltous],#plN [data-plok],[data-plno]'); if (!t) return;
  const x = t.dataset;
  if (x.sem) { const l = t.getAttribute('aria-label'); allerA(x.sem); const b = document.querySelector(`#plN [aria-label="${l}"]`); if (b && !b.disabled) b.focus(); else $('#plS')?.focus(); }
  else if (x.plno) { ESS = x.plno === '*' ? [] : ESS.filter(k => k.code !== x.plno); TOUS = false; abandonner(); palais(); }
  else if (x.pltous) { TOUS = x.pltous === '1'; palais(); $('#plN .a-ess .btn')?.focus(); }
  else if (x.plok) {
    const neufs = ESS.filter(k => !AE.sug[k.code].non.length).map(k => ({ code: k.code, le: k.le, h: k.h, at: TODAY })); TOUS = false;
    saveSettings({ DEC: S.DEC.filter(k => !neufs.some(n => n.code === k.code)).concat(neufs) }, neufs.length > 1 ? 'Créneaux décidés' : 'Créneau décidé', neufs.length > 1 ? neufs.length + ' créneaux enregistrés.' : 'Créneau enregistré.');
  }
});
// Clavier, sur un match proposé de la frise : flèches gauche et droite = un quart d'heure, haut et bas = l'autre jour
document.addEventListener('keydown', e => {
  const b = e.target.closest && e.target.closest('.a-frise [data-gl]'), s = b && AE.sug[b.dataset.gl]; if (!s) return;
  const quart = { ArrowLeft: -15, ArrowRight: 15 }[e.key], jour = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!quart && !jour) return;
  e.preventDefault();
  const J = [...document.querySelectorAll('#plL [data-jour]')], k = J.findIndex(z => z.dataset.jour === s.d), z = J[k + (jour || 0)]; if (!z) return;
  const t = Math.min(Math.max(s.t + (quart || 0), +z.dataset.p0), +z.dataset.p0 + +z.dataset.span - s.dur), code = b.dataset.gl, le = z.dataset.jour;
  essayer(code, le, hm(t)); document.querySelector('.a-frise [data-gl="' + CSS.escape(code) + '"]')?.focus({ preventScroll: true });
  const v = AE.verifier(S.UP.find(m => m.code === code), le, t); $('#plInfo').textContent = verdict(code, le, t, v);
});
const verdict = (code, d, t, v) => `${court(S.UP.find(m => m.code === code))}, ${fd(d)} à ${hm(t)} : ${v.non.length ? 'impossible, ' + v.non.join(' ; ') : v.sv.length ? 'à vérifier, ' + v.sv.join(' ; ') : 'possible, aucune contrainte connue'}.`;

/* ---------- glisser-déposer : à la souris, sur ordinateur seulement ---------- */
let G = null;
const lacher = () => { if (!G) return; document.body.classList.remove('a-glisse'); G = null; };
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('#plL [data-gl]'); apresGlisse = false;
  if (!b || e.pointerType !== 'mouse' || e.button || !grand.matches) return;
  const m = S.UP.find(x => x.code === b.dataset.gl), s = AE.sug[m.code], r = b.getBoundingClientRect();
  G = { m, b, x: e.clientX, y: e.clientY, dx: b.matches('.a-pv') ? e.clientX - r.left : 20, dur: s ? s.dur : m.dur, actif: false, but: null };
});
document.addEventListener('pointermove', e => {
  if (!G) return;
  if (!G.actif) {
    if (Math.hypot(e.clientX - G.x, e.clientY - G.y) < 5) return;
    G.actif = true; document.body.classList.add('a-glisse');
    // match sans créneau, pris dans la liste : un bloc est créé pour le déposer sur la frise
    if (!G.b.matches('.a-pv')) { const n = document.createElement('div'); n.className = 'a-pv a-pro'; n.innerHTML = `<b>${esc(court(G.m))}</b> <span class="a-ph"></span>`; G.b = n; }
    // zones vertes : tous les horaires que les règles autorisent pour ce match
    for (const z of document.querySelectorAll('#plL [data-jour]')) {
      const p0 = +z.dataset.p0, f = fenetre(p0, p0 + +z.dataset.span), ok = []; for (let t = p0; t <= f.fin - G.m.dur; t += 15) if (!AE.verifier(G.m, z.dataset.jour, t).non.length) { const d = ok[ok.length - 1]; if (d && d[1] === t - 15) d[1] = t; else ok.push([t, t]); }
      z.insertAdjacentHTML('afterbegin', ok.map(([a, b]) => `<i class="a-lib" style="${pos(a, b + G.m.dur, f)}"></i>`).join(''));
    }
  }
  e.preventDefault();
  const z = [...document.querySelectorAll('#plL [data-jour]')].find(k => { const r = k.getBoundingClientRect(); return e.clientY >= r.top - 14 && e.clientY <= r.bottom + 14 && e.clientX > r.left - 60 && e.clientX < r.right + 60; });
  G.b.classList.toggle('a-dehors', !z); const aide = $('#plInfo');
  if (!z) { G.but = null; aide.textContent = 'Dépose le match sur une journée du Palais des Sports.'; return; }
  const r = z.getBoundingClientRect(), p0 = +z.dataset.p0, span = +z.dataset.span;
  const t = Math.min(Math.max(Math.round((p0 + (e.clientX - G.dx - r.left) / r.width * span) / 15) * 15, p0), p0 + span - G.dur), v = AE.verifier(G.m, z.dataset.jour, t);
  if (G.b.parentElement !== z) z.append(G.b);
  G.b.style.setProperty('--d', (t - p0) / span * 100 + '%'); G.b.style.setProperty('--l', G.dur / span * 100 + '%');
  G.b.classList.remove('a-sv', 'a-dec', 'a-imp'); G.b.classList.add('a-vol', 'a-essai'); if (v.non.length) G.b.classList.add('a-imp');
  G.b.querySelector('.a-ph').textContent = hm(t); G.but = { d: z.dataset.jour, h: hm(t) };
  aide.textContent = verdict(G.m.code, z.dataset.jour, t, v);
});
document.addEventListener('pointerup', () => { if (!G) return; const { actif, but, m } = G; lacher(); if (!actif) return; apresGlisse = true; setTimeout(() => { apresGlisse = false; }, 0); if (but) essayer(m.code, but.d, but.h); else palais(); });
const annuler = () => { if (G && G.actif) { lacher(); palais(); } else G = null; };
document.addEventListener('pointercancel', annuler);
document.addEventListener('keydown', e => { if (e.key === 'Escape') annuler(); });
