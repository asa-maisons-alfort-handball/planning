import { annulable, CONGES, add, dow, esc, limiteSaisie, fd, nomCourt, wkLabel, wkOf, aRelancer, aRevoir, dernierContact } from '../model.js';
import { $, TODAY, S, saveSettings } from './core.js';
import { ligne, ligneMatch, signal, section, bloc, vide, repli, ficheHtml } from './socle.js';
import { duo } from './duo.js';
import { mairieMatchs, mairieAFaire, listeCoachs, n2Du } from './communication.js';
import { conflitsOuverts, conflitsN } from './alertes.js';
import { competition } from './conclure.js';
import { demBrut, sigDem, groupees, joursDe } from './demandes.js';
import { reviennent } from './indispos.js';
import { rappels } from './rappels.js';
import { alertesVacances, prochainWeekend, datesAutresClubs, mailJuilliottes, liste, estFait, noterFait } from './lundi.js';
import { jourMois } from './messages.js';
import { nb } from './changements.js';

/* ---------- Accueil « lundi matin » : « Maintenant », « Plus tard », « À savoir » ; chaque ligne a sa fiche ---------- */
const ecran = duo('acc', 'Détail');
const jours = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const lien = (hash, t, attr = '') => ({ t, href: hash, attr });
// due : date avant laquelle agir (sert au tri) ; quand : l'étiquette ; sig : l'échéance, si la ligne peut être notée « Fait »
const tache = (k, due, titre, texte, boutons, quand, sig = '') => ({ k: 't:' + k, due, titre, texte, boutons, sig, quand: quand || (due <= TODAY ? 'Aujourd\'hui' : 'Avant le ' + jourMois(due)) });
const DE_CONFLIT = { coach: ['contrainte d\'entraîneur', 'contraintes d\'entraîneur'], clash: ['chevauchement au Palais', 'chevauchements au Palais'], ind: ['match sur une indisponibilité du Palais', 'matchs sur une indisponibilité du Palais'], jui: ['match aux Juilliottes sans créneau prêté', 'matchs aux Juilliottes sans créneau prêté'], rule: ['horaire hors règlement', 'horaires hors règlement'], plage: ['match hors des plages du Palais', 'matchs hors des plages du Palais'] };

