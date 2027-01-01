import { add, comparerHoraires, esc, hm, monOf, wkOf } from '../model.js';
import { congeDe } from './lundi.js';
import { dateLongue } from './messages.js';
// Inversion d'un match à domicile quand le Palais est indisponible : le match chez l'adversaire peut-il se jouer chez nous à sa date ? Sans accès à la page (testé).

/* null : pas notre match à domicile. Sinon { retour, creneau, conge } : `retour` = le match chez le même adversaire, encore à jouer
   (absent : rien à inverser) ; `creneau` = le meilleur horaire libre au Palais ce week-end-là (absent : inversion impossible). */
export function inversion(m, { UP, AN, conges, today }) {
  if (!m.home || m.ext) return null;
  const retour = UP.find(o => o.code !== m.code && !o.home && o.team === m.team && o.comp === m.comp && o.poule === m.poule && o.opp === m.opp && (o.dated ? o.le >= today : add(monOf(o.wk), 6) >= today));
  if (!retour) return { retour: null, creneau: null, conge: null };
  const sat = add(monOf(retour.dated ? wkOf(retour.le) : retour.wk), 5), jours = [sat, add(sat, 1)];
  const creneau = AN.libres(retour, jours).sort((a, b) => a.sv.length - b.sv.length || a.d.localeCompare(b.d) || comparerHoraires(retour.k, a.d, a.t, b.t))[0] || null;
  const c = congeDe(creneau ? [creneau.d] : jours, conges);
  return { retour, creneau, conge: c ? (c.pont ? 'pont : ' : '') + c.c.m : null };
}

export function mailInversion(m, creneau) {
  const quand = dateLongue(m.le);
  return `Objet : Demande d'inversion : ${m.comp}, ${m.poule} - Rencontre ASA / ${m.opp} (N° rencontre Gesthand ${m.code})\n\nBonjour,\n\n`
    + `Nous avons pris connaissance du championnat « ${m.comp} - ${m.poule} ». Nous devons théoriquement vous recevoir le ${quand} à ${hm(m.t)}, mais nous ne disposerons pas du Palais des Sports à cette date (indisponibilité du ${quand} - voir PJ). `
    + 'Nous avons cherché une solution palliative avec le Service des Sports de notre mairie, mais nous n\'avons pas trouvé de solution.\n\n'
    + `Nous vous sollicitons pour procéder à l'inversion des rencontres, auquel cas nous vous recevrons le ${dateLongue(creneau.d)} à ${hm(creneau.t)} au Palais des Sports de Maisons-Alfort. `
    + 'Si vous nous donnez votre accord, nous saisirons la demande d\'inversion dans Gesthand. Si vous ne pouvez pas accéder à notre demande, nous devrons trouver ensemble une date de report.\n\n'
    + 'Merci pour votre retour. Je me tiens à votre disposition pour tout renseignement complémentaire.\n\n'
    + 'Cordialement,\n[Prénom NOM]\nResponsable Planning ASA Maisons-Alfort Handball\nTél. : [numéro]\nhttps://www.maisons-alfort-handball.com/\n\n'
    + 'Si vous faites suivre ce mail, merci de retirer les adresses ou d\'utiliser « Cci ».';
}

// Rappel des copies : adresses des instances seulement (dépôt public)
export const copiesInversion = m => 'Joindre le courrier de la mairie. En copie : le Comité (5894000@idf.ffhandball.net), '
  + (/r[ée]gional/i.test(m.comp) ? 'la COC de la Ligue (5800000.coc@idf.ffhandball.net)' : /nationale|coupe de france/i.test(m.comp) ? 'la COC de la compétition' : 'sa COC (5894000.coc@idf.ffhandball.net)')
  + ', Olivier et le coach.';

// Mail affiché sous les boutons d'une fiche (Conflits et Démarches)
export const mailInversionHtml = (m, txt) => `<p class="a-gris">${esc(copiesInversion(m))}</p><pre class="a-mail" tabindex="0" aria-label="Mail d'inversion">${esc(txt)}</pre>`;
