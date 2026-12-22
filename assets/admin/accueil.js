import { CONGES, add, dow, esc, fds, hm, limiteSaisie, nomCourt, wkLabel, rappelJeton, sauvegardeEnRetard, wkOf } from '../model.js';
import { chip, ICO } from '../ui.js';
import { $, TODAY, S, JETON_EXPIRE } from './core.js';
import { mairieMatchs, listeCoachs } from './communication.js';
import { conflitsOuverts } from './alertes.js';
import { demAFaire, groupees } from './demandes.js';
import { reviennent } from './indispos.js';
import { mairieDue, alertesVacances, prochainWeekend, mailJuilliottes } from './lundi.js';
import { jourMois } from './messages.js';
import { nb } from './changements.js';

/* ---------- Accueil « lundi matin » : ce qui attend, le plus urgent d'abord ---------- */
const jours = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const liste = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l[0] || '';
const lien = (hash, t, volet) => `<a class="cp dml" href="${hash}"${volet ? ` data-volet="${volet}"` : ''}>${t}</a>`;
const copier = (texte, t) => `<button class="cp" type="button" data-copy="${esc(texte)}">${t}</button>`;
// due : date avant laquelle agir (sert au tri) ; quand : l'étiquette
const tache = (due, titre, detail, action, quand) => ({ due, titre, detail, action, quand: quand || (due <= TODAY ? 'Aujourd\'hui' : 'Avant le ' + jourMois(due)) });

function taches() {
  const T = [], A = S.AN.A;
  if (mairieDue(S.MAIR, TODAY) && mairieMatchs().length) T.push(tache(TODAY, 'Envoyer le planning à la mairie', nb(mairieMatchs().length, 'match') + ' à domicile' + (S.MAIR ? ' · dernier envoi le ' + fds(S.MAIR.le) : ' · aucun envoi enregistré'), lien('#communication', 'Préparer', 'mairie'), dow(TODAY) === 1 ? '' : 'Cette semaine'));
  if (A.todo.length) {
    const d = A.todo.map(m => limiteSaisie(m, S.LIM).d).sort()[0], L = A.todo.filter(m => limiteSaisie(m, S.LIM).d === d);
    const we = [...new Set(L.map(m => m.wk).sort())].map(k => wkLabel(k).big);
    T.push(tache(d, 'Saisir ' + nb(L.length, 'match') + ' dans Gesthand', 'Week-end du ' + liste(we) + ' : ' + liste(L.map(m => nomCourt(m.team))), lien('#a-conclure', 'Voir « À conclure »'), d < TODAY ? 'Limite dépassée' : ''));
  }
  for (const d of demAFaire()) T.push(tache(TODAY, (d.st === 'envoyer' ? 'Envoyer : ' : 'Suivre : ') + d.qui, d.obj, lien('#demarches', d.st === 'envoyer' ? 'Voir' : 'Relancer ou mettre à jour')));
  for (const w of groupees()) {
    const d0 = w.jours[0].d, limite = add(d0, -30); // la mairie demande un mois de délai
    T.push(tache(limite < TODAY ? TODAY : limite, 'Demander les Juilliottes', liste(w.jours.map(x => fds(x.d))) + (w.motifs.length ? ' · ' + w.motifs.join(' ; ') : ''), lien('#demarches', 'Voir') + copier(mailJuilliottes(w), 'Copier le mail'), limite <= TODAY ? 'Dès que possible' : ''));
  }
  const neufs = listeCoachs().filter(c => c.N.items.length), n = neufs.reduce((k, c) => k + c.N.items.length, 0);
  if (neufs.length) T.push(tache(add(TODAY, (7 - dow(TODAY)) % 7), 'Prévenir les coachs', nb(n, 'nouveauté') + ' pour ' + nb(neufs.length, 'coach'), lien('#communication', 'Voir les messages', 'coachs'), 'Cette semaine'));
  const nc = Object.values(conflitsOuverts()).reduce((k, l) => k + l.length, 0);
  if (nc) T.push(tache(add(TODAY, 7), 'Régler ' + nb(nc, 'conflit'), 'Salles, horaires ou entraîneurs', lien('#conflits', 'Voir'), 'Cette semaine'));
  const mo = +TODAY.slice(5, 7), R = reviennent(), reste = R.lignes.filter(x => !x.notee);
  if (mo >= 5 && mo <= 9 && reste.length) T.push(tache(add(TODAY, 30), 'Demander les dates qui reviennent (' + R.saison + ')', liste(reste.map(x => x.nom)), lien('#indispos', 'Voir'), 'Avant la sortie des calendriers'));
  return T.sort((a, b) => a.due.localeCompare(b.due));
}

