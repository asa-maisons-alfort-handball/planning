import { rappelJeton, rappelConges, CONGES } from '../model.js';
import { $, TODAY, JETON_EXPIRE } from './core.js';

/* ---------- rappels techniques, en haut de l'admin ---------- */
export function rappels(jour = TODAY, expiration = JETON_EXPIRE, conges = CONGES) {
  const r = $('#rappelTech'); if (!r) return;
  const j = rappelJeton(jour, expiration), le = expiration.split('-').reverse().join('/');
  r.innerHTML = j ? `<div class="rap"><b>${j.expire ? 'Jeton GitHub : date d\'expiration dépassée (' + le + ')' : 'Jeton GitHub à renouveler avant le ' + le}</b><span>${j.expire ? 'Si le jeton a déjà été renouvelé, il reste à mettre à jour la date de ce rappel.' : 'Après cette date, l\'admin ne pourra plus rien enregistrer. Renouveler le jeton, te reconnecter avec le nouveau, puis faire mettre à jour la date de ce rappel.'}</span><a class="btn" href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">Page des jetons GitHub</a></div>` : '';
  // vacances scolaires de la saison suivante à reporter dans le PDF du calendrier (CONGES, assets/model.js)
  const s = rappelConges(jour, conges);
  if (s) r.innerHTML += `<div class="rap"><b>Vacances scolaires ${s} à ajouter au PDF du calendrier</b><span>Le PDF affiche les vacances (zone C) et les jours fériés de chaque semaine. Ceux de la saison ${s} ne sont pas encore notés : faire compléter la liste CONGES dans assets/model.js.</span></div>`;
}
