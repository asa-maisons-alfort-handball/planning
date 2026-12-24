// Planche du socle : sert aux captures et aux essais du panneau (outils/audit/socle.py), et de modèle pour les lots suivants.
import { enrich, analyse, today, hm, limiteSaisie, aContacter, fds } from '../../assets/model.js';
import { ligneMatch, ligne, repli, bloc, section, vide, signal, ficheHtml, btn, montrerFiche, demarrerSocle, say, bloque, RECHARGER } from '../../assets/admin/socle.js';
import { prochaineLimite } from '../../assets/admin/lundi.js';
import { jourMois } from '../../assets/admin/messages.js';

const lire = async f => (await fetch('../../data/' + f + '.json')).json(), $ = s => document.querySelector(s);
const [p, s, ent] = await Promise.all(['planning', 'settings', 'entrainements'].map(lire));
const UP = p.up.map(enrich), T = today(), A = analyse(UP, s.indispos || [], T, ent, s.decides || []);
const L = prochaineLimite(A.A.todo, s.limites, []), M = A.A.todo.filter(m => limiteSaisie(m, s.limites).d === L.d), suite = A.A.todo.filter(m => !M.includes(m)).slice(0, 3);
const cr = m => { const x = A.sug[m.code]; return x && { le: x.d, h: hm(x.t) }; }, sv = m => !A.sug[m.code] || A.sug[m.code].sv;
let choisi = M[0].code;
function affiche() {
  const l = (m, i) => ligneMatch(m, { creneau: cr(m), sig: sv(m) ? signal('verif', 'Coach à consulter') : i === 1 ? signal('fait', 'Décidé') : '', choisi: m.code === choisi, attr: `data-c="${m.code}"` });
  $('#liste').innerHTML = section('Maintenant', bloc(M.map(l).join('')), btn({ t: `Copier les ${M.length} lignes`, attr: 'id="copier"' }))
    + section('Plus tard', bloc(repli('Avant le 13 février', suite.length + ' matchs', suite.map(m => ligneMatch(m, { creneau: cr(m) })).join('')) + repli('En attente de l\'adversaire', '2 déplacements', A.A.wait.slice(0, 2).map(m => ligneMatch(m)).join(''))))
    + section('Autres lignes', bloc(ligne({ texte: 'Envoyer le planning à la mairie', sig: signal('urgent', 'Cette semaine') }) + ligne({ texte: 'Prévenir 5 coachs', sig: signal('info', 'Avant le 27 déc.') }) + ligne({ texte: 'Conflits', fleche: true })))
    + section('Bloc vide', vide('Rien à faire.', true)) + section('Messages', `<div class="a-bts">${btn({ t: 'Erreur en haut', attr: 'id="err"' })}${btn({ t: 'C\'est fait, en bas', attr: 'id="fait"' })}</div>`);
  const m = M.find(x => x.code === choisi), x = A.sug[m.code];
  $('#fiche').innerHTML = ficheHtml({ m, creneau: cr(m), points: sv(m) ? [x ? x.note : 'Aucun créneau libre ce week-end.', aContacter(m)].filter(Boolean) : [], boutons: [{ t: sv(m) ? 'Demander au coach' : 'Décidé' }, { t: 'Copier' }, { t: sv(m) ? 'Décidé' : 'Demander au coach' }],
    autres: A.autres(m, 4).map(c => ({ t: fds(c.d).slice(0, 4) + ' ' + hm(c.t) })), limite: 'À conclure avant le ' + jourMois(L.d), pied: `${m.kind} ${m.poule} · ${m.code}` });
}
demarrerSocle(); affiche();
document.addEventListener('click', e => {
  const c = e.target.closest('[data-c]'); if (c) { choisi = c.dataset.c; affiche(); $(`[data-c="${choisi}"]`).focus(); montrerFiche($('#fiche'), 'Match'); }
  if (e.target.id === 'copier') say('Copié.'); if (e.target.id === 'fait') say('Enregistré.');
  if (e.target.id === 'err') bloque('Rien n\'a été enregistré.', 'Les données ont changé sur un autre appareil. Recharge la page, puis recommence.', { b: RECHARGER });
  if (e.target.closest('#fiche .btn')) say('Enregistré.');
});
document.body.dataset.pret = '1';
