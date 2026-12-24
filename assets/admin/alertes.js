import { esc, add, limiteSaisie, fd, fds, hm, DEM_TY, DEM_ST } from '../model.js';
import { chip, ha } from '../ui.js';
import { $, TODAY, S, app, saveSettings, pretOf, sansPret } from './core.js';
import { demDe } from './demandes.js';
import { ligneMatch, signal, section, bloc, vide, repli, ficheHtml } from './socle.js';
import { duo } from './duo.js';
import { nb } from './changements.js';
import { jourMois } from './messages.js';
import { conclure, ligneGesthand, competition, decide, delai, creneauDe, coach, copierLignes } from './conclure.js';

/* ---------- À conclure : « Maintenant » (première date limite de saisie), puis les échéances suivantes repliées ---------- */
const ecran = duo('cc', 'Match');
const ALT = {}; // code -> autre créneau choisi dans la fiche, pas enregistré : « Décidé » ou « Copier » le prennent
const propose = m => creneauDe(S.AN.sug[m.code]);
const creneau = m => decide(m) || ALT[m.code] || propose(m);
function sigDe(m) {
  const s = S.AN.sug[m.code];
  if (decide(m)) return signal('fait', 'Décidé');
  if (!s) return signal('urgent', 'Aucun créneau libre');
  return s.sv ? signal('verif', coach(m, s) ? 'Coach à consulter' : 'À vérifier') : '';
}
const { fiche } = conclure(ecran, 'cc', {
  vue: m => ({ an: S.AN, cr: creneau(m), prop: propose(m), alt: !decide(m) && ALT[m.code], dc: decide(m) }),
  choisir(c, le, h) { const p = S.AN.sug[c]; if (p && p.d === le && hm(p.t) === h) delete ALT[c]; else ALT[c] = { le, h }; aConclure(); },
  suivant, note(c) { delete ALT[c]; }
});
function aConclure() {
  const { todo, wait } = S.AN.A, F = new Map(), G = new Map();
  for (const m of todo) { const { d, estimee } = limiteSaisie(m, S.LIM), g = G.get(d) || { d, L: [], estimee: false }; g.L.push(m); g.estimee ||= estimee; G.set(d, g); }
  const groupes = [...G.values()].sort((a, b) => a.d.localeCompare(b.d));
  const l = m => { F.set(m.code, () => fiche(m)); return ligneMatch(m, { creneau: creneau(m), sig: sigDe(m), attr: `data-k="${esc(m.code)}"` }); };
  const p = groupes[0], lignes = p ? p.L.filter(creneau).map(m => ligneGesthand(m, creneau(m))) : [];
  let html = section('Maintenant', p ? bloc(p.L.map(l).join('')) : vide('Rien à conclure.', true), copierLignes(lignes));
  let tard = groupes.slice(1).map(g => repli('Avant le ' + jourMois(g.d), [nb(g.L.length, 'match'), Date.parse(g.d) - Date.parse(TODAY) <= 7 * 864e5 ? delai(g.d) : '', g.estimee ? 'estimé' : ''].filter(Boolean).join(' · '), g.L.map(l).join(''))).join('');
  if (wait.length) tard += repli('En attente de l\'adversaire', nb(wait.length, 'déplacement'), wait.map(m => { F.set(m.code, () => ficheHtml({ m, limite: 'C\'est au club qui reçoit de conclure.', pied: competition(m) })); return ligneMatch(m, { attr: `data-k="${esc(m.code)}"` }); }).join(''));
  if (tard) html += section('Plus tard', bloc(tard));
  ecran.montrer(html, F, todo.length ? todo.find(m => limiteSaisie(m, S.LIM).d === p.d).code : F.keys().next().value);
}
// Après « Décidé » : le match suivant qui n'est pas encore décidé, dans l'ordre de la liste
function suivant(c) {
  const L = [...S.AN.A.todo].sort((a, b) => limiteSaisie(a, S.LIM).d.localeCompare(limiteSaisie(b, S.LIM).d)), i = L.findIndex(m => m.code === c);
  const m = L.slice(i + 1).concat(L.slice(0, i)).find(m => !decide(m));
  return m ? m.code : null;
}
export function alertes() {
  aConclure();
  const line = (m, extra, act) => `<div class="it"><div class="what">${chip(m.k, m.team)} ${ha(m)} ${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b><small>${m.dated ? fd(m.le) + ' à ' + hm(m.t) + ' · ' : 'semaine ' + esc(m.wk.slice(5)) + ' · '}${esc(m.kind)} ${esc(m.poule)} · code ${esc(m.code)}${extra ? ' · ' + extra : ''}</small></div><div class="act">${act || ''}</div></div>`;
  const sec = (t, n, note, body) => n ? `<div class="al"><h3>${t}<small>${n}</small></h3>${note ? `<p class="note">${note}</p>` : ''}${body}</div>` : '';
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
export const conflitsN = C => Object.values(C).reduce((n, l) => n + l.length, 0);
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
