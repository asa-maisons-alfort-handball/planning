import { aContacter, esc, add, monOf, fd, fds, hm } from '../model.js';
import { chip, ha } from '../ui.js';
import { $, TODAY, S, app, saveSettings, pretOf, sansPret } from './core.js';
import { demDe } from './demandes.js';
import { DEM_TY, DEM_ST } from '../model.js';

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
  const todo = A.todo.map(m => { const s = S.AN.sug[m.code]; const txt = s ? `${m.code} ; ${s.d.split('-').reverse().join('/')} ; ${hm(s.t)} ; Palais des Sports` : '';
    const ac = aContacter(m), dl = add(add(monOf(m.wk), 5), -21), urg = dl <= add(TODAY, 7); // date limite de saisie estimée : 3 semaines avant le match (à confirmer dans Gesthand)
    return line(m, [s && s.note ? esc(s.note) : '', `<span${urg ? ' style="color:#b4540f;font-weight:700"' : ''}>à conclure avant le ${fds(dl)}${dl < TODAY ? ' (dépassé)' : ''}</span>`].filter(Boolean).join(' · ') + (ac ? '<br><b style="color:#b4540f">' + esc(ac) + '</b>' : ''), s ? `<span class="prop">${fds(s.d)} · ${hm(s.t)}</span><button class="cp" data-copy="${esc(txt)}">Copier</button>` : '<span class="tag t-todo">Pas de créneau libre ce week-end</span>'); }).join('');
  $('#alerts').innerHTML = (sec('À conclure par nous', A.todo.length, 'Matchs à domicile sans date ni horaire. Le créneau proposé respecte le règlement de la catégorie, les plages du Palais des Sports, les indisponibilités et les matchs déjà fixés. C\'est une proposition de départ : la décision revient au coach, au-delà du règlement. La date limite de saisie est estimée à trois semaines avant le match, en attendant de la lire dans Gesthand. « Copier » donne une ligne code ; date ; heure ; salle à reporter dans Gesthand.', todo)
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
    ind: A.ind.map(m => mk('ind', m, esc((S.IND.find(i => i.d === m.le) || {}).m || '') + (m.le < add(TODAY, 30) ? ' · <b style="color:#b4540f">moins d\'un mois : demander les Juilliottes</b>' : ''))),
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
  if (t.dataset.res) { const act = t.closest('.act'); act.innerHTML = `<input class="rc" type="text" maxlength="200" placeholder="Commentaire (facultatif)" style="min-height:36px;min-width:220px;border:1px solid var(--line);border-radius:8px;padding:0 10px;font-size:14px;background:var(--bg);color:var(--ink)"><button class="cp" data-resok="${esc(t.dataset.res)}" data-d="${esc(t.dataset.d)}" data-ty="${esc(t.dataset.ty)}">Valider</button><button class="cp" data-resno="1">Annuler</button>`; act.style.flexWrap = 'wrap'; act.querySelector('input').focus(); }
  else if (t.dataset.resno) app.render();
  else if (t.dataset.resok) { const c = t.closest('.act').querySelector('input').value.trim(); saveRes(S.RES.filter(r => r.k !== t.dataset.resok).concat([{ k: t.dataset.resok, ty: t.dataset.ty, desc: t.dataset.d, at: TODAY, c }]), 'conflit résolu'); }
  else if (t.dataset.reopen) saveRes(S.RES.filter(r => r.k !== t.dataset.reopen), 'conflit rouvert');
});
