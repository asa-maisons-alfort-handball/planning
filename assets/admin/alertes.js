import { aContacter, esc, add, limiteSaisie, fd, fds, hm, nomCourt, DEM_TY, DEM_ST } from '../model.js';
import { chip, ha } from '../ui.js';
import { $, TODAY, S, app, say, saveSettings, pretOf, sansPret } from './core.js';
import { demDe } from './demandes.js';
import { questionCoach, coachsDe, lienWa, jourMois } from './messages.js';

export function figs() {
  const A = S.AN.A, C = conflitsOuverts(), nX = Object.values(C).reduce((n, l) => n + l.length, 0);
  $('#figs').innerHTML = `<div class="fig1 ${A.todo.length ? 'hot' : ''}"><b>${A.todo.length}</b><span>matchs à domicile<br class="dbr"> à conclure</span></div>
  <div class="fig1 ${nX ? 'hot' : ''}"><b>${nX}</b><span>conflits<br class="dbr"> (salles, horaires, entraîneurs)</span></div>
  <div class="fig1"><b>${A.wait.length}</b><span>déplacements en attente<br class="dbr"> de l'adversaire</span></div>`;
  $('#nAl').textContent = A.todo.length || ''; $('#nCf').textContent = nX || '';
  const whoT = S.ST.importedAt ? 'Dernier import : ' + new Date(S.ST.importedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : 'Aucun import pour l\'instant'; document.querySelectorAll('#who,.who2').forEach(e => { e.textContent = whoT; });
}
/* ---------- À conclure : une colonne par date limite de saisie, la plus proche d'abord ---------- */
let TOUT = false; // colonnes au-delà des trois premières
const COLS = 3;
function carte(m) {
  const s = S.AN.sug[m.code], dc = S.DEC.find(x => x.code === m.code), cr = dc || (s && { le: s.d, h: hm(s.t) }), ac = !dc && (m.k === 'U18' || !s || s.sv) ? aContacter(m) : '';
  const etat = dc ? ['ixf', 'décidé'] : !s ? ['ixp', 'aucun créneau libre'] : s.sv ? ['ixm', 'à surveiller'] : ['ixr', 'sans contrainte'];
  const q = dc ? '' : questionCoach(m, coachsDe(S.ENT, m.team), S.AN.choix(m, S.DEC), limiteSaisie(m, S.LIM).d, TODAY);
  return `<li class="cc"><div class="cch">${chip(m.k, m.team, nomCourt(m.team))}<span class="ccq">${cr ? fds(cr.le) + ' · ' + esc(cr.h) : 'sem. ' + +m.wk.slice(5)}</span></div>
   <p class="cco">contre <b>${esc(m.opp)}</b></p>
   <p class="cct"><span class="ixt ${etat[0]}">${etat[1]}</span>${ac ? '<span class="ixt ixm">coach à consulter</span>' : ''}</p>
   <p class="ccn">${[s && !dc && s.note ? esc(s.note) : '', ac ? esc(ac) : '', `${esc(m.kind)} ${esc(m.poule)} · code ${esc(m.code)}`].filter(Boolean).join('<br>')}</p>
   <div class="act">${cr ? `<button class="cp" type="button" data-copy="${esc(ligneGesthand(m, cr))}">Copier</button>` : ''}<button class="cp" type="button" data-dec="${esc(m.code)}" data-le="${cr ? esc(cr.le) : ''}" data-h="${cr ? esc(cr.h) : ''}">${dc ? 'Modifier' : 'Décidé'}</button>${q ? `<a class="cp dml" href="${esc(lienWa(q))}" target="_blank" rel="noopener" title="${esc(q)}">Demander au coach</a>` : ''}${!cr ? `<button class="cp" type="button" data-rep="${esc(m.code)}">Trouver une date</button>` : ''}</div></li>`;
}
export const ligneGesthand = (m, cr) => `${m.code} ; ${cr.le.split('-').reverse().join('/')} ; ${cr.h} ; Palais des Sports`;
function aConclure(todo) {
  if (!todo.length) return '';
  const G = new Map(); // date limite -> { d, L, estimee }
  for (const m of todo) { const { d, estimee } = limiteSaisie(m, S.LIM), g = G.get(d) || { d, L: [], estimee: false }; g.L.push(m); g.estimee ||= estimee; G.set(d, g); }
  const cols = [...G.values()].sort((a, b) => a.d.localeCompare(b.d)), vus = TOUT ? cols : cols.slice(0, COLS), reste = cols.slice(COLS).reduce((n, g) => n + g.L.length, 0);
  const creneau = m => { const s = S.AN.sug[m.code]; return S.DEC.find(x => x.code === m.code) || (s && { le: s.d, h: hm(s.t) }); };
  const p = cols[0], lignes = p.L.filter(creneau).map(m => ligneGesthand(m, creneau(m))), nd = p.L.filter(m => S.DEC.some(x => x.code === m.code)).length, pl = n => n > 1 ? 's' : '';
  const jx = d => Math.round((Date.parse(d) - Date.parse(TODAY)) / 864e5);
  return `<div class="ccb"><div><b>${p.L.length} match${p.L.length > 1 ? 's' : ''} à saisir avant le ${jourMois(p.d)}</b><span>${nd ? `${nd} créneau${nd > 1 ? 'x' : ''} décidé${pl(nd)}` : 'Aucun créneau décidé'}${p.L.length > nd ? `, ${p.L.length - nd} encore à valider` : ''}.</span></div>${lignes.length ? `<button class="btn pri" type="button" data-copy="${esc(lignes.join('\n'))}">Copier ${lignes.length > 1 ? 'les ' + lignes.length + ' lignes' : 'la ligne'}</button>` : ''}</div>
  <div class="ccg">${vus.map(g => { const j = jx(g.d), urg = j <= 7; return `<section class="ccl${urg ? ' urg' : ''}"><h3>Avant le ${jourMois(g.d)}<span class="ixt ${j < 0 ? 'ixp' : urg ? 'ixm' : 'ixr'}">${j < 0 ? 'dépassé' : j ? 'J-' + j : 'aujourd\'hui'}${g.estimee ? ' · estimé' : ''}</span></h3><ul>${g.L.map(carte).join('')}</ul></section>`; }).join('')}</div>
  ${reste ? `<p class="ccr">${TOUT ? '' : `<b>${reste} autre${pl(reste)} match${pl(reste)}</b> ${reste > 1 ? 'ont' : 'a'} une limite plus tardive. `}<button class="cp" type="button" data-tout="1">${TOUT ? 'N\'afficher que les plus proches' : 'Afficher'}</button></p>` : ''}
  <p class="note ccx">Le créneau proposé respecte le règlement, les plages du Palais des Sports, les indisponibilités et les matchs déjà fixés ; la décision revient au coach. « Copier » donne la ligne à reporter dans Gesthand. « Décidé » note le créneau retenu, et l'import suivant vérifie qu'il a bien été saisi. « Demander au coach » ouvre WhatsApp avec la question déjà écrite : il reste à choisir le destinataire. Date limite « estimé » : trois semaines avant le match, tant que le fichier « EXPORT AGENDA » n'a pas été déposé dans Importer.</p>`;
}
document.addEventListener('click', e => { if (e.target.closest('[data-tout]')) { TOUT = !TOUT; app.render(); } });
export function alertes() {
  const A = S.AN.A, line = (m, extra, act) => `<div class="it"><div class="what">${chip(m.k, m.team)} ${ha(m)} ${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b><small>${m.dated ? fd(m.le) + ' à ' + hm(m.t) + ' · ' : 'semaine ' + esc(m.wk.slice(5)) + ' · '}${esc(m.kind)} ${esc(m.poule)} · code ${esc(m.code)}${extra ? ' · ' + extra : ''}</small></div><div class="act">${act || ''}</div></div>`;
  const sec = (t, n, note, body) => n ? `<div class="al"><h3>${t}<small>${n}</small></h3>${note ? `<p class="note">${note}</p>` : ''}${body}</div>` : '';
  $('#alerts').innerHTML = (aConclure(A.todo)
    + sec('Déplacements en attente de l\'adversaire', A.wait.length, 'C\'est au club qui reçoit de conclure. À relancer s\'ils approchent.', A.wait.map(m => line(m)).join(''))) || '<p class="empty">Rien à conclure.</p>';
  const C = conflitsOuverts(), bt = c => `<button class="cp" data-res="${esc(c.k)}" data-d="${esc(c.desc)}" data-ty="${c.ty}">Résolu</button>`, suivi = c => { if (c.ty !== 'ind') return ''; const d = demDe(c.m.code); return d ? `<a class="cp dml" href="#demarches">Démarche en cours : ${esc(DEM_TY[d.ty] || d.ty)}, ${esc(DEM_ST[d.st] || '').toLowerCase()}</a>` : `<button class="cp" data-suivre="${esc(c.m.code)}">Créer une démarche</button><button class="cp" type="button" data-rep="${esc(c.m.code)}">Trouver une date</button>`; },
    rows = l => l.map(c => line(c.m, c.extra, suivi(c) + bt(c))).join('');
  const hist = S.RES.length ? `<div class="al"><h3>Conflits résolus<small>${S.RES.length}</small></h3><p class="note">Gardés ici pour mémoire. « Rouvrir » le remet dans la liste des conflits.</p>${[...S.RES].sort((x, y) => (y.at || '').localeCompare(x.at || '')).map(r => `<div class="it"><div class="what">${esc(r.desc)}<small>${esc(CT[r.ty] || '')} · résolu le ${r.at ? fds(r.at) : ''}${r.c ? ' · ' + esc(r.c) : ''}</small></div><div class="act"><button class="cp" data-reopen="${esc(r.k)}">Rouvrir</button></div></div>`).join('')}</div>` : '';
  const open = sec('Contraintes des entraîneurs', C.coach.length, 'Matchs déjà fixés qui tombent sur un entraînement (de l\'équipe, de son entraîneur, ou au Palais), ou qui ne respectent pas une contrainte d\'entraîneur (liste CONTRAINTES dans assets/reglages.js).', rows(C.coach))
    + sec('Chevauchements au Palais des Sports', C.clash.length, '', rows(C.clash))
    + sec('Sur une indisponibilité du Palais des Sports', C.ind.length, 'À moins d\'un mois : en discuter avec la mairie et demander le gymnase des Juilliottes (horaires souhaités). Sinon, inversion ou report à demander au club adverse, COC en copie, avec le courrier de la mairie.', rows(C.ind))
    + sec('Aux Juilliottes sans créneau prêté', C.jui.length, 'Match prévu au gymnase des Juilliottes sans créneau prêté par la mairie ce jour-là, ou en dehors du créneau. À noter dans Disponibilités une fois confirmé.', rows(C.jui))
    + sec('Horaire hors règlement', C.rule.length, 'Heures de début autorisées par les instances (tableau Planification).', rows(C.rule))
    + sec('Hors des plages du Palais des Sports', C.plage.length, '', rows(C.plage));
  $('#conflits').innerHTML = (open || (hist ? '<p class="empty">Aucun conflit en cours.</p>' : '<p class="empty">Aucun conflit.</p>')) + hist;
}
// Conflits ouverts (hors ceux déclarés résolus). La clé change si le match change de date ou d'heure : un nouveau conflit réapparaît alors.
const CT = { coach: 'Contrainte d\'entraîneur', clash: 'Chevauchement au Palais', ind: 'Palais indisponible', jui: 'Juilliottes sans créneau prêté', rule: 'Horaire hors règlement', plage: 'Hors des plages du Palais' };
export function conflitsOuverts() {
  const A = S.AN.A, who = m => `${m.team} ${m.home ? 'contre' : 'à'} ${m.opp} · ${fds(m.le)} ${hm(m.t)}`, k = (ty, m, ...x) => [ty, m.code, m.le, m.t, ...x].join('|');
  const mk = (ty, m, extra, x = '', more = '') => ({ ty, m, extra, k: k(ty, m, x), desc: who(m) + more });
  const C = {
    coach: A.coach.map(([m, why]) => mk('coach', m, esc(why), why)),
    clash: A.clash.map(([a, b]) => mk('clash', a, 'chevauche ' + esc(b.team) + ' à ' + hm(b.t), b.code + '|' + b.t, ' / ' + b.team + ' ' + hm(b.t))),
    ind: A.ind.map(m => mk('ind', m, esc((S.IND.find(i => i.d === m.le) || {}).m || '') + (m.le < add(TODAY, 30) ? ' · <b class="avert">moins d\'un mois : demander les Juilliottes</b>' : ''))),
    jui: sansPret().map(m => { const p = pretOf(m.le); return mk('jui', m, p ? 'prêté de ' + p.de + (p.a ? ' à ' + p.a : '') : 'aucun créneau prêté ce jour-là'); }),
    rule: A.rule.map(m => mk('rule', m, '')),
    plage: A.plage.map(m => mk('plage', m, 'fin à ' + hm(m.t + m.dur)))
  };
  for (const t in C) C[t] = C[t].filter(c => !S.RES.some(r => r.k === c.k));
  return C;
}
const saveRes = (res, what) => saveSettings({ RES: res }, 'Conflits : ' + what, 'Enregistré. Le site sera à jour d\'ici une à deux minutes.');
document.addEventListener('click', e => {
  const t = e.target.closest('[data-res],[data-resok],[data-resno],[data-reopen]'); if (!t) return;
  if (t.dataset.res) { const act = t.closest('.act'); act.innerHTML = `<input class="rcom" type="text" maxlength="200" placeholder="Commentaire (facultatif)"><button class="cp" data-resok="${esc(t.dataset.res)}" data-d="${esc(t.dataset.d)}" data-ty="${esc(t.dataset.ty)}">Valider</button><button class="cp" data-resno="1">Annuler</button>`; act.style.flexWrap = 'wrap'; act.querySelector('input').focus(); }
  else if (t.dataset.resno) app.render();
  else if (t.dataset.resok) { const c = t.closest('.act').querySelector('input').value.trim(); saveRes(S.RES.filter(r => r.k !== t.dataset.resok).concat([{ k: t.dataset.resok, ty: t.dataset.ty, desc: t.dataset.d, at: TODAY, c }]), 'conflit résolu'); }
  else if (t.dataset.reopen) saveRes(S.RES.filter(r => r.k !== t.dataset.reopen), 'conflit rouvert');
});
// Créneau décidé, avant sa saisie dans Gesthand : noté dans settings.json, contrôlé à l'import suivant (assets/admin/importer.js)
document.addEventListener('click', e => {
  const t = e.target.closest('[data-dec],[data-decok],[data-decno]'); if (!t) return;
  if (t.dataset.dec) {
    const act = t.closest('.act'), code = t.dataset.dec;
    act.innerHTML = `<input class="rcom rcd" type="date" aria-label="Date décidée" value="${esc(t.dataset.le)}"><input class="rcom rch" type="time" step="900" aria-label="Heure décidée" value="${esc(t.dataset.h)}"><button class="cp" data-decok="${esc(code)}">Valider</button>${S.DEC.some(d => d.code === code) ? `<button class="cp" data-decno="${esc(code)}">Oublier</button>` : ''}<button class="cp" data-resno="1">Annuler</button>`;
    act.querySelector('input').focus();
  } else if (t.dataset.decok) {
    const [le, h] = [...t.closest('.act').querySelectorAll('input')].map(i => i.value);
    if (!le || !h) { say('Indique la date et l\'heure décidées.'); return; }
    saveSettings({ DEC: S.DEC.filter(d => d.code !== t.dataset.decok).concat([{ code: t.dataset.decok, le, h, at: TODAY }]) }, 'Créneau décidé', 'Créneau noté. Il reste à le saisir dans Gesthand ; le prochain import vérifiera la saisie.');
  } else saveSettings({ DEC: S.DEC.filter(d => d.code !== t.dataset.decno) }, 'Créneau décidé retiré', 'Créneau retiré du contrôle.');
});
