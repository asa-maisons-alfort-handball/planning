import { aContacter, esc, add, limiteSaisie, fd, fds, hm, mins, maj, deEquipe, DEM_TY, DEM_ST } from '../model.js';
import { chip, ha, pouleTxt } from '../ui.js';
import { $, TODAY, S, app, bloque, saveSettings, pretOf, sansPret } from './core.js';
import { demDe } from './demandes.js';
import { ligneMatch, signal, section, bloc, vide, repli, ficheHtml } from './socle.js';
import { duo } from './duo.js';
import { nb } from './changements.js';
import { questionCoach, coachsDe, lienWa, jourMois } from './messages.js';

/* ---------- À conclure : « Maintenant » (première date limite de saisie), puis les échéances suivantes repliées ---------- */
const ecran = duo('cc', 'Match');
const ALT = {}; // code -> autre créneau choisi dans la fiche, pas enregistré : « Décidé » ou « Copier » le prennent
let SAISIE = null; // code du match dont la date et l'heure sont en cours de saisie
let CONFIRME = null; // code du match dont « Décidé » attend sa confirmation
export const ligneGesthand = (m, cr) => `${m.code} ; ${cr.le.split('-').reverse().join('/')} ; ${cr.h} ; Palais des Sports`;
const decide = m => S.DEC.find(x => x.code === m.code);
const propose = m => { const s = S.AN.sug[m.code]; return s ? { le: s.d, h: hm(s.t) } : null; };
const creneau = m => decide(m) || ALT[m.code] || propose(m);
const court = c => maj(fd(c.le).split(' ')[0]) + ' ' + c.h;
export const competition = m => [[m.kind, m.poule && pouleTxt(m.poule)].filter(Boolean).join(' '), m.code].filter(Boolean).join(' · ');
// coach à consulter : seulement si le créneau est à surveiller (ou s'il n'y en a pas)
const coach = m => { const s = S.AN.sug[m.code]; return !decide(m) && (!s || s.sv) ? aContacter(m) : ''; };
function sigDe(m) {
  const s = S.AN.sug[m.code];
  if (decide(m)) return signal('fait', 'Décidé');
  if (!s) return signal('urgent', 'Aucun créneau libre');
  return s.sv ? signal('verif', coach(m) ? 'Coach à consulter' : 'À vérifier') : '';
}
const delai = d => { const j = Math.round((Date.parse(d) - Date.parse(TODAY)) / 864e5); return j < 0 ? 'dépassée' : j ? 'J-' + j : 'aujourd\'hui'; };
function fiche(m) {
  const s = S.AN.sug[m.code], dc = decide(m), alt = !dc && ALT[m.code], cr = creneau(m), { d, estimee } = limiteSaisie(m, S.LIM);
  const q = dc ? '' : questionCoach(m, coachsDe(S.ENT, m.team), S.AN.choix(m, S.DEC), d, TODAY);
  const limite = (dc ? 'À saisir avant le ' : 'À conclure avant le ') + jourMois(d) + ' · ' + delai(d) + (estimee ? ' · date estimée' : ''), pied = competition(m);
  const data = `data-dec="${esc(m.code)}" data-le="${cr ? esc(cr.le) : ''}" data-h="${cr ? esc(cr.h) : ''}"`;
  if (SAISIE === m.code) return ficheHtml({ m, creneau: cr, limite, pied, corps: `<div class="a-saisie"><label>Date<input class="rcom rcd" type="date" value="${cr ? esc(cr.le) : ''}"></label><label>Heure<input class="rcom rch" type="time" step="900" value="${cr ? esc(cr.h) : ''}"></label></div>`,
    boutons: [{ t: 'Valider', attr: `data-decok="${esc(m.code)}"` }, { t: 'Annuler', attr: 'data-decx="1"' }], paire: true });
  if (CONFIRME === m.code && cr && !dc) return ficheHtml({ m, creneau: cr, limite, pied, texte: 'Noter ce créneau comme décidé ?',
    boutons: [{ t: 'Confirmer', attr: `data-decconf="${esc(m.code)}" data-le="${esc(cr.le)}" data-h="${esc(cr.h)}"` }, { t: 'Annuler', attr: 'data-decx="1"' }], paire: true });
  const copier = cr && { t: 'Copier', attr: `data-copy="${esc(ligneGesthand(m, cr))}"` };
  const wa = q && { t: 'Demander au coach', href: lienWa(q), attr: `target="_blank" rel="noopener" title="${esc(q)}"` };
  if (dc) return ficheHtml({ m, creneau: cr, limite, pied, etat: signal('fait', 'Créneau décidé, à saisir dans Gesthand. Le prochain import vérifiera.'),
    boutons: [copier, { t: 'Changer l\'horaire', attr: data }, { t: 'Oublier', attr: `data-decno="${esc(m.code)}"` }] });
  const v = alt ? S.AN.verifier(m, alt.le, mins(alt.h)) : null;
  const points = v ? v.sv : s && s.sv ? [s.note, coach(m)].filter(Boolean) : !s ? ['aucun créneau libre ce week-end-là', coach(m)].filter(Boolean) : [];
  const bDec = { t: 'Décidé', attr: data };
  const boutons = !cr ? [{ t: 'Trouver une date', attr: `data-rep="${esc(m.code)}"` }, bDec, wa] : coach(m) && wa && !alt ? [wa, copier, bDec] : [bDec, copier, wa];
  // autres créneaux : seulement quand la proposition est à surveiller
  const prop = propose(m), autres = !s || s.sv ? S.AN.autres(m).map(c => ({ le: c.d, h: hm(c.t) })) : [];
  const liste_ = (alt && prop ? [prop] : []).concat(autres.filter(c => !cr || c.le !== cr.le || c.h !== cr.h));
  return ficheHtml({ m, creneau: cr, limite, pied, points, texte: !v && s && !s.sv && s.note ? maj(s.note) + '.' : '', boutons: boutons.filter(Boolean),
    autres: liste_.map(c => ({ t: court(c), attr: `data-alt="${esc(m.code)}" data-le="${esc(c.le)}" data-h="${esc(c.h)}"` })) });
}
function aConclure() {
  const { todo, wait } = S.AN.A, F = new Map(), G = new Map();
  for (const m of todo) { const { d, estimee } = limiteSaisie(m, S.LIM), g = G.get(d) || { d, L: [], estimee: false }; g.L.push(m); g.estimee ||= estimee; G.set(d, g); }
  const groupes = [...G.values()].sort((a, b) => a.d.localeCompare(b.d));
  const l = m => { F.set(m.code, () => fiche(m)); return ligneMatch(m, { creneau: creneau(m), sig: sigDe(m), attr: `data-k="${esc(m.code)}"` }); };
  const p = groupes[0], lignes = p ? p.L.filter(creneau).map(m => ligneGesthand(m, creneau(m))) : [];
  const copier = lignes.length ? `<button class="btn" type="button" data-copy="${esc(lignes.join('\n'))}">Copier ${lignes.length > 1 ? 'les ' + lignes.length + ' lignes' : 'la ligne'}</button>` : '';
  let html = section('Maintenant', p ? bloc(p.L.map(l).join('')) : vide('Rien à conclure.', true), copier);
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
async function noter(c, le, h) {
  const m = S.UP.find(x => x.code === c), apres = suivant(c);
  if (!await saveSettings({ DEC: S.DEC.filter(d => d.code !== c).concat([{ code: c, le, h, at: TODAY }]) }, 'Créneau décidé', 'Créneau ' + (m ? deEquipe(m.team) + ' ' : '') + 'enregistré.')) return;
  delete ALT[c]; SAISIE = CONFIRME = null;
  if (apres) ecran.choisir(apres); else ecran.rafraichir();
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
// Créneau décidé, avant sa saisie dans Gesthand : noté dans settings.json, contrôlé à l'import suivant (assets/admin/importer.js).
// « Décidé » demande confirmation dans la fiche, puis enregistre le créneau affiché ; « Changer l'horaire » (ou « Décidé » sans créneau) ouvre la saisie de la date et de l'heure.
document.addEventListener('click', e => {
  const t = e.target.closest('[data-dec],[data-decconf],[data-decok],[data-decno],[data-decx],[data-alt],#ccL [data-k]'); if (!t) return;
  const x = t.dataset;
  if (x.k) { if (CONFIRME || SAISIE) { CONFIRME = SAISIE = null; ecran.rafraichir(); } } // autre ligne touchée : la demande en cours est abandonnée
  else if (x.decconf) noter(x.decconf, x.le, x.h);
  else if (x.alt) { const p = S.AN.sug[x.alt]; if (p && p.d === x.le && hm(p.t) === x.h) delete ALT[x.alt]; else ALT[x.alt] = { le: x.le, h: x.h }; aConclure(); }
  else if (x.dec) { if (x.le && x.h && !S.DEC.some(d => d.code === x.dec)) { CONFIRME = x.dec; ecran.rafraichir(); $('#ccF .btn')?.focus(); } else { SAISIE = x.dec; ecran.rafraichir(); $('#ccF input')?.focus(); } }
  else if (x.decx) { SAISIE = CONFIRME = null; ecran.rafraichir(); }
  else if (x.decok) {
    const [le, h] = [...t.closest('.a-fiche').querySelectorAll('input')].map(i => i.value);
    if (!le || !h) { bloque('Il manque la date ou l\'heure.', 'Indique les deux, puis valide.', { orange: true }); return; }
    noter(x.decok, le, h);
  } else saveSettings({ DEC: S.DEC.filter(d => d.code !== x.decno) }, 'Créneau décidé retiré', 'Créneau retiré du contrôle.');
});