// faites : true = les lignes retirées à la main, false = celles qui restent
export function taches(faites = false) {
  const T = [], A = S.AN.A;
  // ce qui bloque d'abord : conflits, puis rappels techniques et import en retard
  const C = conflitsOuverts(), nc = conflitsN(C);
  if (nc) T.push(tache('conflits', TODAY, 'Régler ' + nb(nc, 'conflit'), liste(Object.entries(C).filter(([, l]) => l.length).map(([ty, l]) => nb(l.length, ...DE_CONFLIT[ty]))) + '.', [lien('#conflits', 'Voir les conflits')]));
  for (const r of rappels()) T.push(tache(r.k, TODAY, r.titre, r.texte, r.boutons, r.quand));
  // date de la R1 fixée, déplacée ou retirée par le club qui la programme ; « Fait » la retire jusqu'au changement suivant
  for (const { c, m, titre, lies } of datesAutresClubs(S.EXT.changements, S.UP, A.todo, TODAY)) T.push(tache('date-' + c.code, TODAY, titre,
    (m.home ? 'Contre ' : 'À ') + m.opp + (m.villeN ? ', ' + m.villeN : '') + ' · vu le ' + jourMois(c.vu) + '.' + (lies.length ? ' À conclure le même week-end : ' + liste(lies.map(x => nomCourt(x.team))) + '.' : ''),
    [lies.length ? lien('#a-conclure', 'Voir les matchs') : lien('#planification', 'Voir le week-end')], 'Nouveau', (c.le + ' ' + c.h).trim() || 'retirée'));
  const at = S.ST.importedAt, age = at ? jours(at.slice(0, 10), TODAY) : null;
  if (age === null || age > 7) T.push(tache('import', TODAY, 'Importer les matchs de Gesthand', age === null ? 'Aucun import pour l\'instant.' : 'Dernier import il y a ' + nb(age, 'jour') + '.', [lien('#importer', 'Importer')]));
  if (n2Du()) T.push(tache('n2', TODAY, 'Envoyer le calendrier N2 à la mairie', 'Dès que la fédération le publie, pour que la mairie bloque les dates du Palais des Sports sur la saison.', [lien('#communication', 'Voir le mail', 'data-volet="n2"')], 'Dès sa publication'));
  if (mairieAFaire()) T.push(tache('mairie', TODAY, 'Envoyer le planning à la mairie', nb(mairieMatchs().length, 'match') + ' à domicile' + (S.MAIR ? ' · dernier envoi le ' + fd(S.MAIR.le) : ' · aucun envoi enregistré'), [lien('#communication', 'Préparer', 'data-volet="mairie"')], dow(TODAY) === 1 ? '' : 'Cette semaine'));
  for (const w of groupees()) {
    const limite = add(w.jours[0].d, -30); // la mairie demande un mois de délai
    T.push(tache('jui-' + w.cle, limite < TODAY ? TODAY : limite, 'Demander les Juilliottes pour ' + joursDe(w.jours.map(x => x.d)), liste(w.jours.map(x => fd(x.d))) + (w.motifs.length ? ' · ' + w.motifs.join(' ; ') : ''),
      [{ t: 'Copier le mail', attr: `data-copy="${esc(mailJuilliottes(w))}"` }, lien('#demarches', 'Voir', `data-aller="g:${esc(w.cle)}"`)], limite <= TODAY ? 'Dès que possible' : ''));
  }
  for (const d of demBrut()) {
    const rel = aRelancer(d, TODAY), env = d.st === 'envoyer', rep = d.st === 'repondre', revoir = aRevoir(d, TODAY);
    T.push(tache('dem-' + d.id, TODAY, (env ? 'Envoyer la demande à ' : rep ? 'Répondre à ' : revoir ? 'Revoir la demande de ' : rel ? 'Relancer ' : 'Vérifier : ') + d.qui,
      d.obj + (rel ? ' · ' + (d.rel === dernierContact(d) ? 'relance' : 'demande') + ' du ' + jourMois(dernierContact(d)) + ', sans réponse' : env ? '' : rep || revoir ? ' · reçue le ' + jourMois(d.env) : ' · un match a changé dans Gesthand'),
      // au téléphone : la relance et la réponse se notent d'ici, avec les boutons de Démarches
      [...(rel ? [{ t: 'Relancé aujourd\'hui', attr: `data-rel="${esc(d.id)}"` }] : rep ? [{ t: 'Répondu aujourd\'hui', attr: `data-repondu="${esc(d.id)}"` }] : []), lien('#demarches', 'Voir', `data-aller="d:${esc(d.id)}"`)], '', sigDem(d)));
  }
  if (A.todo.length) {
    const d = A.todo.map(m => limiteSaisie(m, S.LIM).d).sort()[0], L = A.todo.filter(m => limiteSaisie(m, S.LIM).d === d);
    const we = [...new Set(L.map(m => m.wk).sort())].map(k => wkLabel(k).big);
    T.push(tache('conclure', d, 'Conclure ' + nb(L.length, 'match'), 'Week-end des ' + liste(we) + ' : ' + liste(L.map(m => nomCourt(m.team))), [lien('#a-conclure', 'Voir les matchs')], d < TODAY ? 'Limite dépassée' : ''));
  }
  const neufs = listeCoachs().filter(c => c.N.items.length), n = neufs.reduce((k, c) => k + c.N.items.length, 0);
  if (neufs.length) T.push(tache('coachs', add(TODAY, (7 - dow(TODAY)) % 7), 'Prévenir ' + nb(neufs.length, 'coach'), nb(n, 'nouveauté') + ' pour ' + nb(neufs.length, 'coach'), [lien('#communication', 'Voir les messages', 'data-volet="coachs"')], 'Cette semaine'));
  const mo = +TODAY.slice(5, 7), R = reviennent(), reste = R.lignes.filter(x => !x.notee);
  if (mo >= 5 && mo <= 9 && reste.length) T.push(tache('reviennent', add(TODAY, 30), 'Demander les dates qui reviennent (' + R.saison + ')', liste(reste.map(x => x.nom)), [lien('#indispos', 'Voir')], 'Avant la sortie des calendriers', R.saison));
  return T.filter(t => estFait(S.FAITS, t.k, t.sig) === faites).sort((a, b) => a.due.localeCompare(b.due));
}