function weekend() {
  const W = prochainWeekend(S.UP, TODAY); if (!W) return '<p class="note">Aucun match fixé à venir.</p>';
  const bits = [nb(W.dom.length, 'match') + ' à domicile', W.ext + ' en déplacement', W.sans ? W.sans + ' pas encore fixé' + (W.sans > 1 ? 's' : '') : ''].filter(Boolean);
  return `<p><b>${esc(wkLabel(W.wk).big)}</b> : ${bits.join(', ')}.</p><ul class="acl">${W.dom.map(m => `<li><b>${esc(fds(m.le).slice(0, 4))} ${hm(m.t)}</b>${chip(m.k, m.team, nomCourt(m.team))}<span>contre ${esc(m.opp)}</span></li>`).join('')}</ul>`;
}
function etat() {
  const at = S.ST.importedAt, n = at ? jours(at.slice(0, 10), TODAY) : null, l = [];
  l.push([n !== null && n <= 7, n === null ? 'Aucun import' : n <= 0 ? 'Dernier import aujourd\'hui' : 'Dernier import il y a ' + nb(n, 'jour')]);
  if (S.SAUV) { const ko = S.SAUV.filter(s => sauvegardeEnRetard(TODAY, s.date)).length; l.push([!ko, ko ? nb(ko, 'sauvegarde') + ' à vérifier' : 'Sauvegardes à jour']); }
  l.push([!rappelJeton(TODAY, JETON_EXPIRE), 'Jeton valable jusqu\'au ' + JETON_EXPIRE.split('-').reverse().join('/')]);
  return `<ul class="imf">${l.map(([ok, t]) => `<li class="${ok ? 'ok' : 'ko'}">${ok ? ICO.ok : '<i></i>'}${esc(t)}</li>`).join('')}</ul>`;
}
function vacances() {
  const L = alertesVacances(S.UP, CONGES, TODAY); if (!L.length) return '';
  return `<div class="hsb acv"><h3 class="hst">Vacances et ponts</h3><p class="note">Matchs à domicile placés pendant des congés : il est encore temps de prévenir ou de déplacer.</p><ul class="acl">${L.map(g => {
    const sans = g.matchs.filter(m => !m.dated);
    return `<li><b>${esc(wkLabel(wkOf(g.d)).big)}</b><span class="acn">${esc(g.pont ? 'Pont : ' + g.nom : g.nom)}</span><span class="acc">${g.matchs.map(m => chip(m.k, m.team, nomCourt(m.team))).join('')}</span><small>${nb(g.matchs.length, 'match')}${sans.length ? ', dont ' + sans.length + ' à conclure' : ''}</small></li>`;
  }).join('')}</ul></div>`;
}

export function accueil() {
  const el = $('#acc'); if (!el || !S.AN) return;
  const enCours = CONGES.find(c => c.du < c.au && TODAY >= c.du && TODAY <= c.au), T = taches();
  el.innerHTML = `${enCours ? `<p class="acb"><b>${esc(enCours.m)}</b> jusqu'au ${jourMois(enCours.au)}.</p>` : ''}
  <div class="hsb"><h3 class="hst">À faire<small>${T.length ? nb(T.length, 'point') + ', le plus urgent en premier' : ''}</small></h3>
  ${T.length ? `<ul class="act_">${T.map(t => `<li${t.due <= TODAY ? ' class="now"' : ''}><div><b>${esc(t.titre)}</b><span>${esc(t.detail)}</span></div><em class="ixt ${t.due <= TODAY ? 'ixm' : 'ixr'}">${esc(t.quand)}</em><div class="aca">${t.action}</div></li>`).join('')}</ul>` : '<p class="empty">Rien à faire pour le moment.</p>'}</div>
  <div class="acg"><div class="hsb"><h3 class="hst">Prochain week-end de match</h3>${weekend()}</div><div class="hsb"><h3 class="hst">État du site</h3>${etat()}</div></div>
  ${vacances()}`;
}
