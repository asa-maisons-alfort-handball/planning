import { aContacter, esc, add, limiteSaisie, fd, fds, hm, DEM_TY, DEM_ST } from '../model.js';
import { chip, ha } from '../ui.js';
import { $, TODAY, S, app, say, saveSettings, pretOf, sansPret } from './core.js';
import { demDe } from './demandes.js';

export function figs() {
  const A = S.AN.A, C = conflitsOuverts(), nX = Object.values(C).reduce((n, l) => n + l.length, 0);
  $('#figs').innerHTML = `<div class="fig1 ${A.todo.length ? 'hot' : ''}"><b>${A.todo.length}</b><span>matchs à domicile<br class="dbr"> à conclure</span></div>
  <div class="fig1 ${nX ? 'hot' : ''}"><b>${nX}</b><span>conflits<br class="dbr"> (salles, horaires, entraîneurs)</span></div>
  <div class="fig1"><b>${A.wait.length}</b><span>déplacements en attente<br class="dbr"> de l'adversaire</span></div>`;
  $('#nAl').textContent = A.todo.length || ''; $('#nCf').textContent = nX || '';
  const whoT = S.ST.importedAt ? 'Dernier import : ' + new Date(S.ST.importedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : 'Aucun import pour l\'instant'; document.querySelectorAll('#who,.who2').forEach(e => { e.textContent = whoT; });
}
export function alertes() {
  const A = S.AN.A, line = (m, extra, act) => `<div class="it"><div class="what">${chip(m.k, m.team)} ${ha(m)} ${m.home ? 'contre' : 'à'} <b>${esc(m.opp)}</b><small>${m.dated ? fd(m.le) + ' à ' + hm(m.t) + ' · ' : 'semaine ' + esc(m.wk.slice(5)) + ' · '}${esc(m.kind)} ${esc(m.poule)} · code ${esc(m.code)}${extra ? ' · ' + extra : ''}</small></div><div class="act">${act || ''}</div></div>`;
  const sec = (t, n, note, body) => n ? `<div class="al"><h3>${t}<small>${n}</small></h3>${note ? `<p class="note">${note}</p>` : ''}${body}</div>` : '';
  const todo = A.todo.map(m => { const s = S.AN.sug[m.code], dc = S.DEC.find(x => x.code === m.code), cr = dc || (s && { le: s.d, h: hm(s.t) }); const txt = cr ? `${m.code} ; ${cr.le.split('-').reverse().join('/')} ; ${cr.h} ; Palais des Sports` : '';
    const ac = m.k === 'U18' || !s || s.sv ? aContacter(m) : '', { d: dl, estimee } = limiteSaisie(m, S.LIM), urg = dl <= add(TODAY, 7);
    return line(m, [s && s.note ? esc(s.note) : '', `<span${urg ? ' class="avert fort"' : ''}>à conclure avant le ${fds(dl)}${estimee ? ' (estimé)' : ''}${dl < TODAY ? ' (dépassé)' : ''}</span>`].filter(Boolean).join(' · ') + (ac ? '<br><b class="avert">' + esc(ac) + '</b>' : ''), (cr ? `<span class="prop">${dc ? '<small>décidé</small> ' : ''}${fds(cr.le)} · ${esc(cr.h)}</span><button class="cp" data-copy="${esc(txt)}">Copier</button>` : '<span class="tag t-todo">Pas de créneau libre ce week-end</span>')
      + `<button class="cp" data-dec="${esc(m.code)}" data-le="${cr ? esc(cr.le) : ''}" data-h="${cr ? esc(cr.h) : ''}">${dc ? 'Modifier' : 'Décidé'}</button>`); }).join('');
  $('#alerts').innerHTML = (sec('À conclure par nous', A.todo.length, 'Matchs à domicile sans date ni horaire. Le créneau proposé respecte le règlement de la catégorie, les plages du Palais des Sports, les indisponibilités et les matchs déjà fixés. C\'est une proposition de départ : la décision revient au coach, au-delà du règlement. La date limite de saisie vient du fichier « EXPORT AGENDA » de Gesthand (onglet Importer) ; sans lui, elle est marquée « estimé » : trois semaines avant le match. « Copier » donne une ligne code ; date ; heure ; salle à reporter dans Gesthand. « Décidé » note le créneau retenu : à l\'import suivant, l\'onglet Importer vérifie que Gesthand a bien enregistré la même date et la même heure.', todo)
    + sec('Déplacements en attente de l\'adversaire', A.wait.length, 'C\'est au club qui reçoit de conclure. À relancer s\'ils approchent.', A.wait.map(m => line(m)).join(''))) || '<p class="empty">Rien à conclure.</p>';
  const C = conflitsOuverts(), bt = c => `<button class="cp" data-res="${esc(c.k)}" data-d="${esc(c.desc)}" data-ty="${c.ty}">Résolu</button>`, suivi = c => { if (c.ty !== 'ind') return ''; const d = demDe(c.m.code); return d ? `<a class="cp dml" href="#demarches">Démarche en cours : ${esc(DEM_TY[d.ty] || d.ty)}, ${esc(DEM_ST[d.st] || '').toLowerCase()}</a>` : `<button class="cp" data-suivre="${esc(c.m.code)}">Créer une démarche</button>`; },
    rows = l => l.map(c => line(c.m, c.extra, suivi(c) + bt(c))).join('');
  const hist = S.RES.length ? `<div class="al"><h3>Conflits résolus<small>${S.RES.length}</small></h3><p class="note">Gardés ici pour mémoire. « Rouvrir » le remet dans la liste des conflits.</p>${[...S.RES].sort((x, y) => (y.at || '').localeCompare(x.at || '')).map(r => `<div class="it"><div class="what">${esc(r.desc)}<small>${esc(CT[r.ty] || '')} · résolu le ${r.at ? fds(r.at) : ''}${r.c ? ' · ' + esc(r.c) : ''}</small></div><div class="act"><button class="cp" data-reopen="${esc(r.k)}">Rouvrir</button></div></div>`).join('')}</div>` : '';
  const open = sec('Contraintes des entraîneurs', C.coach.length, 'Matchs déjà fixés qui tombent sur un entraînement (de l\'équipe, de son entraîneur, ou au Palais), ou qui ne respectent pas une contrainte d\'entraîneur (décrites en tête de assets/model.js).', rows(C.coach))
    + sec('Chevauchements au Palais des Sports', C.clash.length, '', rows(C.clash))
    + sec('Sur une indisponibilité du Palais des Sports', C.ind.length, 'À moins d\'un mois : en discuter avec la mairie et demander le gymnase des Juilliottes (horaires souhaités). Sinon, inversion ou report à demander au club adverse, COC en copie, avec le courrier de la mairie.', rows(C.ind))
    + sec('Aux Juilliottes sans créneau prêté', C.jui.length, 'Match prévu au gymnase des Juilliottes sans créneau prêté par la mairie ce jour-là, ou en dehors du créneau. À noter dans Disponibilités une fois confirmé.', rows(C.jui))
    + sec('Horaire hors règlement', C.rule.length, 'Heures de début autorisées par les instances (tableau Planification).', rows(C.rule))
    + sec('Hors des plages du Palais des Sports', C.plage.length, '', rows(C.plage));
  $('#conflits').innerHTML = (open || (hist ? '<p class="empty">Aucun conflit en cours.</p>' : '<p class="empty">Aucun conflit.</p>')) + hist;
}
// Conflits ouverts (hors ceux déclarés résolus). La clé change si le match change de date ou d'heure : un nouveau conflit réapparaît alors.
const CT = { coach: 'Contrainte d\'entraîneur', clash: 'Chevauchement au Palais', ind: 'Palais indisponible', jui: 'Juilliottes sans créneau prêté', rule: 'Horaire hors règlement', plage: 'Hors des plages du Palais' };
function conflitsOuverts() {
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