export function accueil() {
  if (!$('#accL') || !S.AN) return;
  const T = taches(), F = new Map(), now = T.filter(t => t.due <= TODAY), tard = T.filter(t => t.due > TODAY);
  const lt = (t, niveau) => {
    const fait = t.sig ? [{ t: 'Fait', attr: `data-fait="${esc(t.k)}"` }] : [];
    F.set(t.k, () => ficheHtml({ titre: t.titre, etat: signal(niveau, t.quand), texte: t.texte, boutons: [...t.boutons, ...fait] }));
    return ligne({ texte: t.titre, sig: signal(niveau, t.quand), attr: `data-k="${esc(t.k)}"` });
  };
  const match = m => {
    const k = 'm:' + m.code;
    F.set(k, () => ficheHtml({ m, pied: competition(m) }));
    return ligneMatch(m, { attr: `data-k="${esc(k)}"` });
  };
  const lNow = now.map(t => lt(t, 'urgent')).join(''), lTard = tard.map(t => lt(t, 'info')).join('');

  // « Faites » : repliées, pour annuler une erreur ; seules celles que la marque cache encore
  const lFaites = taches(true).map(t => {
    const le = 'Fait le ' + jourMois(S.FAITS.find(f => f.k === t.k).le);
    F.set(t.k, () => ficheHtml({ titre: t.titre, etat: signal('fait', le), texte: t.texte, boutons: [{ t: 'Remettre à faire', attr: `data-defait="${esc(t.k)}"` }], principal: false }));
    return ligne({ texte: t.titre, sig: signal('fait', le), attr: `data-k="${esc(t.k)}"` });
  });
  // relances et réponses notées depuis moins de sept jours : annulables elles aussi
  for (const d of S.DEM.filter(x => annulable(x, TODAY))) {
    const k = 't:annul-' + d.id, titre = (d.avant.act === 'relance' ? 'Relancer ' : 'Répondre à ') + d.qui, le = 'Fait le ' + jourMois(d.avant.le);
    F.set(k, () => ficheHtml({ titre, etat: signal('fait', le), texte: d.obj, boutons: [{ t: 'Remettre à faire', attr: `data-annule="${esc(d.id)}"` }], principal: false }));
    lFaites.push(ligne({ texte: titre, sig: signal('fait', le), attr: `data-k="${esc(k)}"` }));
  }

  // « À savoir » : vacances en cours, prochain week-end, vacances et ponts
  const enCours = CONGES.find(c => c.du < c.au && TODAY >= c.du && TODAY <= c.au), W = prochainWeekend(S.UP, TODAY), V = alertesVacances(S.UP, CONGES, TODAY);
  let savoir = enCours ? `<p class="a-note">${esc(enCours.m)} jusqu'au ${jourMois(enCours.au)}.</p>` : '';
  if (!W) savoir += '<p class="a-note">Aucun match fixé à venir.</p>';
  else if (W.dom.length) savoir += repli('Week-end du ' + wkLabel(W.wk).big, nb(W.dom.length, 'match') + ' à domicile', W.dom.map(match).join(''));
  else savoir += `<p class="a-note">Week-end du ${esc(wkLabel(W.wk).big)} : aucun match à domicile.</p>`;
  if (V.length) savoir += repli('Vacances et ponts', nb(V.length, 'week-end') + ' à domicile', V.map(g => {
    const sans = g.matchs.filter(m => !m.dated).length;
    return `<p class="a-note"><b>${esc(wkLabel(wkOf(g.d)).big)}</b> · ${esc(g.pont ? 'Pont : ' + g.nom : g.nom)}${sans ? ', ' + sans + ' à conclure' : ''}</p>${g.matchs.map(match).join('')}`;
  }).join(''));

  const ko = [...F.keys()].some(k => /^t:(sauv-|jeton|import)/.test(k));
  const html = section('Maintenant', lNow ? bloc(lNow) : vide('Tout est fait pour aujourd\'hui.', true))
    + (lTard ? section('Plus tard', bloc(lTard)) : '')
    + (lFaites.length ? `<section class="a-sec">${bloc(repli('Faites', nb(lFaites.length, 'ligne'), lFaites.join('')))}</section>` : '')
    + section('À savoir', bloc(savoir))
    + (ko ? '' : `<p class="a-bas">Import${S.SAUV ? ', sauvegardes' : ''} et jeton : tout est à jour.</p>`);
  ecran.montrer(html, F, (now[0] || tard[0] || {}).k || F.keys().next().value);
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-fait],[data-defait]'); if (!b) return;
  const k = b.dataset.fait || b.dataset.defait, faites = taches(true), t = (b.dataset.fait ? taches() : faites).find(x => x.k === k); if (!t) return;
  // les marques dont la ligne a disparu d'elle-même sont oubliées au passage
  const utiles = S.FAITS.filter(f => faites.some(x => x.k === f.k));
  if (b.dataset.fait) saveSettings({ FAITS: noterFait(utiles, k, t.sig, TODAY) }, 'Accueil : ligne faite', 'Ligne retirée. Elle reste dans « Faites ».');
  else saveSettings({ FAITS: utiles.filter(f => f.k !== k) }, 'Accueil : ligne remise à faire', 'Ligne remise à faire.');
});
