import { rappelJeton, rappelConges, sauvegardeEnRetard, CONGES, esc } from '../model.js';
import { ICO } from '../ui.js';
import { nb } from './changements.js';
import { $, TODAY, S, JETON_EXPIRE, ETAT, SAUVEGARDES, app } from './core.js';

const jjmmaaaa = d => d.split('-').reverse().join('/');

// Lit les dates dans le dépôt d'état (public : le jeton actuel suffit). S.SAUV reste null si on ne peut pas savoir
// (hors ligne, erreur de GitHub) : pas d'alerte dans ce cas. Un fichier absent vaut « jamais signalée ».
export async function lireSauvegardes() {
  try {
    S.SAUV = await Promise.all(SAUVEGARDES.map(async s => {
      const r = await fetch('https://api.github.com/repos/' + ETAT + '/contents/' + s.f, { cache: 'no-store', headers: { Authorization: 'Bearer ' + S.TOKEN, Accept: 'application/vnd.github.raw+json' } });
      if (r.status === 404) return { ...s, date: null };
      if (!r.ok) throw new Error('GitHub ' + r.status);
      const t = (await r.text()).trim();
      return { ...s, date: /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null };
    }));
  } catch { S.SAUV = null; }
  rappels(); sauvegardes(); app.accueil(); // l'accueil affiche aussi l'état des sauvegardes
}

/* ---------- rappels techniques, en haut de l'admin ---------- */
export function rappels(jour = TODAY, expiration = JETON_EXPIRE, conges = CONGES) {
  const r = $('#rappelTech'); if (!r) return;
  const j = rappelJeton(jour, expiration), le = jjmmaaaa(expiration);
  r.innerHTML = j ? `<div class="rap"><b>${j.expire ? 'Jeton GitHub : date d\'expiration dépassée (' + le + ')' : 'Jeton GitHub à renouveler avant le ' + le}</b><span>${j.expire ? 'Si le jeton a déjà été renouvelé, il reste à mettre à jour la date de ce rappel.' : 'Après cette date, l\'admin ne pourra plus rien enregistrer. Renouveler le jeton, te reconnecter avec le nouveau, puis faire mettre à jour la date de ce rappel.'}</span><a class="btn" href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener">Page des jetons GitHub</a></div>` : '';
  // vacances scolaires de la saison suivante à reporter dans le PDF du calendrier (CONGES, assets/reglages.js)
  const s = rappelConges(jour, conges);
  if (s) r.innerHTML += `<div class="rap"><b>Vacances scolaires ${s} à ajouter au PDF du calendrier</b><span>Le PDF affiche les vacances (zone C) et les jours fériés de chaque semaine. Ceux de la saison ${s} ne sont pas encore notés : faire compléter la liste CONGES dans assets/reglages.js.</span></div>`;
  r.innerHTML += (S.SAUV || []).filter(s => sauvegardeEnRetard(jour, s.date)).map(s => `<div class="rap"><b>Sauvegarde ${s.nom} à vérifier</b><span>${s.date ? 'Dernière réussite le ' + jjmmaaaa(s.date) + ', il y a plus de 8 jours.' : 'Aucune réussite signalée.'} Dépôt ${s.depot}.</span><a class="btn" href="https://github.com/${s.depot}/actions" target="_blank" rel="noopener">Voir les passages</a></div>`).join('');
}

/* ---------- carte « Sauvegardes » de l'onglet Historique ---------- */
export function sauvegardes() {
  const depuis = d => Math.round((Date.parse(TODAY) - Date.parse(d)) / 864e5);
  const z = $('#histSauv'); if (!z) return;
  z.innerHTML = S.SAUV ? `<ul class="imf">${S.SAUV.map(s => { const n = s.date ? depuis(s.date) : null, ok = !sauvegardeEnRetard(TODAY, s.date);
    return `<li class="${ok ? 'ok' : 'ko'}">${ok ? ICO.ok : '<i></i>'}<b>Sauvegarde ${esc(s.nom)}</b><span>${n === null ? 'jamais signalée' : n <= 0 ? 'aujourd\'hui' : 'il y a ' + nb(n, 'jour')}</span></li>`; }).join('')}</ul>` : '<p class="note">État des sauvegardes automatiques : non lu (hors ligne ?).</p>';
}
